import clsx from "clsx";
import { useId } from "react";
function Input({
  label,
  hint,
  error,
  leftSlot,
  rightSlot,
  className,
  containerClassName,
  id,
  ...props
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy = [
    hint ? `${inputId}-hint` : null,
    error ? `${inputId}-error` : null
  ].filter(Boolean).join(" ") || void 0;
  return <div className={clsx("space-y-2", containerClassName)}>
      {label && <label htmlFor={inputId} className="block text-sm font-bold tracking-[-0.01em] text-ink">
          {label}
        </label>}
      <div className="relative">
        {leftSlot && <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-muted">
            {leftSlot}
          </span>}
        <input
    id={inputId}
    aria-invalid={Boolean(error) || void 0}
    aria-describedby={describedBy}
    className={clsx(
      "h-14 w-full rounded-input border-2 border-ink bg-surface px-4 text-base font-semibold text-ink shadow-hard-sm transition-[box-shadow,background-color] duration-150 placeholder:font-normal placeholder:text-muted/75 focus:bg-white focus:shadow-hard focus:outline-none",
      leftSlot && "pl-11",
      rightSlot && "pr-12",
      error && "border-danger bg-coral/10",
      className
    )}
    {...props}
  />
        {rightSlot && <span className="absolute inset-y-0 right-3 flex items-center">
            {rightSlot}
          </span>}
      </div>
      {hint && !error && <p id={`${inputId}-hint`} className="text-sm leading-snug text-muted">
          {hint}
        </p>}
      {error && <p id={`${inputId}-error`} role="alert" className="text-sm font-semibold leading-snug text-danger">
          {error}
        </p>}
    </div>;
}
export {
  Input
};
