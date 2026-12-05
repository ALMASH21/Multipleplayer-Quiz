import clsx from "clsx";
function EmptyState({
  icon,
  title,
  description,
  action,
  className
}) {
  return <div
    className={clsx(
      "flex flex-col items-center justify-center rounded-card border-2 border-dashed border-ink/30 bg-paper/60 px-6 py-10 text-center",
      className
    )}
  >
      {icon && <div className="mb-3 text-muted">{icon}</div>}
      <p className="font-display text-xl font-bold tracking-[-0.03em] text-ink">{title}</p>
      {description && <p className="mt-1.5 max-w-sm text-sm leading-snug text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>;
}
export {
  EmptyState
};
