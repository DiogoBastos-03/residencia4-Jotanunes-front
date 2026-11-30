import type { ReactNode } from 'react';
import { cn } from '@/shared/lib';
import type { Tone } from './Badge';

const DOT: Record<Tone, string> = {
  ok: 'bg-ok',
  review: 'bg-review',
  pending: 'bg-pending',
  warn: 'bg-warn',
  danger: 'bg-danger',
  expired: 'bg-expired',
  primary: 'bg-primary',
};

type MetricProps = {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  /** Quadradinho de cor antes do rótulo. */
  tone?: Tone;
  /** Card selecionado, quando ele também é um filtro. */
  active?: boolean;
  /** Torna o card um botão. Sem isto, o card continua só informativo. */
  onClick?: () => void;
};

function Corpo({ label, value, hint, tone, texto }: MetricProps & { texto: boolean }) {
  const Rotulo = texto ? 'span' : 'dt';
  const Valor = texto ? 'span' : 'dd';
  return (
    <>
      <Rotulo className="flex items-center gap-2">
        {tone && <span aria-hidden="true" className={cn('size-2 flex-none', DOT[tone])} />}
        <span className="text-label font-medium text-ink-2">{label}</span>
      </Rotulo>
      <Valor className="tabular mt-auto text-display font-semibold max-sm:mt-0 max-sm:ml-auto max-sm:text-page">{value}</Valor>
      {hint && <Valor className="text-label text-ink-3 max-sm:-mt-1 max-sm:basis-full">{hint}</Valor>}
    </>
  );
}

export function Metric({ label, value, hint, tone, active = false, onClick }: MetricProps) {
  const classe = cn(
    'relative flex h-metric min-w-0 flex-col bg-surface p-4 max-sm:h-auto max-sm:flex-row max-sm:flex-wrap max-sm:items-center max-sm:gap-x-3 max-sm:py-3',
    onClick && 'focus-ring interactive-color w-full cursor-pointer border-0 text-left hover:bg-surface-2',
    active && 'bg-surface-2',
  );

  if (onClick) {
    return (
      <button type="button" className={classe} onClick={onClick} aria-pressed={active}>
        <Corpo label={label} value={value} hint={hint} tone={tone} texto />
        {active && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-action" />}
      </button>
    );
  }

  return (
    <div className={classe}>
      <Corpo label={label} value={value} hint={hint} tone={tone} texto={false} />
    </div>
  );
}
