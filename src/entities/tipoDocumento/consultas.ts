import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { buscarTodasAsPaginas, queryKeys, useFiltroObra, type OpcoesConsultaObra } from '@/shared/api';
import { tipoDocumentoApi } from './api';
import type { DadosCriacaoDefinicao, DadosDefinicao } from './mapper';
import type { DefinicaoDocumento } from './model';

/** Formatos aceitos (ativos). Mudam pouco: ficam 5 min sem buscar de novo. */
export function useFormatosApi() {
  return useQuery({ queryKey: queryKeys.formatos(), queryFn: ({ signal }) => tipoDocumentoApi.listarFormatos(signal), staleTime: 5 * 60_000 });
}

/** Status de score ativos e os limites 0, 1 e 0,01. Só o cadastro novo precisa. */
export function useStatusScore(ativo: boolean) {
  return useQuery({
    queryKey: queryKeys.statusScore(),
    queryFn: ({ signal }) => tipoDocumentoApi.listarStatusScore(signal),
    staleTime: 5 * 60_000,
    enabled: ativo,
  });
}

/** Todos os tipos de documento (página a página, até 200). A busca por nome da tela é no cliente. `semFiltroGlobal` ignora a barra. */
export function useDefinicoesApi(opcoes: OpcoesConsultaObra = {}) {
  const selecionada = useFiltroObra();
  const obraGlobal = opcoes.semFiltroGlobal ? null : selecionada;
  return useQuery({
    queryKey: queryKeys.tiposDocumento.lista(obraGlobal),
    queryFn: ({ signal }) =>
      buscarTodasAsPaginas((pagina, porPagina) => tipoDocumentoApi.listar({ pagina, porPagina }, signal, { ignorarFiltroObra: opcoes.semFiltroGlobal })),
  });
}

export function useDefinicaoDetalhe(id: string | null) {
  return useQuery({
    queryKey: queryKeys.tiposDocumento.detalhe(id ?? ''),
    queryFn: ({ signal }) => tipoDocumentoApi.detalhar(id ?? '', signal),
    enabled: id !== null,
  });
}

/** Arquivo de um exemplo gravado. Só busca com o modal aberto; o blob sai do cache quando ele fecha. */
export function useArquivoDoExemplo(definicaoId: string, exemploId: string | null) {
  return useQuery({
    queryKey: queryKeys.tiposDocumento.arquivoExemplo(definicaoId, exemploId ?? ''),
    queryFn: ({ signal }) => tipoDocumentoApi.arquivoExemplo(definicaoId, exemploId ?? '', signal),
    enabled: definicaoId.length > 0 && exemploId !== null && exemploId.length > 0,
    gcTime: 0,
  });
}

function useInvalidar() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.tiposDocumento.todos });
}

export function useCriarDefinicao() {
  const invalidar = useInvalidar();
  return useMutation({ mutationFn: (dados: DadosCriacaoDefinicao) => tipoDocumentoApi.criar(dados), onSuccess: () => invalidar() });
}

export function useTrocarExemplos() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: ({ id, manter, novos }: { id: string; manter: readonly string[]; novos: readonly File[] }) => tipoDocumentoApi.trocarExemplos(id, manter, novos),
    onSuccess: () => invalidar(),
  });
}

export function useEditarDefinicao() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: ({ atual, dados }: { atual: DefinicaoDocumento; dados: DadosDefinicao }) => tipoDocumentoApi.editar(atual, dados),
    onSuccess: (mudou) => (mudou ? invalidar() : undefined),
  });
}
