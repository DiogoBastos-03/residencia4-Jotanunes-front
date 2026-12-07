import { z } from 'zod';
import { dataHoraUtc, guid, paginaSchema } from '@/shared/api';

/**
 * Módulo `workflow` do back, parte de documentos (lido do código: DocumentFormatController,
 * DocumentDefinitionController, DocumentDefinition, ExpirationPolicy).
 * GET   /api/v1/internal/workflow/document-formats
 * GET   /api/v1/internal/workflow/score-statuses
 * GET   /api/v1/internal/workflow/document-definitions?name=&page=&pageSize=
 * GET   /api/v1/internal/workflow/document-definitions/{id}
 * POST  /api/v1/internal/workflow/document-definitions   (multipart/form-data)
 * PATCH /api/v1/internal/workflow/document-definitions/{id}
 */

export const documentFormatSchema = z.object({
  documentFormatId: z.number().int(),
  name: z.string(),
  icon: z.string(),
  type: z.string(),
});
export const documentFormatListSchema = z.array(documentFormatSchema);
export type DocumentFormat = z.infer<typeof documentFormatSchema>;

export const scoreStatusSchema = z.object({
  scoreStatusId: z.number().int(),
  name: z.string(),
});
/** min, max e step vêm de ScoreRange (0, 1 e 0,01). statuses: só os ativos, em ordem de id. */
export const scoreRulesSchema = z.object({
  min: z.number(),
  max: z.number(),
  step: z.number(),
  statuses: z.array(scoreStatusSchema),
});
export type ScoreRules = z.infer<typeof scoreRulesSchema>;

const documentDefinitionBase = {
  documentDefinitionId: guid,
  name: z.string(),
  description: z.string(),
  maxSizeBytes: z.number().int(),
  canReuse: z.boolean(),
  /** null: o documento não vence. */
  expiresInDays: z.number().int().nullable(),
  acceptedFormatIds: z.array(z.number().int()),
};

export const documentDefinitionListItemSchema = z.object(documentDefinitionBase);
export type DocumentDefinitionListItem = z.infer<typeof documentDefinitionListItemSchema>;

export const documentDefinitionPageSchema = paginaSchema(documentDefinitionListItemSchema);
export type DocumentDefinitionPage = z.infer<typeof documentDefinitionPageSchema>;

export const documentDefinitionExampleSchema = z.object({
  documentDefinitionExampleId: guid,
  hash: z.string().nullish(),
  /** Link para abrir o arquivo. Pode faltar. */
  previewUrl: z.string().nullish(),
});

export const documentDefinitionDetailSchema = z.object({
  ...documentDefinitionBase,
  createdAt: dataHoraUtc,
  updatedAt: dataHoraUtc,
  examples: z.array(documentDefinitionExampleSchema).nullish().transform((v) => v ?? []),
});
export type DocumentDefinitionDetail = z.infer<typeof documentDefinitionDetailSchema>;

export const createDocumentDefinitionResponseSchema = z.object({ documentDefinitionId: guid });

/** PATCH: edição parcial; campo ausente não muda. neverExpires=true remove a validade (não junto com expiresInDays). */
export type UpdateDocumentDefinitionRequest = {
  name?: string;
  description?: string;
  maxSizeBytes?: number;
  canReuse?: boolean;
  expiresInDays?: number;
  neverExpires?: boolean;
  acceptedFormatIds?: number[];
};
