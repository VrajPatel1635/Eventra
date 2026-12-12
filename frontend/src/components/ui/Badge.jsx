const TONE_CLASSES = {
  neutral: 'bg-subtle text-secondary border-rule',
  accent: 'bg-accent-soft text-accent border-accent/35',
  success: 'bg-success-soft text-success border-success/35',
  warning: 'bg-warning-soft text-warning border-warning/35',
  danger: 'bg-danger-soft text-danger border-danger/35',
  info: 'bg-info-soft text-info border-info/35',
};

const DOT_CLASSES = {
  neutral: 'bg-secondary',
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
};

export function Badge({
  tone = 'neutral',
  mono = true,
  dot = false,
  className = '',
  children,
}) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider leading-4',
        mono ? 'font-mono tabular-nums' : 'font-sans',
        TONE_CLASSES[tone] ?? TONE_CLASSES.neutral,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {dot && (
        <span
          className={['h-1.5 w-1.5 rounded-full shrink-0', DOT_CLASSES[tone] ?? DOT_CLASSES.neutral].join(
            ' '
          )}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

