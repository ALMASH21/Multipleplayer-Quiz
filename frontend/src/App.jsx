import { lazy, Suspense, useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { BootScreen } from './components/BootScreen';
import { ConnectionBanner } from './components/ConnectionBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RejoinError } from './components/RejoinError';
import { ServerErrorBanner } from './components/ServerErrorBanner';
import { GameProvider, useGame } from './game/GameContext';
import { routeForPhase, usePhaseRouting } from './game/usePhaseRouting';

const Home = lazy(() => import('./screens/Home'));
const HostCreate = lazy(() => import('./screens/HostCreate'));
const HostGame = lazy(() => import('./screens/HostGame'));
const HostLobby = lazy(() => import('./screens/HostLobby'));
const Join = lazy(() => import('./screens/Join'));
const NotFound = lazy(() => import('./screens/NotFound'));
const PlayerGame = lazy(() => import('./screens/PlayerGame'));
const PlayerLobby = lazy(() => import('./screens/PlayerLobby'));
const Results = lazy(() => import('./screens/Results'));

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function RoleGate({ role, children }) {
  const { state } = useGame();

  if (state.role === role) return children;

  if (!state.role) {
    return <Navigate to={role === 'host' ? '/host' : '/play'} replace />;
  }

  const destination = state.phase
    ? routeForPhase(state.role, state.phase)
    : state.role === 'host'
      ? '/host'
      : '/play';

  return <Navigate to={destination} replace />;
}

function ResultsRoute() {
  const { state } = useGame();

  if (!state.role) return <Navigate to="/" replace />;
  if (state.phase && state.phase !== 'finished') {
    return <Navigate to={routeForPhase(state.role, state.phase)} replace />;
  }

  return <Results />;
}

function AppFrame() {
  const { state } = useGame();
  usePhaseRouting();

  if (!state.bootstrapped) return <BootScreen />;
  if (state.rejoinError) return <RejoinError />;

  return (
    <>
      <ScrollToTop />
      <ConnectionBanner />
      <Suspense fallback={<BootScreen />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/host" element={<HostCreate />} />
          <Route
            path="/host/lobby"
            element={(
              <RoleGate role="host">
                <HostLobby />
              </RoleGate>
            )}
          />
          <Route
            path="/host/game"
            element={(
              <RoleGate role="host">
                <HostGame />
              </RoleGate>
            )}
          />
          <Route path="/play" element={<Join />} />
          <Route
            path="/play/lobby"
            element={(
              <RoleGate role="player">
                <PlayerLobby />
              </RoleGate>
            )}
          />
          <Route
            path="/play/game"
            element={(
              <RoleGate role="player">
                <PlayerGame />
              </RoleGate>
            )}
          />
          <Route path="/results" element={<ResultsRoute />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <ServerErrorBanner />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <GameProvider>
          <AppFrame />
        </GameProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
