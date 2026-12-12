import { motion, useReducedMotion } from 'framer-motion';

const TICKET_EASE = [0.22, 1, 0.36, 1];

export function EmptyState({
  icon: Icon,
  code = 'LEDGER // 00',
  title,
  description,
  action,
  className = '',
}) {
  const prefersReducedMotion = useReducedMotion();
  const instant = Boolean(prefersReducedMotion);

  return (
    <motion.div
      role="status"
      initial={instant ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: instant ? 0 : 0.24, ease: TICKET_EASE }}
      className={[
        'relative rounded-md border border-dashed border-field bg-surface px-6 py-12 text-center',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="mx-auto max-w-md flex flex-col items-center">
        {Icon && (
          <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-md border border-rule bg-subtle/65 text-accent">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}

        <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted">
          {code}
        </span>

        {title && (
          <h3 className="mt-2.5 font-display text-xl font-bold tracking-tight text-ink">{title}</h3>
        )}

        {description && (
          <p className="mt-2 text-sm text-secondary leading-relaxed">{description}</p>
        )}

        {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
      </div>
    </motion.div>
  );
}
