import type { IsoDate } from '../common';

/** Situação do envio do formulário, como o back devolve em texto. */
export type SituacaoEnvio = 'pendente' | 'aprovado' | 'reprovado' | 'cancelado' | 'revisaoSolicitada';

export type EnvioFormulario = {
  id: string;
  workflowNome: string;
  /** Número da versão (1, 1.5), não o id. */
  workflowVersao: number;
  situacao: SituacaoEnvio;
  /** Criação do envio. */
  criadoEm: IsoDate;
  /** Último submit. */
  ultimoEnvioEm: IsoDate;
};

export type PaginaEnvios = {
  itens: EnvioFormulario[];
  /** Null na última página. Só vale para a ordenação que o gerou. */
  proximoCursor: string | null;
};

export const ORDENAR_ENVIOS_POR = ['ultimoEnvio', 'criacao', 'situacao'] as const;
export type OrdenarEnviosPor = (typeof ORDENAR_ENVIOS_POR)[number];

export const DIRECOES_ENVIO = ['desc', 'asc'] as const;
export type DirecaoEnvios = (typeof DIRECOES_ENVIO)[number];

export type OrdenacaoEnvios = {
  ordenarPor: OrdenarEnviosPor;
  direcao: DirecaoEnvios;
};

/** LastSubmittedAt, decrescente — o padrão da rota. */
export const ORDENACAO_PADRAO: OrdenacaoEnvios = { ordenarPor: 'ultimoEnvio', direcao: 'desc' };

/** Quantidade pedida a cada página. A rota aceita de 1 a 50. */
export const LIMITE_ENVIOS = 20;

/** Quantidade pedida a cada página do histórico. A rota aceita de 1 a 50; o scroll mantém este valor. */
export const LIMITE_VERSOES = 20;

/** Uma linha da observação da IA, quando `observation` vem (ou é) o array de colunas. */
export type ObservacaoDocumento = {
  coluna: string;
  texto: string;
};

export type AnaliseDocumento = {
  tokensUsados: number;
  observacoes: ObservacaoDocumento[];
  /** Texto puro, quando a observation não é o array de colunas. */
  texto: string | null;
  score: number;
  faixa: { id: number; nome: string } | null;
};

/** Documento de um envio de formulário, com a versão vigente. */
export type DocumentoDoEnvio = {
  id: string;
  envioId: string;
  /** Tipo de documento. O nome vem do catálogo (/document-definitions): a rota não o traz. */
  definicaoId: string;
  /** Versão vigente. Null quando o documento ainda não tem arquivo. */
  versaoId: string | null;
  /** Null quando o documento ainda não tem versão. */
  situacao: SituacaoEnvio | null;
  ultimoEnvioEm: IsoDate;
  /** Null quando o documento não vence. */
  validade: IsoDate | null;
  prazo: IsoDate | null;
  motivo: string | null;
  pedidoPor: string | null;
  /** Null quando não houve análise, ou quando não há versão. */
  analise: AnaliseDocumento | null;
};

/** Uma versão do documento, da mais nova para a mais antiga. */
export type VersaoDoDocumento = {
  id: string;
  documentoId: string;
  vigente: boolean;
  situacao: SituacaoEnvio;
  criadaEm: IsoDate;
  /** Null quando esta versão ainda não tem análise. */
  analise: AnaliseDocumento | null;
  /** Do documento, repetido em todas as versões. */
  motivo: string | null;
  /** Do documento, repetido em todas as versões. */
  pedidoPor: string | null;
};

export type PaginaVersoes = {
  itens: VersaoDoDocumento[];
  /** Null na última página. Só vale para este documento e este limite. */
  proximoCursor: string | null;
};
