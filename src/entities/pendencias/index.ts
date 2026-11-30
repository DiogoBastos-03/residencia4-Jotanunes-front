export type { ExigenciaPendenteObra, LinhaPendencias, Postergacao, SituacaoPendencia } from './model';
export { SITUACOES_PENDENCIA, contagemDaSituacao, situacoesCanonicas } from './model';
export { pendenciasApi } from './api';
export * as pendenciasSchemas from './schema';
export { usePainelPendencias, usePendenciasDaObra } from './consultas';
