import clsx from "clsx";
import { X } from "lucide-react";
import { Avatar } from "./Avatar";
function PlayerChips({
  names,
  awayNames = [],
  className,
  animate = true,
  onRemove
}) {
  if (names.length === 0) return null;
  return <div className={clsx("grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3", className)}>
      {names.map((name, index) => {
    const away = awayNames.includes(name);
    return <div
      key={`${name}-${index}`}
      className={clsx(
        "flex min-w-0 items-center gap-2 rounded-full border-2 border-ink bg-surface py-1.5 pl-1.5",
        onRemove ? "pr-1.5" : "pr-3",
        away && "opacity-70",
        animate && "animate-pop"
      )}
      style={animate ? { animationDelay: `${Math.min(index, 12) * 18}ms` } : void 0}
      title={name}
    >
          <Avatar name={name} size="sm" />
          <span className={clsx("min-w-0 flex-1 truncate text-sm font-bold", away && "text-muted")}>
            {name}
          </span>
          {away && <span className="shrink-0 rounded-full border border-ink/30 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-muted">
              away
            </span>}
          {onRemove && <button
      type="button"
      onClick={() => onRemove(name)}
      aria-label={`Remove ${name} from the room`}
      className="press grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper"
    >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>}
        </div>;
  })}
    </div>;
}
export {
  PlayerChips
};
