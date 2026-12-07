import { NavLink } from 'react-router';
import { useFiltroObra } from '@/shared/api';
import { cn, paths } from '@/shared/lib';
import { strings } from '@/shared/strings';
import { Icon } from '@/shared/ui';
import { NAV_ITEMS } from './navItems';

type SidebarNavProps = {
  /** Chamado ao escolher um destino (fecha o menu móvel). */
  onNavigate?: () => void;
};

export function SidebarNav({ onNavigate }: SidebarNavProps) {
  // Com uma obra no filtro global a listagem só teria ela: o menu já abre a obra.
  const obraId = useFiltroObra();
  const destino = (to: string) => (to === paths.obras && obraId ? paths.obra(obraId) : to);

  return (
    <nav aria-label={strings.layout.navLabel}>
      <ul className="flex flex-col gap-0.5">
        {NAV_ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink
              to={destino(item.to)}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'focus-ring interactive-color flex h-9 items-center gap-2 rounded-control px-2.5 text-support max-md:h-tap',
                  isActive
                    ? 'bg-primary-soft font-semibold text-primary-hover'
                    : 'font-medium text-ink-3 hover:bg-surface-2 hover:text-ink-2',
                )
              }
            >
              <Icon icon={item.icon} size={18} />
              <span className="flex-1">{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
