import { http, PREFIXO } from '@/shared/api';
import { itemParaApi, opcaoDaApi, resultadoDaApi } from './mapper';
import type { ItemDecisao, OpcaoReprovacao, ResultadoDecisao } from './model';
import { analyzeDocumentOutputSchema, rejectionOptionListSchema } from './schema';

const BASE = `${PREFIXO}/analysis`;

export const analiseApi = {
  /**
   * POST /analysis/decisions. Um item com erro de regra volta 404, 409 ou 422.
   * De dois a 50, a resposta é 200 e cada falha fica em `failures`.
   */
  async decidir(itens: readonly ItemDecisao[], signal?: AbortSignal): Promise<ResultadoDecisao> {
    const resposta = await http.json('POST', `${BASE}/decisions`, analyzeDocumentOutputSchema, {
      body: itens.map(itemParaApi),
      signal,
    });
    return resultadoDaApi(resposta);
  },

  /** GET /analysis/rejection-options?active=true. O id é o valor; o texto é o motivo. */
  async opcoesAtivas(signal?: AbortSignal): Promise<OpcaoReprovacao[]> {
    const lista = await http.json('GET', `${BASE}/rejection-options`, rejectionOptionListSchema, {
      query: { active: true },
      signal,
    });
    return lista.map(opcaoDaApi);
  },
};
