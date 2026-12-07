import type { IsoDate } from '../common';

/** Ordem estável das situações — a mesma dos cards e da query string. */
export const SITUACOES_PENDENCIA = ['pendente', 'aVencer', 'vencida', 'postergada'] as const;

export type SituacaoPendencia = (typeof SITUACOES_PENDENCIA)[number];

/** Devolve as situações na ordem dos cards, sem repetir. */
export function situacoesCanonicas(situacoes: readonly SituacaoPendencia[]): SituacaoPendencia[] {
  return SITUACOES_PENDENCIA.filter((situacao) => situacoes.includes(situacao));
}

/** Uma linha do painel de pendências: uma obra, com as contagens de cada situação. */
export type LinhaPendencias = {
  obraId: string;
  obraNome: string;
  /** Nunca enviadas, ou com o último envio não aprovado, sem postergação ativa. */
  pendentes: number;
  /** Aprovadas que vencem em até 30 dias. */
  aVencer: number;
  vencidas: number;
  postergadas: number;
};

/** Uma exigência vigente da obra, na situação em que o painel a conta. */
export type ExigenciaPendenteObra = {
  fornecedorId: string;
  fornecedorNome: string;
  workflowId: number;
  workflowNome: string;
  workflowVersaoId: string;
  workflowVersao: number;
  documentoDefinicaoId: string;
  documentoDefinicaoNome: string;
  /** Documento enviado mais recente do tipo nesta obra (documentSubmissionId, não o formulário). Nulo quando a exigência nunca foi enviada. */
  envioId: string | null;
  situacao: SituacaoPendencia;
  /** Data final do prazo (yyyy-MM-dd): vencimento, limite da postergação ou prazo do vínculo. */
  prazo: IsoDate;
};

export type Postergacao = {
  /** Dia (yyyy-MM-dd), posterior a hoje. O prazo vale até o fim desse dia. */
  prazo: IsoDate;
  /** Obrigatório, até 500 caracteres. Vai para o fornecedor. */
  motivo: string;
};

const CONTAGEM: Record<SituacaoPendencia, (linha: LinhaPendencias) => number> = {
  pendente: (linha) => linha.pendentes,
  aVencer: (linha) => linha.aVencer,
  vencida: (linha) => linha.vencidas,
  postergada: (linha) => linha.postergadas,
};

/** Contagem da obra naquela situação. */
export function contagemDaSituacao(linha: LinhaPendencias, situacao: SituacaoPendencia): number {
  return CONTAGEM[situacao](linha);
}
