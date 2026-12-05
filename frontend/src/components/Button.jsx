import clsx from "clsx";
import { Spinner } from "./Spinner";
const VARIANTS = {
  primary: "bg-lime text-ink shadow-hard hover:bg-lime-deep",
  secondary: "bg-surface text-ink shadow-hard hover:bg-paper-deep",
  violet: "bg-violet text-ink shadow-hard hover:brightness-[1.04]",
  coral: "bg-coral text-ink shadow-hard hover:brightness-[1.04]",
  amber: "bg-amber text-ink shadow-hard hover:brightness-[1.04]",
  ghost: "border-transparent bg-transparent text-ink shadow-none hover:bg-ink/5",
  dark: "bg-ink text-paper shadow-hard hover:bg-ink-soft"
};
const SIZES = {
  sm: "min-h-11 rounded-[12px] px-4 text-sm",
  md: "min-h-14 rounded-button px-6 text-base",
  lg: "min-h-16 rounded-button px-8 text-lg"
};
function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  iconRight,
  fullWidth = false,
  className,
  children,
  disabled,
  type = "button",
  ...props
}) {
  return <button
    type={type}
    disabled={disabled || loading}
    aria-busy={loading || void 0}
    className={clsx(
      "press inline-flex select-none items-center justify-center gap-2.5 border-2 border-ink font-bold leading-none tracking-[-0.01em] disabled:opacity-50 disabled:shadow-none",
      VARIANTS[variant],
      SIZES[size],
      fullWidth && "w-full",
      className
    )}
    {...props}
  >
      {loading ? <Spinner className="h-4 w-4" label="Working" /> : icon}
      <span className="truncate">{children}</span>
      {!loading && iconRight}
    </button>;
}
export {
  Button
};
