import { useQuery } from '@tanstack/react-query';
import { queryKeys, useFiltroObra } from '@/shared/api';
import { pendenciasApi } from './api';
import { situacoesCanonicas, type SituacaoPendencia } from './model';

/** GET /pending-panel — não é paginado; o back calcula na hora (situação derivada, nunca gravada). A barra restringe à obra escolhida. */
export function usePainelPendencias() {
  const obraGlobal = useFiltroObra();
  return useQuery({ queryKey: queryKeys.pendencias.painel(obraGlobal), queryFn: ({ signal }) => pendenciasApi.painel(signal) });
}

/**
 * GET /pending-panel/constructions/{obraId}. A query key usa as situações na ordem dos cards,
 * para o mesmo conjunto reaproveitar o cache.
 */
export function usePendenciasDaObra(obraId: string, situacoes: readonly SituacaoPendencia[], enabled = true) {
  const canonicas = situacoesCanonicas(situacoes);
  return useQuery({
    queryKey: queryKeys.pendencias.daObra(obraId, canonicas),
    queryFn: ({ signal }) => pendenciasApi.daObra(obraId, canonicas, signal),
    enabled: enabled && obraId.length > 0,
  });
}

// Postergar e cancelar postergação: só a camada de API (pendenciasApi.postergar / cancelarPostergacao),
// sem hook nem tela. O detalhe da obra devolve o id do envio; a ação entra aqui quando a tela passar
// a oferecê-la, invalidando queryKeys.pendencias.todos.
