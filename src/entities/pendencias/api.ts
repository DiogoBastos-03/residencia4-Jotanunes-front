import { http, PREFIXO } from '@/shared/api';
import { exigenciaObraDaApi, linhaDaApi, postergacaoParaApi, situacaoParaApi } from './mapper';
import { situacoesCanonicas, type ExigenciaPendenteObra, type LinhaPendencias, type Postergacao, type SituacaoPendencia } from './model';
import { constructionPendingResponseSchema, pendingPanelResponseSchema } from './schema';

const BASE = `${PREFIXO}/pending-panel`;

/** Módulo expiration. A exigência é identificada pelo envio mais recente do tipo (documentSubmissionId). */
export const pendenciasApi = {
  /** GET /pending-panel — uma linha por obra com exigência vigente. A obra da barra entra no cliente, salvo `ignorarFiltroObra`. */
  async painel(signal?: AbortSignal, opcoes?: { ignorarFiltroObra?: boolean }): Promise<LinhaPendencias[]> {
    return (await http.json('GET', BASE, pendingPanelResponseSchema, { signal, ignorarFiltroObra: opcoes?.ignorarFiltroObra })).map(linhaDaApi);
  },

  /**
   * GET /pending-panel/constructions/{id} — exigências vigentes da obra.
   * Sem situações, o back devolve as quatro. Com situações, manda `?situation=` repetido.
   */
  async daObra(obraId: string, situacoes: readonly SituacaoPendencia[] = [], signal?: AbortSignal): Promise<ExigenciaPendenteObra[]> {
    const canonicas = situacoesCanonicas(situacoes);
    const rows = await http.json('GET', `${BASE}/constructions/${obraId}`, constructionPendingResponseSchema, {
      signal,
      query: canonicas.length > 0 ? { situation: canonicas.map(situacaoParaApi) } : undefined,
    });
    return rows.map(exigenciaObraDaApi);
  },

  /** POST /pending-panel/requirements/{id}/postpone. */
  postergar(documentoId: string, postergacao: Postergacao, signal?: AbortSignal): Promise<void> {
    return http.semCorpo('POST', `${BASE}/requirements/${documentoId}/postpone`, { body: postergacaoParaApi(postergacao), signal });
  },

  /** POST /pending-panel/requirements/{id}/cancel-postponement — sem corpo. */
  cancelarPostergacao(documentoId: string, signal?: AbortSignal): Promise<void> {
    return http.semCorpo('POST', `${BASE}/requirements/${documentoId}/cancel-postponement`, { signal });
  },
};
