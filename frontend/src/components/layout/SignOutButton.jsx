import { motion, useReducedMotion } from 'framer-motion';
import { Loader2, LogOut } from 'lucide-react';

const TICKET_EASE = [0.22, 1, 0.36, 1];

const BUTTON_VARIANTS = {
  rest: { scale: 1 },
  hover: { scale: 1.02 },
  tap: { scale: 0.96 },
};

const ICON_VARIANTS = {
  rest: { x: 0 },
  hover: { x: 2.5 },
  tap: { x: 4 },
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
};

export function SignOutButton({
  size = 'sm',
  loading = false,
  disabled = false,
  fullWidth = false,
  label = 'Sign out',
  labelClassName = '',
  iconClassName = 'h-4 w-4',
  className = '',
  onClick,
  ...props
}) {
  const prefersReducedMotion = useReducedMotion();
  const instant = Boolean(prefersReducedMotion);
  const isDisabled = disabled || loading;
  const shouldAnimate = !isDisabled && !instant;

  return (
    <motion.button
      type="button"
      disabled={isDisabled}
      aria-disabled={isDisabled || undefined}
      aria-busy={loading || undefined}
      aria-label={labelClassName ? label : undefined}
      onClick={onClick}
      initial="rest"
      animate="rest"
      whileHover={shouldAnimate ? 'hover' : undefined}
      whileTap={shouldAnimate ? 'tap' : undefined}
      variants={shouldAnimate ? BUTTON_VARIANTS : undefined}
      transition={{ duration: instant ? 0 : 0.18, ease: TICKET_EASE }}
      className={[
        'inline-flex items-center justify-center rounded-md font-semibold tracking-tight whitespace-nowrap select-none',
        'bg-transparent text-secondary border border-transparent hover:bg-subtle hover:text-ink',
        'transition-colors duration-150',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        'cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
        SIZE_CLASSES[size] ?? SIZE_CLASSES.sm,
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {loading ? (
        <Loader2 className={`${iconClassName} shrink-0 animate-spin`} aria-hidden="true" />
      ) : (
        <motion.span
          variants={shouldAnimate ? ICON_VARIANTS : undefined}
          transition={{ duration: instant ? 0 : 0.18, ease: TICKET_EASE }}
          className="inline-flex items-center justify-center shrink-0"
        >
          <LogOut className={iconClassName} aria-hidden="true" />
        </motion.span>
      )}
      <span className={labelClassName}>{label}</span>
    </motion.button>
  );
}

