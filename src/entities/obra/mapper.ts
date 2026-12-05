import type { Pagina } from '../fornecedor/model';
import type { ObraResumo } from './model';
import type { AddEnterpriseToConstructionRequest, ConstructionListItem, ConstructionListQuery, ConstructionPage } from './schema';

export function obraDaApi(dto: ConstructionListItem): ObraResumo {
  return { id: dto.constructionId, nome: dto.constructionName };
}

export function paginaObrasDaApi(dto: ConstructionPage): Pagina<ObraResumo> {
  return { itens: dto.items.map(obraDaApi), total: dto.totalCount, pagina: dto.page, porPagina: dto.pageSize };
}

export type FiltrosObras = { fornecedorId?: string; pagina?: number; porPagina?: number };

export function filtrosObrasParaApi(f: FiltrosObras): ConstructionListQuery {
  return { enterpriseId: f.fornecedorId, page: f.pagina, pageSize: f.porPagina };
}

/** Versão de workflow da obra que a empresa passa a seguir neste vínculo. */
export type WorkflowDoVinculo = { versaoId: string; prazoDias: number };

/** Sem `workflows`, ou com a lista vazia, a empresa só entra na obra. */
export type DadosVinculo = { fornecedorId: string; workflows?: readonly WorkflowDoVinculo[] };

export function vinculoParaApi(d: DadosVinculo): AddEnterpriseToConstructionRequest {
  const workflows = d.workflows ?? [];
  return {
    enterpriseId: d.fornecedorId,
    ...(workflows.length > 0
      ? { workflowVersions: workflows.map((w) => ({ workflowVersionId: w.versaoId, limitExpiresDays: w.prazoDias })) }
      : {}),
  };
}
