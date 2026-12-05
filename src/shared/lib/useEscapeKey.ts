import { useEffect, useRef } from 'react';

type Saida = { atual: () => void };

const pilha: Saida[] = [];

function aoPressionar(event: KeyboardEvent) {
  if (event.key !== 'Escape') return;
  const topo = pilha[pilha.length - 1];
  if (!topo) return;
  event.preventDefault();
  event.stopPropagation();
  topo.atual();
}

/**
 * Esc fecha só o overlay do topo. Com o drawer e o modal de pré-visualização
 * abertos, o modal sai e o drawer continua.
 */
export function useEscapeKey(active: boolean, onEscape: () => void): void {
  const saida = useRef<Saida>({ atual: onEscape });
  saida.current.atual = onEscape;

  useEffect(() => {
    if (!active) return;
    const item = saida.current;
    if (pilha.length === 0) document.addEventListener('keydown', aoPressionar);
    pilha.push(item);
    return () => {
      const indice = pilha.lastIndexOf(item);
      if (indice !== -1) pilha.splice(indice, 1);
      if (pilha.length === 0) document.removeEventListener('keydown', aoPressionar);
    };
  }, [active]);
}
