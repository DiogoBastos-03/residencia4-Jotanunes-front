import type { IsoDate } from '../common';

/** Formato de arquivo aceito (PDF, PNG…). Só os ativos vêm da API. */
export type FormatoArquivo = { id: number; nome: string; icone: string; tipo: string };

/** Tipo de documento que uma lista de exigências pode pedir. */
export type DefinicaoDocumento = {
  id: string;
  nome: string;
  descricao: string;
  tamanhoMaxBytes: number;
  /** O mesmo arquivo pode ser reaproveitado em outra exigência. */
  reaproveitavel: boolean;
  /** Dias de validade a partir da emissão; null = não vence. */
  validadeDias: number | null;
  formatoIds: number[];
};

/** Documento de exemplo já gravado. O back não devolve o nome do arquivo. */
export type ExemploDefinicao = { id: string; hash: string | null; previewUrl: string | null };

export type DefinicaoDocumentoDetalhe = DefinicaoDocumento & { criadoEm: IsoDate; atualizadoEm: IsoDate; exemplos: ExemploDefinicao[] };

/** Limite do back (RNF03): 20 MB. */
export const TAMANHO_MAX_BYTES = 20 * 1024 * 1024;

/** O back aceita no máximo 10 documentos de exemplo por tipo. */
export const MAX_EXEMPLOS = 10;

/** Status ativo de score, na ordem em que as faixas são avaliadas. */
export type StatusScore = { id: number; nome: string };

/** Limites numéricos das faixas mais a lista de status que o cadastro tem de preencher. */
export type RegrasScore = { min: number; max: number; passo: number; statuses: StatusScore[] };
