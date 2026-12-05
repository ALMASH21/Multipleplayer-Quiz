import clsx from "clsx";
import { Crown } from "lucide-react";
import { formatScore } from "../lib/format";
import { Avatar } from "./Avatar";
function Slot({
  entry,
  place,
  delay,
  own
}) {
  const heights = {
    1: "h-36 sm:h-52",
    2: "h-28 sm:h-40",
    3: "h-24 sm:h-32"
  };
  const tones = {
    1: "bg-lime",
    2: "bg-sky",
    3: "bg-amber"
  };
  return <div
    className="animate-podium flex min-w-0 flex-col items-center justify-end"
    style={{ animationDelay: `${delay}ms` }}
  >
      {entry ? <>
          {place === 1 && <Crown className="mb-1 h-6 w-6 text-ink" aria-label="Winner" />}
          <Avatar name={entry.nickname} size={place === 1 ? "lg" : "md"} />
          <p
    className={clsx(
      "mt-2 w-full truncate text-center font-display font-extrabold tracking-[-0.03em]",
      place === 1 ? "text-base sm:text-lg" : "text-sm"
    )}
    title={entry.nickname}
  >
            {entry.nickname}
          </p>
          {own && <span className="mt-1 rounded-full border border-ink bg-ink px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-paper">
              You
            </span>}
          <div
    className={clsx(
      "mt-2 flex w-full flex-col items-center justify-center rounded-t-[16px] border-2 border-b-0 border-ink px-2 shadow-[inset_0_-6px_0_rgba(21,19,28,0.12)]",
      heights[place],
      tones[place]
    )}
  >
            <span className="font-display text-4xl font-extrabold leading-none tracking-[-0.06em] sm:text-5xl">
              {place}
            </span>
            <span className="mt-1 font-display text-sm font-bold tabular-nums sm:text-base">
              {formatScore(entry.score)}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-65">
              points
            </span>
          </div>
        </> : <>
          <div className="h-11 w-11 rounded-[12px] border-2 border-dashed border-ink/25 sm:h-16 sm:w-16" />
          <p className="mt-2 text-sm font-bold text-muted">—</p>
          <div
    className={clsx(
      "mt-2 w-full rounded-t-[16px] border-2 border-b-0 border-dashed border-ink/20 bg-paper-deep/60",
      heights[place]
    )}
  />
        </>}
    </div>;
}
function Podium({
  entries,
  ownNickname
}) {
  const first = entries[0];
  const second = entries[1];
  const third = entries[2];
  return <div className="grid grid-cols-3 items-end gap-2 sm:gap-4">
      <Slot entry={second} place={2} delay={120} own={second?.nickname === ownNickname} />
      <Slot entry={first} place={1} delay={0} own={first?.nickname === ownNickname} />
      <Slot entry={third} place={3} delay={240} own={third?.nickname === ownNickname} />
    </div>;
}
export {
  Podium
};
