import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

const SIZE_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
};

const TICKET_EASE = [0.22, 1, 0.36, 1];
const CLOSE_BUTTON_VARIANTS = {
  rest: { scale: 1 },
  hover: { scale: 1.06 },
  tap: { scale: 0.92 },
};
const CLOSE_ICON_VARIANTS = {
  rest: { rotate: 0 },
  hover: { rotate: 90 },
  tap: { rotate: 90 },
};
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export function Modal({
  isOpen,
  onClose,
  title,
  eyebrow,
  description,
  size = 'md',
  closeOnBackdrop = true,
  children,
  footer,
}) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);
  const prefersReducedMotion = useReducedMotion();
  const instant = Boolean(prefersReducedMotion);

  useEffect(() => {
    if (!isOpen) return undefined;

    previousFocusRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR)
        ).filter((node) => node.offsetParent !== null);

        if (focusable.length === 0) {
          event.preventDefault();
          dialogRef.current.focus();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const frameId = window.requestAnimationFrame(() => {
      dialogRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocusRef.current instanceof HTMLElement) {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen, onClose]);

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--scrim)]"
          initial={instant ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: instant ? 0 : 0.18, ease: TICKET_EASE }}
          onClick={closeOnBackdrop ? () => onClose?.() : undefined}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            aria-describedby={description ? descriptionId : undefined}
            tabIndex={-1}
            initial={instant ? false : { opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={instant ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: instant ? 0 : 0.24, ease: TICKET_EASE }}
            onClick={(event) => event.stopPropagation()}
            className={[
              'ticket-surface w-full max-h-[90vh] flex flex-col rounded-md overflow-hidden focus:outline-none',
              SIZE_CLASSES[size] ?? SIZE_CLASSES.md,
            ].join(' ')}
          >
            <div className="shrink-0 flex items-start justify-between gap-4 px-6 pt-5 pb-4">
              <div className="min-w-0">
                {eyebrow && (
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-accent">
                    {eyebrow}
                  </p>
                )}
                {title && (
                  <h2
                    id={titleId}
                    className="mt-1 font-display text-xl font-bold tracking-tight text-ink"
                  >
                    {title}
                  </h2>
                )}
                {description && (
                  <p id={descriptionId} className="mt-1 text-sm text-secondary leading-relaxed">
                    {description}
                  </p>
                )}
              </div>

              <motion.button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                initial="rest"
                animate="rest"
                whileHover={instant ? undefined : 'hover'}
                whileTap={instant ? undefined : 'tap'}
                variants={instant ? undefined : CLOSE_BUTTON_VARIANTS}
                transition={{ duration: instant ? 0 : 0.2, ease: TICKET_EASE }}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-rule bg-subtle text-secondary hover:border-field hover:text-ink transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <motion.span
                  variants={instant ? undefined : CLOSE_ICON_VARIANTS}
                  transition={{ duration: instant ? 0 : 0.22, ease: TICKET_EASE }}
                  className="inline-flex items-center justify-center"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </motion.span>
              </motion.button>
            </div>

            <div className="ticket-divider flex-1 min-h-0 flex flex-col">
              <div className="px-6 py-5 max-h-[70vh] flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
                {children}
              </div>
            </div>

            {footer && (
              <div className="shrink-0 border-t border-rule bg-subtle/60 px-6 py-4 flex items-center justify-end gap-3">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') {
    return modalContent;
  }

  return createPortal(modalContent, document.body);
}
