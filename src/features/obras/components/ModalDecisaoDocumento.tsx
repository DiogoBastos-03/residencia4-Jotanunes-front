import { useState } from 'react';
import {
  LIMITE_DECISOES,
  useDecidirDocumentos,
  useOpcoesReprovacao,
  type DestinoDecisao,
  type FalhaDecisao,
  type ResultadoDecisao,
} from '@/entities/analise';
import { mensagemDoErro } from '@/shared/api';
import { strings } from '@/shared/strings';
import { AlertBox, Button, ErrorState, Field, Modal, Select, Stack, Text, Textarea, useToast } from '@/shared/ui';

const t = strings.pages.obra.fornecedores.envios.documentos.decisao;

const TITULO: Record<DestinoDecisao, string> = {
  aprovado: t.tituloAprovar,
  reprovado: t.tituloReprovar,
  revisaoSolicitada: t.tituloReenviar,
};

const CONFIRMAR: Record<DestinoDecisao, string> = {
  aprovado: t.confirmarAprovar,
  reprovado: t.confirmarReprovar,
  revisaoSolicitada: t.confirmarReenviar,
};

function aviso(destino: DestinoDecisao, resultado: ResultadoDecisao): string {
  if (destino === 'aprovado') return t.toastAprovar(resultado.aprovados);
  if (destino === 'reprovado') return t.toastReprovar(resultado.reprovados);
  return t.toastReenviar(resultado.revisoes);
}

type ModalDecisaoDocumentoProps = {
  destino: DestinoDecisao | null;
  versaoIds: readonly string[];
  envioId: string;
  onClose: () => void;
  /** Versões que a API gravou nesta tentativa. A tabela tira essas da seleção. */
  onGravados: (versaoIds: readonly string[]) => void;
};

/** Comentário opcional nas três decisões. Reprovar ainda exige um motivo ativo. */
export function ModalDecisaoDocumento({ destino, versaoIds, envioId, onClose, onGravados }: ModalDecisaoDocumentoProps) {
  const decidir = useDecidirDocumentos(envioId);
  const opcoes = useOpcoesReprovacao(destino === 'reprovado');
  const { showToast } = useToast();
  const [visto, setVisto] = useState<DestinoDecisao | null>(null);
  const [exibicao, setExibicao] = useState<DestinoDecisao>('aprovado');
  const [lote, setLote] = useState<readonly string[]>([]);
  const [comentario, setComentario] = useState('');
  const [opcaoId, setOpcaoId] = useState('');
  const [erroCampo, setErroCampo] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [falhas, setFalhas] = useState<FalhaDecisao[]>([]);

  // O lote congela na abertura. Fechar não apaga o texto: a saída do modal ainda mostra a decisão.
  // Uma falha parcial troca o lote pelos que sobraram, sem reabrir.
  if (destino !== visto) {
    setVisto(destino);
    if (destino !== null) {
      setExibicao(destino);
      setLote(versaoIds);
      setComentario('');
      setOpcaoId('');
      setErroCampo(null);
      setErro(null);
      setFalhas([]);
    }
  }

  const motivos = opcoes.data ?? [];
  const motivosBloqueados = destino === 'reprovado' && (opcoes.isPending || opcoes.isError || motivos.length === 0);
  const desligado = decidir.isPending || destino === null || lote.length === 0 || lote.length > LIMITE_DECISOES || motivosBloqueados;

  function fechar() {
    if (decidir.isPending) return;
    onClose();
  }

  async function confirmar() {
    if (destino === null || lote.length === 0 || lote.length > LIMITE_DECISOES || decidir.isPending) return;
    const opcao = Number(opcaoId);
    if (destino === 'reprovado' && (!Number.isInteger(opcao) || opcao < 1)) {
      setErroCampo(t.semMotivo);
      return;
    }
    setErro(null);
    setErroCampo(null);
    setFalhas([]);
    const texto = comentario.trim();
    try {
      const resultado = await decidir.mutateAsync(
        lote.map((versaoId) => ({
          versaoId,
          destino,
          ...(texto.length > 0 ? { comentario: texto } : {}),
          ...(destino === 'reprovado' ? { opcaoReprovacaoId: opcao } : {}),
        })),
      );
      const falhou = new Set(resultado.falhas.map((falha) => falha.versaoId));
      const gravados = lote.filter((id) => !falhou.has(id));
      if (gravados.length > 0) onGravados(gravados);
      if (resultado.falhas.length === 0) {
        showToast(aviso(destino, resultado));
        onClose();
        return;
      }
      setFalhas(resultado.falhas);
      setLote(resultado.falhas.map((falha) => falha.versaoId));
    } catch (e) {
      setErro(mensagemDoErro(e));
    }
  }

  const opcoesSelect = [{ value: '', label: t.motivoPlaceholder }, ...motivos.map((item) => ({ value: String(item.id), label: item.motivo }))];

  return (
    <Modal
      open={destino !== null}
      onClose={fechar}
      title={TITULO[destino ?? exibicao]}
      description={t.texto(lote.length)}
      footer={
        <>
          <Button onClick={fechar} disabled={decidir.isPending}>
            {t.cancelar}
          </Button>
          <Button
            variant={(destino ?? exibicao) === 'reprovado' ? 'danger' : 'primary'}
            disabled={desligado}
            aria-busy={decidir.isPending}
            onClick={() => void confirmar()}
          >
            {decidir.isPending ? t.confirmando : CONFIRMAR[destino ?? exibicao]}
          </Button>
        </>
      }
    >
      {destino && (
        <Stack>
          {erro && (
            <AlertBox variant="error" title={t.erroTitle} withIcon>
              {erro}
            </AlertBox>
          )}
          {falhas.length > 0 && (
            <AlertBox variant="error" title={t.falhasTitle} withIcon>
              <ul className="flex flex-col gap-1">
                {falhas.map((falha) => (
                  <li key={falha.versaoId}>{falha.mensagem}</li>
                ))}
              </ul>
            </AlertBox>
          )}
          {destino === 'reprovado' && opcoes.isPending && (
            <Text size="support" tone="muted" role="status">
              {t.carregandoMotivos}
            </Text>
          )}
          {destino === 'reprovado' && opcoes.isError && (
            <ErrorState variant="compact" framed={false} description={mensagemDoErro(opcoes.error)} onRetry={() => void opcoes.refetch()} />
          )}
          {destino === 'reprovado' && opcoes.isSuccess && motivos.length === 0 && <AlertBox variant="warning">{t.motivoVazio}</AlertBox>}
          {destino === 'reprovado' && motivos.length > 0 && (
            <Field label={t.motivo} error={erroCampo}>
              {(control) => (
                <Select
                  {...control}
                  options={opcoesSelect}
                  value={opcaoId}
                  onChange={(e) => {
                    setOpcaoId(e.target.value);
                    setErroCampo(null);
                  }}
                />
              )}
            </Field>
          )}
          <Field label={t.comentario} hint={t.comentarioHint}>
            {(control) => (
              <Textarea {...control} rows={3} maxLength={500} value={comentario} onChange={(e) => setComentario(e.target.value)} />
            )}
          </Field>
        </Stack>
      )}
    </Modal>
  );
}
