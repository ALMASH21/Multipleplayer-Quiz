import clsx from "clsx";
import { Avatar } from "./Avatar";
function PlayerChips({
  names,
  className,
  animate = true
}) {
  if (names.length === 0) return null;
  return <div className={clsx("grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3", className)}>
      {names.map((name, index) => <div
    key={`${name}-${index}`}
    className={clsx(
      "flex min-w-0 items-center gap-2 rounded-full border-2 border-ink bg-surface py-1.5 pl-1.5 pr-3",
      animate && "animate-pop"
    )}
    style={animate ? { animationDelay: `${Math.min(index, 12) * 18}ms` } : void 0}
    title={name}
  >
          <Avatar name={name} size="sm" />
          <span className="min-w-0 truncate text-sm font-bold">{name}</span>
        </div>)}
    </div>;
}
export {
  PlayerChips
};
