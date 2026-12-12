const TONE_CLASSES = {
  neutral: 'bg-subtle text-secondary border-rule',
  accent: 'bg-accent-soft text-accent border-accent/40',
  success: 'bg-success-soft text-success border-success/40',
  warning: 'bg-warning-soft text-warning border-warning/40',
  danger: 'bg-danger-soft text-danger border-danger/40',
  info: 'bg-info-soft text-info border-info/40',
};

const DOT_CLASSES = {
  neutral: 'bg-secondary',
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
};

const SIZE_CLASSES = {
  sm: 'px-1.5 py-0.5 text-[10px] leading-3.5',
  md: 'px-2 py-0.5 text-[11px] leading-4',
};

export function Badge({
  tone = 'neutral',
  size = 'md',
  mono = true,
  dot = false,
  icon: Icon,
  className = '',
  children,
}) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-sm border font-semibold uppercase tracking-wider whitespace-nowrap select-none',
        mono ? 'font-mono tabular-nums' : 'font-sans',
        SIZE_CLASSES[size] ?? SIZE_CLASSES.md,
        TONE_CLASSES[tone] ?? TONE_CLASSES.neutral,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {Icon ? (
        <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      ) : dot ? (
        <span
          className={['h-1.5 w-1.5 rounded-full shrink-0', DOT_CLASSES[tone] ?? DOT_CLASSES.neutral].join(
            ' '
          )}
          aria-hidden="true"
        />
      ) : null}
      {children}
    </span>
  );
}
