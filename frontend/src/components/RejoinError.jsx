import { useNavigate } from "react-router-dom";
import { useGame } from "../game/GameContext";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { Logo } from "./Logo";
function RejoinError() {
  const { state, dismissRejoinError } = useGame();
  const navigate = useNavigate();
  function goHome() {
    dismissRejoinError();
    navigate("/", { replace: true });
  }
  return <div className="paper-grid flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-md rounded-stage border-2 border-ink bg-surface p-7 shadow-hard-lg sm:p-9">
        <Logo />
        <h1 className="mt-7 font-display text-3xl font-extrabold tracking-[-0.045em]">
          Couldn&apos;t get you back in
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          The room may have ended, or the reconnect window closed.
        </p>
        <Alert tone="error" className="mt-5">
          {state.rejoinError}
        </Alert>
        <Button fullWidth size="lg" className="mt-6" onClick={goHome}>
          Back to home
        </Button>
      </div>
    </div>;
}
export {
  RejoinError
};
