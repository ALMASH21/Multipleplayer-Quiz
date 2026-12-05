import { Pause } from "lucide-react";
import { useGame } from "../game/GameContext";
import { useLocalCountdown } from "../game/useServerTimer";
import { Button } from "./Button";
function PausedOverlay() {
  const { state, leave } = useGame();
  const { secondsLeft } = useLocalCountdown(
    state.paused?.reconnectWithinMs ?? 0,
    state.paused
      ? `${state.roomCode}-${state.paused.reason}-${state.paused.reconnectWithinMs}`
      : null
  );
  if (!state.paused) return null;
  const isHost = state.role === "host";
  return <div className="fixed inset-0 z-40 grid place-items-center bg-ink/55 px-5 py-10">
      <div className="w-full max-w-md rounded-stage border-2 border-ink bg-amber p-7 text-center shadow-hard-lg sm:p-9">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full border-2 border-ink bg-surface shadow-hard-sm">
          <Pause className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 className="mt-5 font-display text-3xl font-extrabold tracking-[-0.045em]">
          Game paused
        </h2>
        <p className="mt-2 text-sm font-medium leading-relaxed text-ink/75">
          {isHost ? "Reconnecting the host. The game will resume automatically." : "The host dropped out. We are holding your spot and will resume as soon as they return."}
        </p>
        <p className="mt-4 font-display text-5xl font-extrabold tabular-nums tracking-[-0.06em]">
          {secondsLeft}s
        </p>
        <p className="mt-1 text-xs font-bold uppercase tracking-[0.16em] text-ink/60">
          reconnect window
        </p>
        <Button variant="secondary" className="mt-6" fullWidth onClick={leave}>
          Leave game
        </Button>
      </div>
    </div>;
}
export {
  PausedOverlay
};
