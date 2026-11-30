import { useCallback, useState } from 'react';
import { Outlet } from 'react-router';
import { strings } from '@/shared/strings';
import { MobileSidebar } from './MobileSidebar';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

/**
 * Sidebar + barra da obra + área de conteúdo, com padding 12 na app e gap 8 entre os cartões.
 * Acima de 1024px a sidebar é fixa e o conteúdo rola dentro do cartão;
 * até 1024px a sidebar vira off-canvas e a página rola normalmente.
 * A barra fica fora do cartão que rola, então o filtro de obra permanece visível.
 */
export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  return (
    <div className="flex min-h-dvh gap-2 bg-app p-3 nav:h-dvh">
      <a
        href="#conteudo"
        className="focus-ring sr-only z-50 rounded-control bg-surface px-4 py-2 text-support font-semibold focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        {strings.layout.skipToContent}
      </a>
      <Sidebar className="hidden nav:flex" />
      <MobileSidebar open={menuOpen} onClose={closeMenu} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <TopBar onOpenMenu={() => setMenuOpen(true)} menuOpen={menuOpen} />
        <main
          id="conteudo"
          tabIndex={-1}
          className="relative min-w-0 flex-1 rounded-card border border-border bg-surface p-5 outline-none nav:overflow-y-auto"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
