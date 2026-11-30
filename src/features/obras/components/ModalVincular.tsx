import { useEffect, useState } from 'react';
import { LinkIcon } from '@heroicons/react/24/outline';
import { useVincularFornecedor } from '@/entities/obra';
import { useWorkflowsDaEmpresaNaObra, type WorkflowDaEmpresaNaObra } from '@/entities/exigencias';
import { ApiError, mensagemDoErro } from '@/shared/api';
import { strings } from '@/shared/strings';
import { AlertBox, Button, Checkbox, Field, InfoNote, Input, Modal, Select, Stack, Text, useToast } from '@/shared/ui';

const t = strings.modais.vincular;

/**
 * De qual lado o vínculo é feito: na ficha da obra escolhe-se o fornecedor; na ficha do
 * fornecedor, a obra. A rota é a mesma (POST …/constructions/{obraId}/enterprises).
 */
export type LadoVinculo =
  | { de: 'obra'; obraId: string; nomeObra: string }
  | { de: 'fornecedor'; fornecedorId: string; razaoSocial: string };

type Props = {
  lado: LadoVinculo;
  /** O que dá para escolher do outro lado (já filtrado pelo que o back aceita). */
  opcoes: ReadonlyArray<{ id: string; nome: string }>;
  open: boolean;
  onClose: () => void;
};

type Erros = { escolha?: string };

/** Prazo do formulário (texto) → dias, ou null se fora de 1–9999. */
function prazoValido(texto: string): number | null {
  const n = Number(texto);
  return texto !== '' && Number.isInteger(n) && n >= 1 && n <= 9999 ? n : null;
}

/** Erro da API → campo do modal ou mensagem geral, sempre pela tabela por code. */
function errosDaApi(e: unknown, deObra: boolean): { campos: Erros; topo: string | null } {
  if (e instanceof ApiError && e.code === 'INVALID_LIMIT_EXPIRES_DAYS') return { campos: {}, topo: e.mensagem };
  if (e instanceof ApiError && e.code === 'VALIDATION_ERROR') {
    const campos: Erros = {};
    if (e.errosDoCampo('enterpriseId').length) campos.escolha = deObra ? strings.errosApi.porCampo.fornecedor : strings.errosApi.porCampo.obra;
    const prazoRecusado = e.camposComErro.includes('workflowVersions') || e.errosDoCampo('limitExpiresDays').length > 0;
    if (prazoRecusado) return { campos, topo: strings.errosApi.porCampo.prazo };
    return { campos, topo: Object.keys(campos).length ? null : e.mensagem };
  }
  return { campos: {}, topo: mensagemDoErro(e) };
}

