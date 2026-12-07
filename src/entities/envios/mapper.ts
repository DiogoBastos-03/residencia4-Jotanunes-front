import { momentoDeUtc } from '../lib/datasApi';
import type { AnaliseDocumento, DirecaoEnvios, DocumentoDoEnvio, EnvioFormulario, ObservacaoDocumento, OrdenacaoEnvios, OrdenarEnviosPor, PaginaEnvios, PaginaVersoes, SituacaoEnvio, VersaoDoDocumento } from './model';
import { observacaoColunaSchema, type DocumentSubmissionDetail, type DocumentSubmissionVersionItem, type DocumentSubmissionVersionPage, type EnterpriseWorkflowSubmission, type EnterpriseWorkflowSubmissionPage, type ObservacaoColuna, type WorkflowSubmissionStatus } from './schema';

const SITUACAO_DA_API = {
  Pending: 'pendente',
  Approved: 'aprovado',
  Rejected: 'reprovado',
  Cancelled: 'cancelado',
  RevisionRequired: 'revisaoSolicitada',
} as const satisfies Record<WorkflowSubmissionStatus, SituacaoEnvio>;

const ORDENAR_PARA_API = {
  ultimoEnvio: 'LastSubmittedAt',
  criacao: 'CreatedAt',
  situacao: 'Status',
} as const satisfies Record<OrdenarEnviosPor, string>;

const DIRECAO_PARA_API = {
  desc: 'Desc',
  asc: 'Asc',
} as const satisfies Record<DirecaoEnvios, string>;

export function ordenacaoParaApi(ordenacao: OrdenacaoEnvios): { sortBy: string; sortDirection: string } {
  return { sortBy: ORDENAR_PARA_API[ordenacao.ordenarPor], sortDirection: DIRECAO_PARA_API[ordenacao.direcao] };
}

function envioDaApi(item: EnterpriseWorkflowSubmission): EnvioFormulario {
  return {
    id: item.workflowSubmissionId,
    workflowNome: item.workflowName,
    workflowVersao: item.workflowVersion,
    situacao: SITUACAO_DA_API[item.status],
    criadoEm: momentoDeUtc(item.createdAt),
    ultimoEnvioEm: momentoDeUtc(item.lastSubmittedAt),
  };
}

export function paginaEnviosDaApi(pagina: EnterpriseWorkflowSubmissionPage): PaginaEnvios {
  return { itens: pagina.items.map(envioDaApi), proximoCursor: pagina.nextCursor };
}

function colunasDe(lista: readonly ObservacaoColuna[]): ObservacaoDocumento[] {
  return lista.map((item) => ({ coluna: item.nmColumn, texto: item.observation }));
}

/** Array já parseado, JSON desse array dentro da string, ou texto puro. */
function lerObservacao(valor: string | ObservacaoColuna[]): { observacoes: ObservacaoDocumento[]; texto: string | null } {
  if (Array.isArray(valor)) return { observacoes: colunasDe(valor), texto: null };
  try {
    const lido = observacaoColunaSchema.array().safeParse(JSON.parse(valor));
    if (lido.success) return { observacoes: colunasDe(lido.data), texto: null };
  } catch {
    // Texto que não é JSON segue como observação única.
  }
  return { observacoes: [], texto: valor.trim() === '' ? null : valor };
}

type IaApi = NonNullable<DocumentSubmissionVersionItem['version']['ia']>;

function analiseDaApi(ia: IaApi | null): AnaliseDocumento | null {
  if (!ia) return null;
  const observacao = lerObservacao(ia.observation);
  return {
    tokensUsados: ia.tokensUsed,
    observacoes: observacao.observacoes,
    texto: observacao.texto,
    score: ia.score,
    faixa: ia.scoreStatus ? { id: ia.scoreStatus.scoreStatusId, nome: ia.scoreStatus.name } : null,
  };
}

function documentoDaApi(item: DocumentSubmissionDetail): DocumentoDoEnvio {
  const analise = analiseDaApi(item.version?.ia ?? null);
  return {
    id: item.documentSubmissionId,
    envioId: item.workflowSubmissionId,
    definicaoId: item.documentDefinitionId,
    versaoId: item.version?.documentSubmissionVersionId ?? null,
    situacao: item.version ? SITUACAO_DA_API[item.version.status] : null,
    ultimoEnvioEm: momentoDeUtc(item.lastSendAt),
    validade: item.expiresAt ? momentoDeUtc(item.expiresAt) : null,
    prazo: item.deadlineAt ? momentoDeUtc(item.deadlineAt) : null,
    motivo: item.reason,
    pedidoPor: item.requestedBy,
    analise,
  };
}

export function documentosDaApi(lista: readonly DocumentSubmissionDetail[]): DocumentoDoEnvio[] {
  return lista.map(documentoDaApi);
}

function versaoDaApi(item: DocumentSubmissionVersionItem): VersaoDoDocumento {
  return {
    id: item.version.documentSubmissionVersionId,
    documentoId: item.documentSubmissionId,
    vigente: item.version.isCurrent,
    situacao: SITUACAO_DA_API[item.version.status],
    criadaEm: momentoDeUtc(item.version.createdAt),
    analise: analiseDaApi(item.version.ia),
    motivo: item.reason,
    pedidoPor: item.requestedBy,
  };
}

export function paginaVersoesDaApi(pagina: DocumentSubmissionVersionPage): PaginaVersoes {
  return { itens: pagina.items.map(versaoDaApi), proximoCursor: pagina.nextCursor };
}
