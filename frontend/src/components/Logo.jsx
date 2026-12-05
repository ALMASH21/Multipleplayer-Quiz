import clsx from "clsx";
function LogoMark({ className }) {
  return <span
    aria-hidden="true"
    className={clsx(
      "grid h-10 w-10 shrink-0 grid-cols-2 gap-[3px] rounded-[11px] border-2 border-ink bg-ink p-[3px] shadow-hard-sm",
      className
    )}
  >
      <span className="rounded-[3px] bg-coral" />
      <span className="rounded-[3px] bg-sky" />
      <span className="rounded-[3px] bg-lime" />
      <span className="rounded-[3px] bg-violet" />
    </span>;
}
function Logo({
  compact = false,
  className
}) {
  return <span className={clsx("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      {!compact && <span className="font-display text-xl font-extrabold tracking-[-0.05em] text-ink">
          QUIZPOP
        </span>}
    </span>;
}
export {
  Logo,
  LogoMark
};