export function ModalVincular({ lado, opcoes, open, onClose }: Props) {
  const vincular = useVincularFornecedor();
  const { showToast } = useToast();
  const [escolha, setEscolha] = useState('');
  const [marcados, setMarcados] = useState<ReadonlySet<string>>(new Set());
  const [prazos, setPrazos] = useState<Readonly<Record<string, string>>>({});
  const [errosPrazo, setErrosPrazo] = useState<Readonly<Record<string, string>>>({});
  const [erros, setErros] = useState<Erros>({});
  const [topo, setTopo] = useState<string | null>(null);

  const deObra = lado.de === 'obra';
  const obraId = open && lado.de === 'obra' ? lado.obraId : open && lado.de === 'fornecedor' ? escolha : '';
  const fornecedorId = open && lado.de === 'fornecedor' ? lado.fornecedorId : open && lado.de === 'obra' ? escolha : '';
  const workflowsQuery = useWorkflowsDaEmpresaNaObra(obraId, fornecedorId);
  const lista = workflowsQuery.data ?? [];

  useEffect(() => {
    setEscolha('');
    setMarcados(new Set());
    setPrazos({});
    setErrosPrazo({});
    setErros({});
    setTopo(null);
  }, [open]);

  function escolher(id: string) {
    setEscolha(id);
    setMarcados(new Set());
    setPrazos({});
    setErrosPrazo({});
    setErros({});
    setTopo(null);
  }

  function alternar(versaoId: string) {
    setMarcados((atual) => {
      const proximo = new Set(atual);
      if (proximo.has(versaoId)) proximo.delete(versaoId);
      else proximo.add(versaoId);
      return proximo;
    });
    setErrosPrazo((atual) => {
      if (!atual[versaoId]) return atual;
      const proximo = { ...atual };
      delete proximo[versaoId];
      return proximo;
    });
  }

  const idsProntos = obraId.length > 0 && fornecedorId.length > 0;
  // Confirmar antes da lista gravaria o vínculo sem workflow, e esta tela não consegue acrescentar depois.
  const workflowsPendentes = idsProntos && workflowsQuery.isPending;

  async function confirmar() {
    if (workflowsPendentes) return;
    const novos: Erros = {
      escolha: escolha ? undefined : deObra ? strings.errosApi.porCampo.fornecedor : strings.errosApi.porCampo.obra,
    };
    const prazosNovos: Record<string, string> = {};
    const workflows: { versaoId: string; prazoDias: number }[] = [];
    for (const item of lista) {
      if (item.jaSegue || !marcados.has(item.versaoId)) continue;
      const dias = prazoValido(prazos[item.versaoId] ?? '');
      if (dias === null) prazosNovos[item.versaoId] = strings.errosApi.porCampo.prazo;
      else workflows.push({ versaoId: item.versaoId, prazoDias: dias });
    }
    setErros(novos);
    setErrosPrazo(prazosNovos);
    setTopo(null);
    if (novos.escolha || Object.keys(prazosNovos).length > 0) return;
    try {
      await vincular.mutateAsync({
        obraId: lado.de === 'obra' ? lado.obraId : escolha,
        fornecedorId: lado.de === 'fornecedor' ? lado.fornecedorId : escolha,
        workflows: workflows.length > 0 ? workflows : undefined,
      });
      showToast(t.toast(workflows.length));
      onClose();
    } catch (e) {
      const m = errosDaApi(e, deObra);
      setErros(m.campos);
      setTopo(m.topo);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={deObra ? t.titleFornecedor : t.titleObra}
      description={lado.de === 'obra' ? t.descricaoFornecedor(lado.nomeObra) : t.descricaoObra(lado.razaoSocial)}
      footer={
        <>
          <Button onClick={onClose}>{t.cancelar}</Button>
          <Button
            variant="primary"
            icon={LinkIcon}
            disabled={vincular.isPending || opcoes.length === 0 || workflowsPendentes}
            aria-busy={vincular.isPending || workflowsPendentes}
            onClick={() => void confirmar()}
          >
            {vincular.isPending ? t.confirmando : t.confirmar}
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
        {opcoes.length === 0 ? (
          <InfoNote>{deObra ? t.semFornecedores : t.semObras}</InfoNote>
        ) : (
          <>
            <Field label={deObra ? t.fornecedor : t.obra} error={erros.escolha}>
              {(control) => (
                <Select
                  {...control}
                  value={escolha}
                  onChange={(e) => escolher(e.target.value)}
                  options={[{ value: '', label: t.escolha }, ...opcoes.map((o) => ({ value: o.id, label: o.nome }))]}
                />
              )}
            </Field>
            {idsProntos && (
              <WorkflowsDoVinculo
                carregando={workflowsQuery.isPending}
                falhou={workflowsQuery.isError}
                lista={lista}
                marcados={marcados}
                prazos={prazos}
                errosPrazo={errosPrazo}
                onAlternar={alternar}
                onPrazo={(versaoId, valor) => setPrazos((atual) => ({ ...atual, [versaoId]: valor }))}
              />
            )}
          </>
        )}
      </Stack>
    </Modal>
  );
}

function WorkflowsDoVinculo({
  carregando,
  falhou,
  lista,
  marcados,
  prazos,
  errosPrazo,
  onAlternar,
  onPrazo,
}: {
  carregando: boolean;
  falhou: boolean;
  lista: readonly WorkflowDaEmpresaNaObra[];
  marcados: ReadonlySet<string>;
  prazos: Readonly<Record<string, string>>;
  errosPrazo: Readonly<Record<string, string>>;
  onAlternar: (versaoId: string) => void;
  onPrazo: (versaoId: string, valor: string) => void;
}) {
  return (
    <Stack gap="sm">
      <div>
        <Text as="span" size="label" weight="medium" tone="soft">
          {t.workflows}
        </Text>
        <Text size="support" tone="muted" className="mt-0.5">
          {t.workflowsHint}
        </Text>
      </div>
      {carregando && (
        <Text size="support" tone="muted" role="status">
          {t.carregando}
        </Text>
      )}
      {falhou && (
        <AlertBox variant="error" withIcon>
          {t.erroWorkflows}
        </AlertBox>
      )}
      {!carregando && !falhou && lista.length === 0 && <InfoNote>{t.semWorkflows}</InfoNote>}
      {lista.map((item) => {
        const marcado = item.jaSegue || marcados.has(item.versaoId);
        return (
          <div key={item.versaoId}>
            <Checkbox
              checked={marcado}
              locked={item.jaSegue}
              label={item.nome}
              description={item.jaSegue ? t.jaSegue(strings.dominio.tipo[item.tipo]) : strings.dominio.tipo[item.tipo]}
              onChange={() => onAlternar(item.versaoId)}
            />
            {!item.jaSegue && marcados.has(item.versaoId) && (
              <Field label={t.prazoItem} hint={t.prazoHint} error={errosPrazo[item.versaoId]} className="mt-2 pl-7">
                {(control) => (
                  <Input
                    {...control}
                    inputMode="numeric"
                    value={prazos[item.versaoId] ?? ''}
                    onChange={(e) => onPrazo(item.versaoId, e.target.value.replace(/\D/g, '').slice(0, 4))}
                  />
                )}
              </Field>
            )}
          </div>
        );
      })}
    </Stack>
  );
}
