import { WifiOff } from "lucide-react";
import { useGame } from "../game/GameContext";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { Logo } from "./Logo";
import { Spinner } from "./Spinner";
function BootScreen() {
  const { state, retryConnection, leave } = useGame();
  const hasError = Boolean(state.connectionError);
  return <div className="paper-grid flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-md rounded-stage border-2 border-ink bg-surface p-7 text-center shadow-hard-lg sm:p-9">
        <div className="flex justify-center">
          <Logo />
        </div>

        <div className="mt-8 flex justify-center">
          {hasError ? <WifiOff className="h-10 w-10 text-danger" aria-hidden="true" /> : <Spinner className="h-9 w-9 border-[3px]" label="Rejoining room" />}
        </div>

        <h1 className="mt-5 font-display text-2xl font-extrabold tracking-[-0.04em]">
          {hasError ? "Still trying to reach the server" : "Getting your room back"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {hasError ? "Your session is saved. The client will keep retrying, or you can jump back in manually." : state.roomCode ? <>Rejoining room <span className="font-bold text-ink">{state.roomCode}</span> with your saved credentials.</> : "Restoring your game session\u2026"}
        </p>

        {hasError && <Alert tone="error" className="mt-5 text-left">
            {state.connectionError}
          </Alert>}

        <div className="mt-6 flex flex-col gap-3">
          <Button variant="primary" onClick={retryConnection} loading={!hasError}>
            {hasError ? "Try again" : "Connecting\u2026"}
          </Button>
          <Button variant="ghost" onClick={leave}>
            Back home
          </Button>
        </div>
      </div>
    </div>;
}
export {
  BootScreen
};
