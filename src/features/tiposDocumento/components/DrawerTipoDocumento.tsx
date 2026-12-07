import { useEffect, useState } from 'react';
import {
  MAX_EXEMPLOS,
  TAMANHO_MAX_BYTES,
  useCriarDefinicao,
  useDefinicaoDetalhe,
  useEditarDefinicao,
  useFormatosApi,
  useStatusScore,
  useTrocarExemplos,
  type DadosCriacaoDefinicao,
  type DadosDefinicao,
  type DefinicaoDocumento,
  type RegrasScore,
} from '@/entities/tipoDocumento';
import { mensagemDoErro } from '@/shared/api';
import { formatDate } from '@/shared/lib';
import { strings } from '@/shared/strings';
import { AlertBox, Button, Checkbox, ChoiceCard, Drawer, Field, Input, Stack, Text, Textarea, useToast } from '@/shared/ui';
import { MB, erroExemplos, erroFaixas, errosDaApiTipo, faixasNumericas, gerarFaixas, mbParaBytes, type ErrosTipo, type FaixaForm } from '../lib';
import { UploadExemplos, type ExemploExistente } from './UploadExemplos';

const t = strings.drawers.tipoDocumento;

type Form = {
  nome: string;
  descricao: string;
  tamanhoMb: string;
  reaproveitavel: boolean;
  vence: boolean;
  dias: string;
  formatoIds: number[];
  exemplos: File[];
  /** Edição: ids dos exemplos gravados que continuam. Null até o detalhe chegar. */
  mantidos: string[] | null;
  faixas: FaixaForm[];
};

const VAZIO: Form = { nome: '', descricao: '', tamanhoMb: '', reaproveitavel: false, vence: true, dias: '', formatoIds: [], exemplos: [], mantidos: null, faixas: [] };

function formDe(d: DefinicaoDocumento): Form {
  return {
    nome: d.nome,
    descricao: d.descricao,
    tamanhoMb: (d.tamanhoMaxBytes / MB).toLocaleString('pt-BR', { maximumFractionDigits: 2 }),
    reaproveitavel: d.reaproveitavel,
    vence: d.validadeDias !== null,
    dias: d.validadeDias === null ? '' : String(d.validadeDias),
    formatoIds: [...d.formatoIds],
    exemplos: [],
    mantidos: null,
    faixas: [],
  };
}

/** Validação local com as mesmas regras do back. Faixas só na criação; exemplos também na edição, depois que os atuais chegam. */
function validar(f: Form, criando: boolean, regras: RegrasScore | undefined, tiposAceitos: readonly string[]): { erros: ErrosTipo; dados: DadosDefinicao | null; criacao: DadosCriacaoDefinicao | null } {
  const bytes = mbParaBytes(f.tamanhoMb);
  const dias = Number(f.dias);
  const erros: ErrosTipo = {
    nome: f.nome.trim() && f.nome.trim().length <= 100 ? undefined : strings.errosApi.porCampo.nome,
    descricao: f.descricao.trim().length <= 255 ? undefined : strings.errosApi.porCampo.descricao,
    tamanho: bytes !== null && bytes > 0 && bytes <= TAMANHO_MAX_BYTES ? undefined : strings.errosApi.porCampo.tamanho,
    validade: !f.vence || (Number.isInteger(dias) && dias >= 1 && dias <= 9999) ? undefined : strings.errosApi.porCampo.validade,
    formatos: f.formatoIds.length > 0 ? undefined : strings.errosApi.porCampo.formatos,
    exemplos: criando ? erroExemplos(f.exemplos, tiposAceitos, bytes) : f.mantidos ? erroExemplos(f.exemplos, tiposAceitos, bytes, f.mantidos.length) : undefined,
    faixas: criando ? erroFaixas(f.faixas, regras) : undefined,
  };
  if (Object.values(erros).some(Boolean) || bytes === null) return { erros, dados: null, criacao: null };
  const dados: DadosDefinicao = {
    nome: f.nome,
    descricao: f.descricao,
    tamanhoMaxBytes: bytes,
    reaproveitavel: f.reaproveitavel,
    validadeDias: f.vence ? dias : null,
    formatoIds: f.formatoIds,
  };
  return { erros, dados, criacao: criando ? { ...dados, exemplos: f.exemplos, faixas: faixasNumericas(f.faixas) } : null };
}

