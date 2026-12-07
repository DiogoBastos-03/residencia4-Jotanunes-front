import { http, PREFIXO } from '@/shared/api';
import { documentosDaApi, ordenacaoParaApi, paginaEnviosDaApi, paginaVersoesDaApi } from './mapper';
import { LIMITE_ENVIOS, LIMITE_VERSOES, type DocumentoDoEnvio, type OrdenacaoEnvios, type PaginaEnvios, type PaginaVersoes } from './model';
import { documentSubmissionListSchema, documentSubmissionVersionPageSchema, enterpriseWorkflowSubmissionPageSchema } from './schema';

const BASE = `${PREFIXO}/workflow`;

export const enviosApi = {
  /**
   * GET …/constructions/{obraId}/enterprises/{empresaId}/submissions.
   * `cursor` só entra a partir da segunda página e só vale para esta ordenação.
   */
  async daEmpresa(obraId: string, empresaId: string, ordenacao: OrdenacaoEnvios, cursor?: string, signal?: AbortSignal): Promise<PaginaEnvios> {
    const pagina = await http.json('GET', `${BASE}/constructions/${obraId}/enterprises/${empresaId}/submissions`, enterpriseWorkflowSubmissionPageSchema, {
      signal,
      query: { ...ordenacaoParaApi(ordenacao), limit: LIMITE_ENVIOS, cursor },
    });
    return paginaEnviosDaApi(pagina);
  },

  /** GET …/submissions/{envioId}/documents. Lista fechada: a versão vigente de cada documento. */
  async documentos(envioId: string, signal?: AbortSignal): Promise<DocumentoDoEnvio[]> {
    const lista = await http.json('GET', `${BASE}/submissions/${envioId}/documents`, documentSubmissionListSchema, { signal });
    return documentosDaApi(lista);
  },

  /**
   * GET …/document-submissions/{documentoId}/versions.
   * `cursor` só entra a partir da segunda página. A primeira não manda o parâmetro.
   */
  async versoes(documentoId: string, cursor?: string, signal?: AbortSignal): Promise<PaginaVersoes> {
    const pagina = await http.json('GET', `${BASE}/document-submissions/${documentoId}/versions`, documentSubmissionVersionPageSchema, {
      signal,
      query: { limit: LIMITE_VERSOES, cursor },
    });
    return paginaVersoesDaApi(pagina);
  },

  /**
   * Formulário (workflow submission) a que o documento pertence. Não há rota própria: a página de
   * versões repete o `workflowSubmissionId` em cada item, então basta a primeira. Null sem versão.
   */
  async envioDoDocumento(documentoId: string, signal?: AbortSignal): Promise<string | null> {
    const pagina = await http.json('GET', `${BASE}/document-submissions/${documentoId}/versions`, documentSubmissionVersionPageSchema, {
      signal,
      query: { limit: 1 },
    });
    return pagina.items[0]?.workflowSubmissionId ?? null;
  },

  /** GET /document-submission-versions/{versaoId}/file. Binário da versão, vigente ou antiga. */
  arquivo(versaoId: string, signal?: AbortSignal): Promise<{ blob: Blob; nomeArquivo: string }> {
    return http.arquivo('GET', `${PREFIXO}/document-submission-versions/${versaoId}/file`, 'documento', { signal });
  },
};
