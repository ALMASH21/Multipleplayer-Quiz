import clsx from "clsx";
import { Check, X } from "lucide-react";
const COLORS = ["bg-coral", "bg-sky", "bg-lime", "bg-violet"];
const LETTERS = ["A", "B", "C", "D"];
function OptionButton({
  index,
  text,
  state = "idle",
  onClick,
  disabled = false,
  className
}) {
  const interactive = Boolean(onClick) && !disabled;
  return <button
    type="button"
    onClick={onClick}
    disabled={disabled || !onClick}
    aria-pressed={state === "selected"}
    data-state={state}
    className={clsx(
      "press relative flex min-h-[92px] w-full flex-col items-start gap-1.5 rounded-[20px] border-2 border-ink p-3 text-left text-ink shadow-hard sm:min-h-[108px] sm:flex-row sm:items-start sm:gap-3 sm:p-5",
      COLORS[index % 4],
      interactive && "hover:brightness-[1.03]",
      state === "selected" && "ink-outline scale-[1.01]",
      state === "correct" && "outline outline-4 outline-success -outline-offset-4",
      state === "wrong" && "opacity-60",
      state === "dimmed" && "opacity-55 saturate-[0.85]",
      !interactive && "cursor-default",
      className
    )}
  >
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-ink bg-surface/80 font-display text-xs font-extrabold sm:h-9 sm:w-9 sm:text-base">
        {LETTERS[index % 4]}
      </span>
      <span className="min-w-0 flex-1 self-stretch pt-0.5 text-base font-bold leading-tight anywhere sm:text-lg">
        {text}
      </span>

      {(state === "correct" || state === "selected" || state === "wrong") && <span
    className={clsx(
      "absolute -right-2 -top-2 grid h-8 w-8 place-items-center rounded-full border-2 border-ink shadow-hard-sm",
      state === "correct" && "bg-success text-paper",
      state === "wrong" && "bg-danger text-paper",
      state === "selected" && "bg-surface text-ink"
    )}
    aria-hidden="true"
  >
          {state === "wrong" ? <X className="h-4 w-4" strokeWidth={3} /> : <Check className="h-4 w-4" strokeWidth={3} />}
        </span>}
    </button>;
}
export {
  OptionButton
};
