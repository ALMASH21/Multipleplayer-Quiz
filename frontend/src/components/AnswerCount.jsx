import clsx from "clsx";
function AnswerCount({
  answered,
  total,
  className
}) {
  const ratio = total > 0 ? Math.min(1, answered / total) : 0;
  const allIn = total > 0 && answered >= total;
  return <div
    className={clsx("rounded-card border-2 border-ink bg-surface p-4 shadow-hard-sm", className)}
    role="status"
    aria-label={`${answered} of ${total} players answered`}
  >
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">
            Answers in
          </p>
          <p className="mt-1 font-display text-4xl font-extrabold leading-none tracking-[-0.06em] tabular-nums">
            <span>{answered}</span>
            <span className="text-muted"> / {total}</span>
          </p>
        </div>
        <span
    className={clsx(
      "rounded-full border-2 border-ink px-3 py-1 text-xs font-bold",
      allIn ? "bg-lime text-ink" : "bg-paper text-muted"
    )}
  >
          {total === 0 ? "No players" : allIn ? "All in!" : "Live"}
        </span>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full border-2 border-ink bg-paper-deep">
        <div
    className={clsx("h-full origin-left rounded-full", allIn ? "bg-lime" : "bg-violet")}
    style={{ transform: `scaleX(${ratio})`, transition: "transform 300ms cubic-bezier(.22,1,.36,1)" }}
  />
      </div>
    </div>;
}
export {
  AnswerCount
};
