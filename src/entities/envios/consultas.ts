import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api';
import { enviosApi } from './api';
import type { OrdenacaoEnvios } from './model';

/**
 * Páginas de envios da empresa nesta obra. A key leva a ordenação: trocá-la
 * descarta a lista e recomeça sem cursor. O cursor da página anterior não vale para outra ordem.
 */
export function useEnviosDaEmpresa(obraId: string, empresaId: string, ordenacao: OrdenacaoEnvios) {
  return useInfiniteQuery({
    queryKey: queryKeys.envios.daEmpresa(obraId, empresaId, ordenacao),
    queryFn: ({ pageParam, signal }) => enviosApi.daEmpresa(obraId, empresaId, ordenacao, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (ultima) => ultima.proximoCursor ?? undefined,
    enabled: obraId.length > 0 && empresaId.length > 0,
  });
}

/** Documentos de um envio. A tela só monta o hook com a linha aberta, então o fetch espera o clique. */
export function useDocumentosDoEnvio(envioId: string) {
  return useQuery({
    queryKey: queryKeys.envios.documentos(envioId),
    queryFn: ({ signal }) => enviosApi.documentos(envioId, signal),
    enabled: envioId.length > 0,
  });
}

/**
 * Histórico de um documento, da mais nova para a mais antiga. A key é o documento:
 * trocar de linha descarta o cursor. O componente só monta com a linha aberta.
 */
export function useVersoesDoDocumento(documentoId: string) {
  return useInfiniteQuery({
    queryKey: queryKeys.envios.versoes(documentoId),
    queryFn: ({ pageParam, signal }) => enviosApi.versoes(documentoId, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (ultima) => ultima.proximoCursor ?? undefined,
    enabled: documentoId.length > 0,
  });
}

/** Formulário do documento, para abrir a página do envio a partir de uma pendência. */
export function useEnvioDoDocumento(documentoId: string) {
  return useQuery({
    queryKey: queryKeys.envios.envioDoDocumento(documentoId),
    queryFn: ({ signal }) => enviosApi.envioDoDocumento(documentoId, signal),
    enabled: documentoId.length > 0,
    staleTime: Infinity,
  });
}

/** Arquivo da versão. Só busca com o modal aberto; o blob sai do cache quando ele fecha. */
export function useArquivoDaVersao(versaoId: string | null) {
  return useQuery({
    queryKey: queryKeys.envios.arquivo(versaoId ?? ''),
    queryFn: ({ signal }) => enviosApi.arquivo(versaoId ?? '', signal),
    enabled: versaoId !== null && versaoId.length > 0,
    gcTime: 0,
  });
}
