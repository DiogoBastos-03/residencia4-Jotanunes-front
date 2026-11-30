import type { DestinoDecisao, FalhaDecisao, ItemDecisao, OpcaoReprovacao, ResultadoDecisao } from './model';
import type { AnalyzeDocumentOutput, DocumentDecisionStatus, RejectionOption } from './schema';

const DESTINO_PARA_API = {
  aprovado: 'Approved',
  reprovado: 'Rejected',
  revisaoSolicitada: 'RevisionRequired',
} as const satisfies Record<DestinoDecisao, DocumentDecisionStatus>;

/** Corpo de um item. Comentário em branco não vai; a opção só vai na reprovação. */
export function itemParaApi(item: ItemDecisao): {
  documentSubmissionVersionId: string;
  status: DocumentDecisionStatus;
  reason?: string;
  rejectionOptionId?: number;
} {
  const comentario = item.comentario?.trim() ?? '';
  return {
    documentSubmissionVersionId: item.versaoId,
    status: DESTINO_PARA_API[item.destino],
    ...(comentario.length > 0 ? { reason: comentario } : {}),
    ...(item.destino === 'reprovado' && item.opcaoReprovacaoId !== undefined ? { rejectionOptionId: item.opcaoReprovacaoId } : {}),
  };
}

function falhaDaApi(item: AnalyzeDocumentOutput['failures'][number]): FalhaDecisao {
  return { versaoId: item.documentSubmissionVersionId, codigo: item.code, mensagem: item.message };
}

export function resultadoDaApi(resposta: AnalyzeDocumentOutput): ResultadoDecisao {
  return {
    aprovados: resposta.approvedCount,
    reprovados: resposta.rejectedCount,
    revisoes: resposta.revisionRequiredCount,
    falhas: resposta.failures.map(falhaDaApi),
  };
}

export function opcaoDaApi(item: RejectionOption): OpcaoReprovacao {
  return { id: item.rejectionOptionId, motivo: item.reason, ativa: item.active };
}
