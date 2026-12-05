import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useGame } from "./GameContext";
function routeForPhase(role, phase) {
  if (phase === "finished") return "/results";
  if (phase === "lobby") return role === "host" ? "/host/lobby" : "/play/lobby";
  return role === "host" ? "/host/game" : "/play/game";
}
function usePhaseRouting() {
  const { state } = useGame();
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    if (!state.bootstrapped || state.rejoinError) return;
    if (!state.role || !state.phase) return;
    const desired = routeForPhase(state.role, state.phase);
    if (location.pathname !== desired) {
      navigate(desired, { replace: true });
    }
  }, [
    state.bootstrapped,
    state.rejoinError,
    state.role,
    state.phase,
    location.pathname,
    navigate
  ]);
}
export {
  routeForPhase,
  usePhaseRouting
};
