import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../layout/BrandLogo.jsx';
import { ThemeToggle } from '../layout/ThemeToggle.jsx';
import { Input } from '../ui/Input.jsx';

const BARCODE_BARS = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2];

export function AuthTopBar({ routeStamp = 'ADMIT // ACCESS' }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-5">
      <div className="flex flex-wrap items-center gap-3.5">
        <Link
          to="/"
          aria-label="Eventra landing page"
          className="inline-flex items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent rounded-md"
        >
          <BrandLogo />
        </Link>
        <span className="hidden sm:inline-block h-5 w-px bg-rule" aria-hidden="true" />
        <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-muted">
          {routeStamp}
        </p>
      </div>

      <ThemeToggle />
    </header>
  );
}

export function PasswordInput({
  label = 'Password',
  placeholder = 'Enter your password',
  autoComplete = 'current-password',
  ...props
}) {
  const [visible, setVisible] = useState(false);

  return (
    <Input
      label={label}
      type={visible ? 'text' : 'password'}
      placeholder={placeholder}
      autoComplete={autoComplete}
      suffix={
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-secondary hover:text-ink hover:bg-subtle transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      }
      {...props}
    />
  );
}

export function FormErrorBanner({ message }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.div
          role="alert"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="flex items-start gap-2.5 rounded-md border border-danger/45 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="leading-snug font-medium">{message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function TicketBarcode({ serial = 'EVT-2026-ADMIT' }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex h-7 items-stretch gap-1" aria-hidden="true">
        {BARCODE_BARS.map((widthScale, index) => (
          <span
            key={index}
            className="bg-ink/80"
            style={{ width: `${widthScale * 2}px` }}
          />
        ))}
      </div>
      <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted tabular-nums">
        {serial}
      </span>
    </div>
  );
}

