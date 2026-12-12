export function EmptyState({
  icon: Icon,
  code = 'LEDGER // 00',
  title,
  description,
  action,
  className = '',
}) {
  return (
    <div
      role="status"
      className={[
        'rounded-md border border-dashed border-field bg-surface px-6 py-12 text-center',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="mx-auto max-w-md flex flex-col items-center">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-muted">
          {Icon && <Icon className="h-4 w-4 text-accent" aria-hidden="true" />}
          <span>{code}</span>
        </div>

        {title && (
          <h3 className="mt-3 font-display text-xl font-bold tracking-tight text-ink">{title}</h3>
        )}

        {description && <p className="mt-2 text-sm text-secondary leading-relaxed">{description}</p>}

        {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
      </div>
    </div>
  );
}

