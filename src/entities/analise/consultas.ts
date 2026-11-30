import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, queryKeys } from '@/shared/api';
import { analiseApi } from './api';
import type { ItemDecisao } from './model';

/** Motivos ativos. A tela só busca com o modal de reprovação aberto. */
export function useOpcoesReprovacao(ativo: boolean) {
  return useQuery({
    queryKey: queryKeys.analise.opcoesReprovacao,
    queryFn: ({ signal }) => analiseApi.opcoesAtivas(signal),
    enabled: ativo,
  });
}

/**
 * 409 e 422 de status ou vigência: a linha que a tela mostrou já não vale.
 * 404 fica só no modal — a lista não é recarregada por causa dele.
 */
const DECISAO_DESATUALIZADA = new Set([
  'DECISION_CONCURRENT_UPDATE',
  'INVALID_STATUS_FOR_APPROVAL',
  'INVALID_STATUS_FOR_REJECTION',
  'INVALID_STATUS_FOR_REVISION_REQUEST',
  'DOCUMENT_VERSION_NOT_CURRENT',
]);

function decisaoDesatualizada(erro: unknown): boolean {
  return erro instanceof ApiError && erro.code !== undefined && DECISAO_DESATUALIZADA.has(erro.code);
}

/**
 * Grava a decisão das versões marcadas. Recarrega os documentos deste envio e o painel
 * de pendências. O status do formulário não muda nesta rota, então a lista de envios fica.
 */
export function useDecidirDocumentos(envioId: string) {
  const queryClient = useQueryClient();
  const recarregarDocumentos = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.envios.documentos(envioId) });
  };
  return useMutation({
    mutationFn: (itens: readonly ItemDecisao[]) => analiseApi.decidir(itens),
    onSuccess: () => {
      recarregarDocumentos();
      void queryClient.invalidateQueries({ queryKey: queryKeys.pendencias.todos });
    },
    onError: (erro) => {
      if (decisaoDesatualizada(erro)) recarregarDocumentos();
    },
  });
}