/**
 * Criar (POST multipart) ou editar um tipo de documento. Na edição, o PATCH leva só o que mudou e,
 * se os exemplos mudaram, o PUT …/examples vem depois (já com os formatos novos). Não há excluir no back.
 */
export function DrawerTipoDocumento({ tipo, open, onClose }: { tipo: DefinicaoDocumento | null; open: boolean; onClose: () => void }) {
  const criar = useCriarDefinicao();
  const editar = useEditarDefinicao();
  const trocarExemplos = useTrocarExemplos();
  const formatos = useFormatosApi();
  const status = useStatusScore(open && !tipo);
  const detalhe = useDefinicaoDetalhe(open && tipo ? tipo.id : null);
  const { showToast } = useToast();
  const [form, setForm] = useState<Form>(VAZIO);
  const [erros, setErros] = useState<ErrosTipo>({});
  const [topo, setTopo] = useState<string | null>(null);
  const enviando = criar.isPending || editar.isPending || trocarExemplos.isPending;
  const exemplosAtuais = detalhe.data?.exemplos;

  useEffect(() => {
    if (!open) return;
    setForm(tipo ? formDe(tipo) : VAZIO);
    setErros({});
    setTopo(null);
    // Só ao abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !exemplosAtuais) return;
    setForm((f) => (f.mantidos ? f : { ...f, mantidos: exemplosAtuais.map((e) => e.id) }));
  }, [open, exemplosAtuais]);

  // Numerados pela ordem do back, para o rótulo não mudar quando um sai.
  const existentes: ExemploExistente[] = (exemplosAtuais ?? [])
    .map((e, i) => ({ ...e, nome: t.exemploAtual(i + 1) }))
    .filter((e) => form.mantidos?.includes(e.id));

  useEffect(() => {
    if (!open || tipo) return;
    const statuses = status.data?.statuses;
    if (!statuses?.length) return;
    setForm((f) => (f.faixas.length > 0 ? f : { ...f, faixas: statuses.map((s) => ({ statusId: s.id, min: '', max: '' })) }));
  }, [open, tipo, status.data]);

  const mudar = (parcial: Partial<Form>, campo: keyof ErrosTipo) => {
    setForm((f) => ({ ...f, ...parcial }));
    setErros((e) => ({ ...e, [campo]: undefined }));
  };

  const tiposAceitos = (formatos.data ?? []).filter((f) => form.formatoIds.includes(f.id)).map((f) => f.tipo);
  const accept = tiposAceitos.map((tipoArquivo) => `.${tipoArquivo}`).join(',');

  function adicionarExemplos(lista: FileList | null) {
    if (!lista?.length) return;
    setForm((f) => {
      const proximos = [...f.exemplos];
      for (const arquivo of lista) {
        // Os exemplos gravados que continuam também contam no limite.
        if (proximos.length + (f.mantidos?.length ?? 0) >= MAX_EXEMPLOS) break;
        const repetido = proximos.some((a) => a.name === arquivo.name && a.size === arquivo.size && a.lastModified === arquivo.lastModified);
        if (!repetido) proximos.push(arquivo);
      }
      return { ...f, exemplos: proximos };
    });
    setErros((e) => ({ ...e, exemplos: undefined }));
  }

  function gerar() {
    const statuses = status.data?.statuses ?? [];
    if (statuses.length === 0) return;
    setForm((f) => ({ ...f, faixas: gerarFaixas(statuses) }));
    setErros((e) => ({ ...e, faixas: undefined }));
  }

  async function salvar() {
    const { erros: novos, dados, criacao } = validar(form, !tipo, status.data, tiposAceitos);
    setErros(novos);
    setTopo(null);
    if (!dados) return;
    try {
      if (tipo) {
        const mudou = await editar.mutateAsync({ atual: tipo, dados });
        const mantidos = form.mantidos;
        const exemplosMudaram = mantidos !== null && (form.exemplos.length > 0 || mantidos.length !== (exemplosAtuais?.length ?? 0));
        if (exemplosMudaram) await trocarExemplos.mutateAsync({ id: tipo.id, manter: mantidos, novos: form.exemplos });
        showToast(mudou || exemplosMudaram ? t.toastEditado(dados.nome.trim()) : t.semMudanca);
      } else if (criacao) {
        await criar.mutateAsync(criacao);
        showToast(t.toastNovo(dados.nome.trim()));
      }
      onClose();
    } catch (e) {
      const m = errosDaApiTipo(e);
      setErros(m.campos);
      setTopo(m.topo);
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={tipo ? t.titleEditar : t.titleNovo}
      subtitle={
        detalhe.data ? `${t.criadoEm(formatDate(detalhe.data.criadoEm, 'date'))} • ${t.atualizadoEm(formatDate(detalhe.data.atualizadoEm, 'dateTime'))}` : undefined
      }
      footer={
        <>
          <Button onClick={onClose}>{t.cancelar}</Button>
          <Button variant="primary" disabled={enviando} aria-busy={enviando} onClick={() => void salvar()}>
            {enviando ? t.salvando : tipo ? t.salvar : t.criar}
          </Button>
        </>
      }
    >
      <Stack>
        {topo && (
          <AlertBox variant="error" title={t.erroTitle} withIcon>
            {topo}
          </AlertBox>
        )}
        <Field label={t.nome} error={erros.nome}>
          {(control) => <Input {...control} maxLength={100} value={form.nome} onChange={(e) => mudar({ nome: e.target.value }, 'nome')} />}
        </Field>
        <Field label={t.descricao} error={erros.descricao}>
          {(control) => <Textarea {...control} rows={2} maxLength={255} value={form.descricao} onChange={(e) => mudar({ descricao: e.target.value }, 'descricao')} />}
        </Field>
        <div>
          <Text size="label" weight="medium" tone="soft" className="mb-2">
            {t.validade}
          </Text>
          <div role="radiogroup" aria-label={t.validade} className="grid gap-2 sm:grid-cols-2">
            <ChoiceCard name="validade" value="vence" checked={form.vence} onChange={() => mudar({ vence: true }, 'validade')} title={t.vence} description={t.venceDescricao} />
            <ChoiceCard name="validade" value="naoVence" checked={!form.vence} onChange={() => mudar({ vence: false, dias: '' }, 'validade')} title={t.naoVence} description={t.naoVenceDescricao} />
          </div>
        </div>
        {form.vence && (
          <Field label={t.dias} error={erros.validade}>
            {(control) => <Input {...control} inputMode="numeric" value={form.dias} onChange={(e) => mudar({ dias: e.target.value.replace(/\D/g, '').slice(0, 4) }, 'validade')} />}
          </Field>
        )}
        {!form.vence && erros.validade && <p role="alert" className="text-support text-danger">{erros.validade}</p>}
        <Field label={t.tamanho} hint={t.tamanhoHint} error={erros.tamanho}>
          {(control) => <Input {...control} inputMode="decimal" value={form.tamanhoMb} onChange={(e) => mudar({ tamanhoMb: e.target.value.replace(/[^\d,.]/g, '').slice(0, 6) }, 'tamanho')} />}
        </Field>
        <fieldset>
          <legend className="mb-2 text-label font-medium text-ink-2">{t.formatos}</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {(formatos.data ?? []).map((f) => (
              <Checkbox
                key={f.id}
                label={f.nome}
                checked={form.formatoIds.includes(f.id)}
                onChange={(e) =>
                  mudar({ formatoIds: e.target.checked ? [...form.formatoIds, f.id] : form.formatoIds.filter((x) => x !== f.id) }, 'formatos')
                }
              />
            ))}
          </div>
          {erros.formatos && <p role="alert" className="mt-1.5 text-support text-danger">{erros.formatos}</p>}
        </fieldset>
        {tipo && !form.mantidos ? (
          <Text size="support" tone="muted" role="status">
            {detalhe.isError ? mensagemDoErro(detalhe.error) : t.carregandoExemplos}
          </Text>
        ) : (
          <UploadExemplos
            definicaoId={tipo?.id}
            existentes={existentes}
            onRemoverExistente={(id) => mudar({ mantidos: (form.mantidos ?? []).filter((x) => x !== id) }, 'exemplos')}
            arquivos={form.exemplos}
            accept={accept}
            desabilitado={enviando}
            erro={erros.exemplos}
            onAdicionar={adicionarExemplos}
            onRemover={(indice) => mudar({ exemplos: form.exemplos.filter((_, i) => i !== indice) }, 'exemplos')}
          />
        )}
        {!tipo && (
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <Text size="label" weight="medium" tone="soft">
                {t.faixas}
              </Text>
              <Button size="sm" disabled={enviando || !status.data?.statuses.length} onClick={gerar}>
                {t.gerarFaixas}
              </Button>
            </div>
            {status.isPending && (
              <Text size="support" tone="muted" role="status">
                {t.carregandoStatus}
              </Text>
            )}
            {status.isError && (
              <p role="alert" className="text-support text-danger">{mensagemDoErro(status.error)}</p>
            )}
            {form.faixas.length > 0 && (
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-[minmax(0,1fr)_4.75rem_4.75rem] gap-2 text-label text-ink-4">
                  <span className="sr-only">{t.faixas}</span>
                  <span className="col-start-2">{t.minimo}</span>
                  <span>{t.maximo}</span>
                </div>
                {form.faixas.map((faixa, indice) => {
                  const nome = status.data?.statuses.find((s) => s.id === faixa.statusId)?.nome ?? String(faixa.statusId);
                  const mudarFaixa = (parcial: Partial<FaixaForm>) =>
                    mudar({ faixas: form.faixas.map((item, i) => (i === indice ? { ...item, ...parcial } : item)) }, 'faixas');
                  return (
                    <div key={faixa.statusId} className="grid grid-cols-[minmax(0,1fr)_4.75rem_4.75rem] items-center gap-2">
                      <span className="truncate text-body text-ink">{nome}</span>
                      <Input invalid={Boolean(erros.faixas)} inputMode="decimal" aria-label={`${nome} ${t.minimo}`} value={faixa.min} onChange={(e) => mudarFaixa({ min: e.target.value.replace(/[^\d,.]/g, '').slice(0, 6) })} />
                      <Input invalid={Boolean(erros.faixas)} inputMode="decimal" aria-label={`${nome} ${t.maximo}`} value={faixa.max} onChange={(e) => mudarFaixa({ max: e.target.value.replace(/[^\d,.]/g, '').slice(0, 6) })} />
                    </div>
                  );
                })}
              </div>
            )}
            {erros.faixas ? (
              <p role="alert" className="mt-1.5 text-support text-danger">{erros.faixas}</p>
            ) : (
              <p className="mt-1.5 text-label text-ink-4">{t.faixasHint}</p>
            )}
          </div>
        )}
        <Checkbox
          label={t.reaproveitavel}
          description={t.reaproveitavelDescricao}
          checked={form.reaproveitavel}
          onChange={(e) => setForm((f) => ({ ...f, reaproveitavel: e.target.checked }))}
        />
      </Stack>
    </Drawer>
  );
}
