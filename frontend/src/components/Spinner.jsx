import clsx from "clsx";
function Spinner({
  className,
  label = "Loading"
}) {
  return <span
    role="status"
    aria-label={label}
    className={clsx(
      "inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent",
      className
    )}
  />;
}
export {
  Spinner
};
