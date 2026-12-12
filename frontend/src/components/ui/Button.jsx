import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-accent text-accent-ink border border-transparent shadow-xs hover:bg-accent-hover active:translate-y-px',
  secondary:
    'bg-surface text-ink border border-field shadow-xs hover:bg-subtle hover:border-ink/50 active:translate-y-px',
  ghost: 'bg-transparent text-secondary border border-transparent hover:bg-subtle hover:text-ink',
  danger:
    'bg-danger text-danger-ink border border-transparent shadow-xs hover:opacity-90 active:translate-y-px',
  subtle:
    'bg-subtle text-ink border border-rule hover:border-field hover:bg-subtle/80 active:translate-y-px',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
};

export function Button({
  ref,
  type = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  className = '',
  children,
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-disabled={isDisabled || undefined}
      aria-busy={loading || undefined}
      className={[
        'inline-flex items-center justify-center rounded-md font-semibold tracking-tight whitespace-nowrap select-none',
        'transition-[background-color,border-color,color,transform,box-shadow,opacity] duration-150 ease-[var(--ease-stamp)]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        'cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none disabled:active:translate-y-0',
        VARIANT_CLASSES[variant] ?? VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] ?? SIZE_CLASSES.md,
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
