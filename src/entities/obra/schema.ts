import { z } from 'zod';
import { guid, paginaSchema } from '@/shared/api';

/** Módulo `construction` do contrato (seção 5). */

export const constructionListQuerySchema = z.object({
  enterpriseId: guid.optional(),
  page: z.number().int().optional(),
  pageSize: z.number().int().optional(),
});
export type ConstructionListQuery = z.infer<typeof constructionListQuerySchema>;

export const constructionListItemSchema = z.object({ constructionId: guid, constructionName: z.string() });
export type ConstructionListItem = z.infer<typeof constructionListItemSchema>;

export const constructionPageSchema = paginaSchema(constructionListItemSchema);
export type ConstructionPage = z.infer<typeof constructionPageSchema>;

// ——— Vínculo empresa ↔ obra (ConstructionEnterpriseController) ———
// POST   /api/v1/internal/construction/constructions/{constructionId}/enterprises → 201 sem corpo
// DELETE /api/v1/internal/construction/constructions/{constructionId}/enterprises/{enterpriseId}

/** Uma versão de workflow da obra que a empresa passa a seguir, com o prazo dela. */
export const enterpriseWorkflowVersionRequestSchema = z.object({
  workflowVersionId: guid,
  limitExpiresDays: z.number().int().min(1).max(9999),
});

export const addEnterpriseToConstructionRequestSchema = z.object({
  enterpriseId: guid,
  /** Opcional. Sem a lista, ou com ela vazia, a empresa só entra na obra. */
  workflowVersions: z.array(enterpriseWorkflowVersionRequestSchema).optional(),
});
export type AddEnterpriseToConstructionRequest = z.infer<typeof addEnterpriseToConstructionRequestSchema>;
