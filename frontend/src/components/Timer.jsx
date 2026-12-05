import clsx from "clsx";
import { useServerTimer } from "../game/useServerTimer";
function Timer({
  endsAt,
  totalSeconds,
  active = true,
  className
}) {
  const { secondsLeft, barRef, isTimeUp } = useServerTimer(
    endsAt,
    totalSeconds * 1e3,
    active
  );
  const urgent = !isTimeUp && secondsLeft <= 5;
  return <div className={clsx("w-full", className)}>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">
          {active ? "Time left" : "Timer"}
        </span>
        <span
    role="timer"
    aria-label={`${secondsLeft} seconds left`}
    className={clsx(
      "font-display text-xl font-extrabold tabular-nums tracking-[-0.04em]",
      urgent ? "text-danger" : "text-ink",
      isTimeUp && "text-muted"
    )}
  >
          {active && endsAt ? `${secondsLeft}s` : "\u2014"}
        </span>
      </div>
      <div className="h-3 overflow-hidden rounded-full border-2 border-ink bg-paper-deep">
        <div
    ref={barRef}
    className={clsx(
      "h-full origin-left rounded-full",
      urgent ? "bg-coral" : "bg-lime"
    )}
    style={{ transform: "scaleX(0)" }}
  />
      </div>
    </div>;
}
export {
  Timer
};
