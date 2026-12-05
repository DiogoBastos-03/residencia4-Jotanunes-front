import { useCallback, useId, useRef, type ReactNode } from 'react';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { cn, EXIT_MS, useBodyScrollLock, useEscapeKey, useExitTransition, useFocusTrap } from '@/shared/lib';
import { strings } from '@/shared/strings';
import { IconButton } from './IconButton';
import { Portal } from './Portal';

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  /** Botões alinhados à direita. */
  footer: ReactNode;
  children?: ReactNode;
  /** md: 440px. lg: 760px, para pré-visualizar arquivo. */
  size?: 'md' | 'lg';
};

const LARGURA = { md: 'max-w-modal', lg: 'max-w-modal-lg' } as const;

/** Diálogo centralizado (440px, ou 760px com `size="lg"`). Cabeçalho e rodapé ficam visíveis; só o miolo rola. */
export function Modal({ open, onClose, title, description, footer, children, size = 'md' }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const close = useCallback(() => onClose(), [onClose]);

  const { mounted, exiting } = useExitTransition(open, EXIT_MS.modal);
  useEscapeKey(mounted, close);
  useFocusTrap(panelRef, open && mounted);
  useBodyScrollLock(mounted);

  if (!mounted) return null;

  return (
    <Portal>
      <div
        className={cn(
          'fixed inset-0 z-30 flex items-center justify-center bg-veil p-4',
          exiting ? 'animate-veil-out' : 'animate-veil-in',
        )}
      >
        <button
          type="button"
          tabIndex={-1}
          aria-label={strings.ui.modal.close}
          className="absolute inset-0 size-full cursor-default"
          onClick={close}
        />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={description ? descriptionId : undefined}
          className={cn(
            'relative flex max-h-full min-h-0 w-full flex-col overflow-hidden rounded-card border border-border bg-surface shadow-modal',
            LARGURA[size],
            exiting ? 'animate-modal-out' : 'animate-modal-in',
          )}
        >
          <div className="flex shrink-0 items-start justify-between gap-3 px-5 pt-5">
            <h2 id={titleId} className="min-w-0 text-block font-semibold">
              {title}
            </h2>
            <IconButton icon={XMarkIcon} label={strings.ui.modal.close} variant="ghost" size="sm" onClick={close} className="-mt-1 -mr-1" />
          </div>
          {(description || children) && (
            <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-5">
              {description && (
                <p id={descriptionId} className={cn('text-body text-ink-3', children && 'mb-3')}>
                  {description}
                </p>
              )}
              {children}
            </div>
          )}
          <div className="flex shrink-0 flex-wrap justify-end gap-2 px-5 pt-4 pb-5">{footer}</div>
        </div>
      </div>
    </Portal>
  );
}
