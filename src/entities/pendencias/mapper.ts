import { paraDataSimples } from '../lib/datasApi';
import type { ExigenciaPendenteObra, LinhaPendencias, Postergacao, SituacaoPendencia } from './model';
import type { ConstructionPendingItem, ConstructionPendingSituation, PendingPanelRow, PostponeRequest } from './schema';

const PARA_API = {
  pendente: 'Pending',
  aVencer: 'Upcoming',
  vencida: 'Expired',
  postergada: 'Postponed',
} as const satisfies Record<SituacaoPendencia, ConstructionPendingSituation>;

const DA_API = {
  Pending: 'pendente',
  Upcoming: 'aVencer',
  Expired: 'vencida',
  Postponed: 'postergada',
} as const satisfies Record<ConstructionPendingSituation, SituacaoPendencia>;

export function situacaoParaApi(situacao: SituacaoPendencia): ConstructionPendingSituation {
  return PARA_API[situacao];
}

export function situacaoDaApi(situacao: ConstructionPendingSituation): SituacaoPendencia {
  return DA_API[situacao];
}

export function linhaDaApi(r: PendingPanelRow): LinhaPendencias {
  return {
    obraId: r.constructionId,
    obraNome: r.constructionName,
    pendentes: r.pendingCount,
    aVencer: r.upcomingCount,
    vencidas: r.expiredCount,
    postergadas: r.postponedCount,
  };
}

export function exigenciaObraDaApi(r: ConstructionPendingItem): ExigenciaPendenteObra {
  return {
    fornecedorId: r.enterpriseId,
    fornecedorNome: r.enterpriseName,
    workflowId: r.workFlowId,
    workflowNome: r.workFlowName,
    workflowVersaoId: r.workFlowVersionId,
    workflowVersao: r.workFlowVersion,
    documentoDefinicaoId: r.documentDefinitionId,
    documentoDefinicaoNome: r.documentDefinitionName,
    envioId: r.documentSubmissionId,
    situacao: situacaoDaApi(r.situation),
    prazo: r.expiresAt,
  };
}

/** `deadlineAt` é só data: nunca mandar hora nem fuso. */
export function postergacaoParaApi(p: Postergacao): PostponeRequest {
  return { deadlineAt: paraDataSimples(p.prazo), reason: p.motivo.trim() };
}
