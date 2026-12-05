import { useStore, createStore } from '@/shared/lib';

/** Mesmo prefixo de `client.ts`. Fica aqui para o mapa de rotas não importar o cliente. */
const PREFIXO = '/api/v1/internal';
const CHAVE = 'jotanunes:filtroObra';
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function lerPersistido(): string | null {
  try {
    const valor = localStorage.getItem(CHAVE);
    return valor && GUID.test(valor) ? valor : null;
  } catch {
    return null;
  }
}

function gravar(obraId: string | null): void {
  try {
    if (obraId) localStorage.setItem(CHAVE, obraId);
    else localStorage.removeItem(CHAVE);
  } catch {
    // Sem storage o filtro vale só nesta aba.
  }
}

const filtro = createStore<string | null>(lerPersistido());

/** Obra do filtro global. `null` é “todas as obras”. */
export function obterFiltroObra(): string | null {
  return filtro.get();
}

/** Grava a obra (ou limpa, com `null` ou um id que não é GUID) e avisa quem está inscrito. */
export function definirFiltroObra(obraId: string | null): void {
  const valido = obraId && GUID.test(obraId) ? obraId : null;
  gravar(valido);
  filtro.set(() => valido);
}

export function useFiltroObra(): string | null {
  return useStore(filtro);
}

/** Passado às listagens que precisam do catálogo inteiro, independente da obra escolhida. */
export type OpcoesConsultaObra = { semFiltroGlobal?: boolean };

export type ParametroFiltroObra = 'constructionId' | 'constructionIds';

function caminhoDaRota(caminho: string): string {
  const semQuery = caminho.split('?')[0] ?? caminho;
  return semQuery.length > 1 && semQuery.endsWith('/') ? semQuery.slice(0, -1) : semQuery;
}

/** GET exatos. Sub-rotas (detalhe, vínculo, download) ficam de fora. */
const POR_CONSTRUCTION_ID = new Set([
  `${PREFIXO}/workflow/submissions`,
  `${PREFIXO}/workflow/document-definitions`,
  `${PREFIXO}/analysis/pending`,
  `${PREFIXO}/analysis/decisions`,
  `${PREFIXO}/constructions`,
  `${PREFIXO}/credentials`,
  `${PREFIXO}/workflow/workflows`,
  `${PREFIXO}/pending-panel`,
]);

const ARQUIVO_DA_EMPRESA = new RegExp(`^${PREFIXO}/enterprises/[^/]+/archive$`);

/**
 * Qual query a obra global entra, ou `null` quando a rota não é uma das dez.
 * `/enterprises` usa a lista repetida que o back já aceita; as outras, um id só.
 */
export function parametroFiltroObraParaRota(metodo: string, caminho: string): ParametroFiltroObra | null {
  if (metodo.toUpperCase() !== 'GET') return null;
  const rota = caminhoDaRota(caminho);
  if (rota === `${PREFIXO}/enterprises`) return 'constructionIds';
  if (POR_CONSTRUCTION_ID.has(rota)) return 'constructionId';
  if (ARQUIVO_DA_EMPRESA.test(rota)) return 'constructionId';
  return null;
}
