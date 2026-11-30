import { z } from 'zod';
import { dataSimples, guid } from '@/shared/api';

/**
 * Módulo `expiration` do back (PendingPanelController, ConstructionPendingPanelController,
 * PostponeRequirementUseCase, CancelPostponementUseCase).
 */

// GET /pending-panel — não é paginado. Uma linha por obra com exigência vigente.
export const pendingPanelRowSchema = z.object({
  constructionId: guid,
  constructionName: z.string(),
  pendingCount: z.number().int().nonnegative(),
  upcomingCount: z.number().int().nonnegative(),
  expiredCount: z.number().int().nonnegative(),
  postponedCount: z.number().int().nonnegative(),
});
export type PendingPanelRow = z.infer<typeof pendingPanelRowSchema>;

export const pendingPanelResponseSchema = z.array(pendingPanelRowSchema);

/** Situação da exigência no detalhe da obra. Revisão entra como Pending; atendida não vem na lista. */
export const constructionPendingSituationSchema = z.enum(['Pending', 'Upcoming', 'Expired', 'Postponed']);
export type ConstructionPendingSituation = z.infer<typeof constructionPendingSituationSchema>;

// GET /pending-panel/constructions/{constructionId} — uma linha por exigência vigente.
export const constructionPendingItemSchema = z.object({
  enterpriseId: guid,
  enterpriseName: z.string(),
  workFlowId: z.number().int(),
  workFlowName: z.string(),
  workFlowVersionId: guid,
  workFlowVersion: z.number(),
  documentDefinitionId: guid,
  documentDefinitionName: z.string(),
  documentSubmissionId: guid.nullable(),
  situation: constructionPendingSituationSchema,
  expiresAt: dataSimples,
});
export type ConstructionPendingItem = z.infer<typeof constructionPendingItemSchema>;

export const constructionPendingResponseSchema = z.array(constructionPendingItemSchema);

// POST /pending-panel/requirements/{id}/postpone — deadlineAt é SÓ DATA (YYYY-MM-DD).
export const postponeRequestSchema = z.object({
  deadlineAt: dataSimples,
  /** [Required, StringLength(500)] no back: obrigatório, vai para o fornecedor. */
  reason: z.string().min(1).max(500),
});
export type PostponeRequest = z.infer<typeof postponeRequestSchema>;
