import clsx from 'clsx';
import { useId } from 'react';

export function Textarea({
  label,
  hint,
  error,
  className,
  containerClassName,
  id,
  rows = 3,
  ...props
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy = [
    hint ? `${inputId}-hint` : null,
    error ? `${inputId}-error` : null,
  ].filter(Boolean).join(' ') || undefined;

  return (
    <div className={clsx('space-y-2', containerClassName)}>
      {label && (
        <label htmlFor={inputId} className="block text-sm font-bold tracking-[-0.01em] text-ink">
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        rows={rows}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={clsx(
          'w-full resize-y rounded-input border-2 border-ink bg-surface px-4 py-3 text-base font-semibold leading-snug text-ink shadow-hard-sm transition-[box-shadow,background-color] duration-150 placeholder:font-normal placeholder:text-muted/75 focus:bg-white focus:shadow-hard focus:outline-none',
          error && 'border-danger bg-coral/10',
          className,
        )}
        {...props}
      />
      {hint && !error && (
        <p id={`${inputId}-hint`} className="text-sm leading-snug text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${inputId}-error`} role="alert" className="text-sm font-semibold leading-snug text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
