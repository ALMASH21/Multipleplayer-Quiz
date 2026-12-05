import clsx from "clsx";
const TONES = {
  surface: "bg-surface text-ink",
  lime: "bg-lime text-ink",
  violet: "bg-violet text-ink",
  amber: "bg-amber text-ink",
  coral: "bg-coral text-ink",
  ink: "bg-ink text-paper"
};
const PADDING = {
  none: "",
  sm: "p-4 sm:p-5",
  md: "p-5 sm:p-7",
  lg: "p-6 sm:p-10"
};
function Card({
  tone = "surface",
  padding = "md",
  className,
  children,
  ...props
}) {
  return <div
    className={clsx(
      "rounded-card border-2 border-ink shadow-hard",
      TONES[tone],
      PADDING[padding],
      className
    )}
    {...props}
  >
      {children}
    </div>;
}
function Stage({
  className,
  children,
  ...props
}) {
  return <div
    className={clsx(
      "rounded-stage border-2 border-ink bg-surface p-5 shadow-hard-lg sm:p-8",
      className
    )}
    {...props}
  >
      {children}
    </div>;
}
export {
  Card,
  Stage
};
