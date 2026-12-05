import { useQuery } from '@tanstack/react-query';
import { buscarTodasAsPaginas, queryKeys, useFiltroObra, type OpcoesConsultaObra } from '@/shared/api';
import { fornecedorApi } from './api';
import type { FornecedorCadastro } from './model';

/** A listagem completa (todas as páginas). Busca e filtros são aplicados no front. */
const TODAS = { todas: true } as const;

/** Todos os fornecedores (GET /enterprises, página a página, até 200). `semFiltroGlobal` ignora a barra. */
export function useFornecedoresApi(opcoes: OpcoesConsultaObra = {}) {
  const selecionada = useFiltroObra();
  const obraGlobal = opcoes.semFiltroGlobal ? null : selecionada;
  return useQuery({
    queryKey: queryKeys.fornecedores.lista({ ...TODAS, obraGlobal }),
    queryFn: ({ signal }) =>
      buscarTodasAsPaginas((pagina, porPagina) => fornecedorApi.listar({ pagina, porPagina }, signal, { ignorarFiltroObra: opcoes.semFiltroGlobal })),
  });
}

/** Detalhe (GET /enterprises/{id}): telefone, e-mail e datas, que a listagem não traz. */
export function useFornecedorDetalhe(id: string) {
  return useQuery<FornecedorCadastro>({
    queryKey: queryKeys.fornecedores.detalhe(id),
    queryFn: ({ signal }) => fornecedorApi.detalhar(id, signal),
  });
}

/** Fornecedores de uma obra (GET /enterprises?constructionIds=<obra>). */
export function useFornecedoresDaObra(obraId: string) {
  return useQuery({
    queryKey: queryKeys.fornecedores.lista({ obraIds: [obraId] }),
    queryFn: ({ signal }) => buscarTodasAsPaginas((pagina, porPagina) => fornecedorApi.listar({ obraIds: [obraId], pagina, porPagina }, signal)),
  });
}
