import { WifiOff } from "lucide-react";
import { useGame } from "../game/GameContext";
import { Spinner } from "./Spinner";
function ConnectionBanner() {
  const { state, retryConnection } = useGame();
  if (!state.bootstrapped || !state.role) return null;
  if (state.connection === "connected" || state.connection === "idle") return null;
  const isOffline = state.connection === "offline";
  const label = isOffline ? "You are offline. Trying to reconnect\u2026" : state.connection === "connecting" ? "Connecting to the game\u2026" : "Reconnecting\u2026 your spot is saved.";
  return <div
    role="status"
    aria-live="polite"
    className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-[max(0.5rem,var(--safe-top))]"
  >
      <div className="pointer-events-auto flex max-w-xl items-center gap-2.5 rounded-full border-2 border-ink bg-amber px-4 py-2 text-sm font-bold text-ink shadow-hard-sm">
        {isOffline ? <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Spinner className="h-4 w-4" label="Reconnecting" />}
        <span className="leading-snug">{label}</span>
        <button
    type="button"
    onClick={retryConnection}
    className="ml-1 min-h-8 rounded-full border-2 border-ink bg-surface px-2.5 text-xs font-bold"
  >
          Retry
        </button>
      </div>
    </div>;
}
export {
  ConnectionBanner
};
