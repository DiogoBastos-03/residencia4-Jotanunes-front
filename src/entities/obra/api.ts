import { http, PREFIXO } from '@/shared/api';
import type { Pagina } from '../fornecedor/model';
import { filtrosObrasParaApi, paginaObrasDaApi, vinculoParaApi, type DadosVinculo, type FiltrosObras } from './mapper';
import type { ObraResumo } from './model';
import { constructionPageSchema } from './schema';

/** Rota do vínculo: o controller fica em `construction/constructions` (com o segmento `construction` a mais). */
const VINCULO = (obraId: string) => `${PREFIXO}/construction/constructions/${obraId}/enterprises`;

/** Módulo construction (1 rota). */
export const obraApi = {
  /** GET /constructions (paginado; filtro por fornecedor). A obra da barra entra no cliente, salvo `ignorarFiltroObra`. */
  async listar(filtros: FiltrosObras = {}, signal?: AbortSignal, opcoes?: { ignorarFiltroObra?: boolean }): Promise<Pagina<ObraResumo>> {
    const r = await http.json('GET', `${PREFIXO}/constructions`, constructionPageSchema, {
      query: filtrosObrasParaApi(filtros),
      signal,
      ignorarFiltroObra: opcoes?.ignorarFiltroObra,
    });
    return paginaObrasDaApi(r);
  },

  /** POST …/construction/constructions/{obraId}/enterprises → 201 sem corpo. */
  async vincularFornecedor(obraId: string, dados: DadosVinculo, signal?: AbortSignal): Promise<void> {
    await http.semCorpo('POST', VINCULO(obraId), { body: vinculoParaApi(dados), signal });
  },

  /** DELETE …/construction/constructions/{obraId}/enterprises/{fornecedorId} → 204. */
  desvincularFornecedor(obraId: string, fornecedorId: string, signal?: AbortSignal): Promise<void> {
    return http.semCorpo('DELETE', `${VINCULO(obraId)}/${fornecedorId}`, { signal });
  },
};
