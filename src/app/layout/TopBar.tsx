import { useEffect } from 'react';
import { Bars3Icon, BuildingOffice2Icon, XMarkIcon } from '@heroicons/react/24/outline';
import { useObrasApi } from '@/entities/obra';
import { definirFiltroObra, useFiltroObra } from '@/shared/api';
import { strings } from '@/shared/strings';
import { Icon, IconButton, Select } from '@/shared/ui';
import { BrandMark } from './BrandMark';

const t = strings.layout.filtroObra;

/**
 * Barra fixa acima do conteúdo: no celular, o menu; em qualquer largura, a obra
 * que filtra as listagens. A lista de obras ignora o próprio filtro.
 */
export function TopBar({ onOpenMenu, menuOpen }: { onOpenMenu: () => void; menuOpen: boolean }) {
  const obraId = useFiltroObra();
  const obras = useObrasApi({ semFiltroGlobal: true });
  const itens = obras.data?.itens ?? [];

  useEffect(() => {
    if (!obraId || !obras.data) return;
    if (!obras.data.itens.some((obra) => obra.id === obraId)) definirFiltroObra(null);
  }, [obraId, obras.data]);

  const opcoes = [...itens]
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    .map((obra) => ({ value: obra.id, label: obra.nome }));
  if (obraId && !opcoes.some((opcao) => opcao.value === obraId)) opcoes.unshift({ value: obraId, label: t.selecionada });

  return (
    <header className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface px-3 py-2">
      <div className="flex min-w-0 items-center gap-3 nav:hidden">
        <IconButton
          icon={Bars3Icon}
          label={strings.layout.openMenu}
          aria-expanded={menuOpen}
          aria-haspopup="dialog"
          onClick={onOpenMenu}
        />
        <BrandMark compact />
      </div>
      <div className="ml-auto flex w-full min-w-0 items-center gap-2 nav:w-80">
        <Icon icon={BuildingOffice2Icon} size={16} className="flex-none text-ink-3" />
        <Select
          size="sm"
          aria-label={t.label}
          wrapperClassName="min-w-0 flex-1"
          value={obraId ?? ''}
          disabled={obras.isPending && !obras.data}
          onChange={(e) => definirFiltroObra(e.target.value || null)}
          options={[{ value: '', label: t.todas }, ...opcoes]}
        />
        {obraId && <IconButton icon={XMarkIcon} label={t.limpar} size="sm" variant="ghost" onClick={() => definirFiltroObra(null)} />}
      </div>
    </header>
  );
}
