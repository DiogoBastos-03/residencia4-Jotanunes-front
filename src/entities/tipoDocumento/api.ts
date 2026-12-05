import { http, PREFIXO, type ListagemPaginada } from '@/shared/api';
import type { Pagina } from '../fornecedor/model';
import { definicaoDaApi, definicaoDetalheDaApi, edicaoDefinicaoParaApi, formatoDaApi, novaDefinicaoParaForm, regrasScoreDaApi, type DadosCriacaoDefinicao, type DadosDefinicao } from './mapper';
import type { DefinicaoDocumento, DefinicaoDocumentoDetalhe, FormatoArquivo, RegrasScore } from './model';
import { createDocumentDefinitionResponseSchema, documentDefinitionDetailSchema, documentDefinitionPageSchema, documentFormatListSchema, scoreRulesSchema } from './schema';

const BASE = `${PREFIXO}/workflow`;

export const tipoDocumentoApi = {
  /** GET /workflow/document-formats — só os ativos, por nome. */
  async listarFormatos(signal?: AbortSignal): Promise<FormatoArquivo[]> {
    return (await http.json('GET', `${BASE}/document-formats`, documentFormatListSchema, { signal })).map(formatoDaApi);
  },

  /** GET /workflow/score-statuses — limites das faixas e status ativos, em ordem de id. */
  async listarStatusScore(signal?: AbortSignal): Promise<RegrasScore> {
    return regrasScoreDaApi(await http.json('GET', `${BASE}/score-statuses`, scoreRulesSchema, { signal }));
  },

  /** GET /workflow/document-definitions (paginado; filtro por nome). A obra da barra entra no cliente, salvo `ignorarFiltroObra`. */
  async listar(filtros: ListagemPaginada & { nome?: string } = {}, signal?: AbortSignal, opcoes?: { ignorarFiltroObra?: boolean }): Promise<Pagina<DefinicaoDocumento>> {
    const r = await http.json('GET', `${BASE}/document-definitions`, documentDefinitionPageSchema, {
      query: { name: filtros.nome, page: filtros.pagina, pageSize: filtros.porPagina },
      signal,
      ignorarFiltroObra: opcoes?.ignorarFiltroObra,
    });
    return { itens: r.items.map(definicaoDaApi), total: r.totalCount, pagina: r.page, porPagina: r.pageSize };
  },

  async detalhar(id: string, signal?: AbortSignal): Promise<DefinicaoDocumentoDetalhe> {
    return definicaoDetalheDaApi(await http.json('GET', `${BASE}/document-definitions/${id}`, documentDefinitionDetailSchema, { signal }));
  },

  /** POST multipart → id criado. Exemplos e faixas só existem na criação. */
  async criar(dados: DadosCriacaoDefinicao, signal?: AbortSignal): Promise<string> {
    const r = await http.json('POST', `${BASE}/document-definitions`, createDocumentDefinitionResponseSchema, { body: novaDefinicaoParaForm(dados), signal });
    return r.documentDefinitionId;
  },

  /** PATCH só com o que mudou. Resolve false sem chamar a API quando nada mudou. */
  async editar(atual: DefinicaoDocumento, dados: DadosDefinicao, signal?: AbortSignal): Promise<boolean> {
    const corpo = edicaoDefinicaoParaApi(atual, dados);
    if (Object.keys(corpo).length === 0) return false;
    await http.semCorpo('PATCH', `${BASE}/document-definitions/${atual.id}`, { body: corpo, signal });
    return true;
  },
};
