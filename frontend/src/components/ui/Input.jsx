import { AlertCircle } from 'lucide-react';
import { useId } from 'react';

export function Input({
  ref,
  id,
  label,
  labelAction,
  hint,
  error,
  prefix,
  suffix,
  mono = false,
  required = false,
  className = '',
  inputClassName = '',
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const messageId = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className={['min-w-0 flex flex-col gap-1.5', className].filter(Boolean).join(' ')}>
      {(label || labelAction) && (
        <div className="flex items-center justify-between gap-2">
          {label ? (
            <label
              htmlFor={inputId}
              className="font-mono text-[11px] font-semibold uppercase tracking-wider text-secondary"
            >
              {label}
              {required && (
                <span className="ml-1 text-accent" aria-hidden="true">
                  *
                </span>
              )}
            </label>
          ) : (
            <span />
          )}
          {labelAction}
        </div>
      )}

      <div
        className={[
          'min-w-0 min-h-10 flex items-center rounded-md border bg-surface transition-[border-color,box-shadow] duration-150',
          error
            ? 'border-danger focus-within:border-danger focus-within:ring-1 focus-within:ring-danger focus-within:shadow-xs'
            : 'border-field hover:border-ink/45 focus-within:border-accent focus-within:ring-1 focus-within:ring-accent focus-within:shadow-xs',
          props.disabled ? 'bg-subtle opacity-70 hover:border-field cursor-not-allowed' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {prefix && (
          <span className="pl-3 text-muted select-none flex items-center shrink-0">{prefix}</span>
        )}

        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={messageId}
          className={[
            'min-w-0 w-full bg-transparent px-3 py-2 text-sm text-ink placeholder:text-muted',
            'focus:outline-none disabled:cursor-not-allowed',
            mono ? 'font-mono tabular-nums' : 'font-sans',
            prefix ? 'pl-2' : '',
            suffix ? 'pr-2' : '',
            inputClassName,
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        />

        {suffix && <span className="pr-3 text-muted flex items-center shrink-0">{suffix}</span>}
      </div>

      {error ? (
        <p id={messageId} role="alert" className="inline-flex items-start gap-1.5 text-xs font-medium text-danger">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={messageId} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
