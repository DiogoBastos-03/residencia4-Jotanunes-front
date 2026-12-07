import { z } from 'zod';
import { guid } from '@/shared/api';

/**
 * POST /analysis/decisions — lote de 1 a 50 versões vigentes ainda pendentes.
 * GET  /analysis/rejection-options?active=true — motivos de reprovação.
 * Com um item, erro de regra volta como HTTP. Com vários, cada falha entra em `failures`.
 */

export const documentDecisionStatusSchema = z.enum(['Approved', 'Rejected', 'RevisionRequired']);
export type DocumentDecisionStatus = z.infer<typeof documentDecisionStatusSchema>;

export const analyzeDocumentFailureSchema = z.object({
  documentSubmissionVersionId: guid,
  code: z.string().nullish().transform((v) => v ?? ''),
  message: z.string().nullish().transform((v) => v ?? ''),
});

export const analyzeDocumentOutputSchema = z.object({
  approvedCount: z.number().int().nonnegative(),
  rejectedCount: z.number().int().nonnegative(),
  /** A API local ainda não tem a revisão: o campo não vem e conta 0. */
  revisionRequiredCount: z.number().int().nonnegative().optional().default(0),
  /** O Swagger declara anulável. */
  failures: z.array(analyzeDocumentFailureSchema).nullish().transform((v) => v ?? []),
});
export type AnalyzeDocumentOutput = z.infer<typeof analyzeDocumentOutputSchema>;

export const rejectionOptionSchema = z.object({
  rejectionOptionId: z.number().int().positive(),
  reason: z.string(),
  active: z.boolean(),
});
export type RejectionOption = z.infer<typeof rejectionOptionSchema>;

export const rejectionOptionListSchema = z.array(rejectionOptionSchema);
