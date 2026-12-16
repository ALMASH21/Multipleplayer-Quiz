import clsx from "clsx";
import { ChevronDown, ChevronUp, Minus, Trophy } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "../game/useReducedMotion";
import { formatScore } from "../lib/format";
import { Avatar } from "./Avatar";
import { EmptyState } from "./EmptyState";
function RankBadge({ rank }) {
  const tone = rank === 1 ? "bg-lime" : rank === 2 ? "bg-sky" : rank === 3 ? "bg-amber" : "bg-paper-deep";
  return <span
    className={clsx(
      "grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-ink font-display text-sm font-extrabold tabular-nums",
      tone
    )}
  >
      {rank}
    </span>;
}
function Trend({ delta }) {
  if (delta === 0) {
    return <Minus className="h-3.5 w-3.5 text-muted" aria-label="No rank change" />;
  }
  return delta > 0 ? <ChevronUp className="h-4 w-4 text-success" aria-label={`Up ${delta} places`} /> : <ChevronDown className="h-4 w-4 text-danger" aria-label={`Down ${Math.abs(delta)} places`} />;
}
function Row({
  entry,
  own,
  showCorrect,
  dense,
  delta
}) {
  return <div
    data-row-key={entry.nickname}
    className={clsx(
      "leader-row content-auto relative flex items-center gap-2.5 rounded-[14px] border-2 px-2.5 sm:gap-3 sm:px-3.5",
      dense ? "min-h-12 py-1.5" : "min-h-14 py-2",
      own ? "border-ink bg-lime/45 shadow-hard-sm" : "border-ink/15 bg-surface"
    )}
  >
      <RankBadge rank={entry.rank} />
      <Avatar name={entry.nickname} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold leading-tight" title={entry.nickname}>
          {entry.nickname}
          {own && <span className="ml-1.5 rounded-full border border-ink bg-ink px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-paper">
              You
            </span>}
        </p>
        {showCorrect && <p className="mt-0.5 text-[11px] font-medium leading-none text-muted">
            {entry.correctAnswers} correct
          </p>}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <Trend delta={delta} />
        <span className="font-display text-base font-extrabold tabular-nums tracking-[-0.03em] sm:text-lg">
          {formatScore(entry.score)}
        </span>
      </div>
    </div>;
}
function LeaderboardList({
  entries,
  ownNickname,
  limit,
  showCorrect = true,
  dense = false,
  emptyTitle = "No scores yet",
  emptyDescription = "Scores appear after the first reveal.",
  className
}) {
  const reduced = useReducedMotion();
  const listRef = useRef(null);
  const prevRects = useRef(/* @__PURE__ */ new Map());
  const [rankSnapshot, setRankSnapshot] = useState(() => {
    const ranks = new Map(entries.map((entry) => [entry.nickname, entry.rank]));
    return { entries, previous: ranks, current: ranks };
  });
  if (rankSnapshot.entries !== entries) {
    const current = new Map(entries.map((entry) => [entry.nickname, entry.rank]));
    setRankSnapshot({ entries, previous: rankSnapshot.current, current });
  }
  const visible = limit ? entries.slice(0, limit) : entries;
  const own = ownNickname ? entries.find((entry) => entry.nickname === ownNickname) : void 0;
  const ownOutside = Boolean(own && limit && !visible.some((entry) => entry.nickname === ownNickname));
  const animate = !reduced && (limit ?? entries.length) <= 30;
  useLayoutEffect(() => {
    const nodes = listRef.current?.querySelectorAll("[data-row-key]");
    const nextRects = /* @__PURE__ */ new Map();
    nodes?.forEach((node) => {
      const key = node.dataset.rowKey;
      if (key) nextRects.set(key, node.getBoundingClientRect());
    });
    if (animate) {
      nodes?.forEach((node) => {
        const key = node.dataset.rowKey;
        if (!key) return;
        const previous = prevRects.current.get(key);
        const current = nextRects.get(key);
        if (!previous || !current) return;
        const delta = previous.top - current.top;
        if (Math.abs(delta) < 0.5) return;
        node.style.transition = "none";
        node.style.transform = `translate3d(0, ${delta}px, 0)`;
        window.requestAnimationFrame(() => {
          node.style.transition = "transform 420ms cubic-bezier(.22,1,.36,1)";
          node.style.transform = "translate3d(0, 0, 0)";
        });
      });
    }
    prevRects.current = nextRects;
  }, [entries, limit, animate]);
  if (entries.length === 0) {
    return <EmptyState
      icon={<Trophy className="h-8 w-8" aria-hidden="true" />}
      title={emptyTitle}
      description={emptyDescription}
      className={className}
    />;
  }
  return <div className={clsx("space-y-1.5", className)}>
      <div ref={listRef} className="space-y-1.5">
        {visible.map((entry) => {
    const previousRank = rankSnapshot.previous.get(entry.nickname);
    const delta = previousRank === void 0 ? 0 : previousRank - entry.rank;
    return <Row
      key={entry.nickname}
      entry={entry}
      own={entry.nickname === ownNickname}
      showCorrect={showCorrect}
      dense={dense}
      delta={delta}
    />;
  })}
      </div>

      {ownOutside && own && <div className="pt-1.5">
          <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
            Your rank
          </p>
          <Row
    entry={own}
    own
    showCorrect={showCorrect}
    dense={dense}
    delta={0}
  />
        </div>}
    </div>;
}
export {
  LeaderboardList
};
