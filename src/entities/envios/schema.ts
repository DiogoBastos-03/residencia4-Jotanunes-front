import { z } from 'zod';
import { dataHoraUtc, guid } from '@/shared/api';

/**
 * GET /workflow/constructions/{constructionId}/enterprises/{enterpriseId}/submissions.
 * Página por cursor: sem total e sem número de página. `nextCursor` é null na última.
 */

export const workflowSubmissionStatusSchema = z.enum(['Pending', 'Approved', 'Rejected', 'Cancelled', 'RevisionRequired']);
export type WorkflowSubmissionStatus = z.infer<typeof workflowSubmissionStatusSchema>;

export const enterpriseWorkflowSubmissionSchema = z.object({
  workflowSubmissionId: guid,
  workflowName: z.string(),
  /** Número da versão (1, 1.5), não o id. */
  workflowVersion: z.number(),
  status: workflowSubmissionStatusSchema,
  createdAt: dataHoraUtc,
  lastSubmittedAt: dataHoraUtc,
});
export type EnterpriseWorkflowSubmission = z.infer<typeof enterpriseWorkflowSubmissionSchema>;

export const enterpriseWorkflowSubmissionPageSchema = z.object({
  items: z.array(enterpriseWorkflowSubmissionSchema),
  /** Ausente na primeira página; string vazia é cursor inválido. */
  nextCursor: z.string().min(1).nullable(),
});
export type EnterpriseWorkflowSubmissionPage = z.infer<typeof enterpriseWorkflowSubmissionPageSchema>;

/**
 * GET /workflow/submissions/{workflowSubmissionId}/documents.
 * Lista (não página): cada item traz a versão vigente e, se houver, a análise da IA.
 * `observation` sai como texto no back; o exemplo real também chega como array de colunas.
 */

export const observacaoColunaSchema = z.object({
  nmColumn: z.string(),
  observation: z.string(),
});
export type ObservacaoColuna = z.infer<typeof observacaoColunaSchema>;

export const observationSchema = z.union([z.string(), z.array(observacaoColunaSchema)]);

export const documentScoreStatusSchema = z.object({
  scoreStatusId: z.number().int(),
  name: z.string(),
  minScore: z.number(),
  maxScore: z.number(),
});

export const documentIaSchema = z.object({
  tokensUsed: z.number().int(),
  observation: observationSchema,
  score: z.number(),
  scoreStatus: documentScoreStatusSchema.nullable(),
});

export const documentVersionSchema = z.object({
  documentSubmissionVersionId: guid,
  status: workflowSubmissionStatusSchema,
  isCurrent: z.boolean(),
  createdAt: dataHoraUtc,
  ia: documentIaSchema.nullable(),
});

export const documentSubmissionDetailSchema = z.object({
  documentSubmissionId: guid,
  documentDefinitionId: guid,
  workflowVersionDocumentId: guid,
  workflowSubmissionId: guid,
  expiresAt: dataHoraUtc.nullable(),
  createdAt: dataHoraUtc,
  lastSendAt: dataHoraUtc,
  deadlineAt: dataHoraUtc.nullable(),
  reason: z.string().nullable(),
  requestedBy: z.string().nullable(),
  version: documentVersionSchema.nullable(),
});
export type DocumentSubmissionDetail = z.infer<typeof documentSubmissionDetailSchema>;

export const documentSubmissionListSchema = z.array(documentSubmissionDetailSchema);

/**
 * GET /workflow/document-submissions/{id}/versions.
 * Página para trás no tempo. `version` sempre vem; `ia` é null sem análise.
 * `nextCursor` é null na última. String vazia não é cursor.
 */
export const documentSubmissionVersionItemSchema = documentSubmissionDetailSchema.omit({ version: true }).extend({
  version: documentVersionSchema,
});
export type DocumentSubmissionVersionItem = z.infer<typeof documentSubmissionVersionItemSchema>;

export const documentSubmissionVersionPageSchema = z.object({
  items: z.array(documentSubmissionVersionItemSchema),
  nextCursor: z.string().min(1).nullable(),
});
export type DocumentSubmissionVersionPage = z.infer<typeof documentSubmissionVersionPageSchema>;
