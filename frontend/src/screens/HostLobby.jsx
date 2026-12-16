import {
  Clock3,
  ListChecks,
  LogOut,
  Play,
  Radio,
  Sparkles,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Card, Stage } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { PlayerChips } from '../components/PlayerChips';
import { RoomCode } from '../components/RoomCode';
import { Container, Page, Screen, TopBar } from '../components/Shell';
import { useGame } from '../game/GameContext';
import { pluralize } from '../lib/format';

export default function HostLobby() {
  const { state, startGame, kickPlayer, leave } = useGame();
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState(null);
  const [kickError, setKickError] = useState(null);
  const navigate = useNavigate();

  const details = state.playerDetails.length > 0
    ? state.playerDetails
    : state.players.map((nickname) => ({ nickname, connected: true }));
  const names = details.map((player) => player.nickname);
  const playerCount = Math.max(details.length, state.playerCount);
  const connectedCount = details.length > 0
    ? details.filter((player) => player.connected).length
    : state.connectedCount;
  const awayNames = details.filter((player) => !player.connected).map((player) => player.nickname);
  const questionCount = state.hostQuestions?.length ?? 0;
  const connected = state.connection === 'connected';

  async function handleStart() {
    setStarting(true);
    setStartError(null);
    try {
      await startGame();
    } catch (error) {
      setStartError(error?.message || 'Could not start the game. Try again.');
    } finally {
      setStarting(false);
    }
  }

  async function handleKick(nickname) {
    const ok = window.confirm(`Remove ${nickname} from the room?`);
    if (!ok) return;
    setKickError(null);
    try {
      await kickPlayer(nickname);
    } catch (error) {
      setKickError(error?.message || 'Could not remove that player.');
    }
  }

  function handleLeave() {
    const ok = window.confirm('End the lobby for everyone? Players in the room will be disconnected.');
    if (!ok) return;
    void leave();
    navigate('/', { replace: true });
  }

  return (
    <Page className="paper-grid">
      <TopBar
        roleLabel="Host"
        right={(
          <button
            type="button"
            onClick={handleLeave}
            className="press inline-flex min-h-10 items-center gap-2 rounded-full border-2 border-ink bg-surface px-3.5 text-sm font-bold text-ink shadow-hard-sm"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            End lobby
          </button>
        )}
      />

      <Screen>
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted">Host lobby</p>
              <h1 className="mt-1 font-display text-4xl font-extrabold tracking-[-0.05em] sm:text-5xl">
                Gather the players.
              </h1>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-lime px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] shadow-hard-sm">
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              Live room
            </span>
          </div>

          <div className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
            <Stage className="bg-lime">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink/60">
                Share this room code
              </p>
              <div className="mt-3">
                <RoomCode code={state.roomCode} size="lg" />
              </div>
              <p className="mt-4 max-w-md text-sm font-medium leading-relaxed text-ink/70">
                Players open <span className="font-bold text-ink">/play</span>, enter the code, and pick a nickname.
                Keep this screen visible while they join.
              </p>
            </Stage>

            <Card tone="ink" padding="lg" className="flex flex-col justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-paper/55">
                  Quiz on deck
                </p>
                <h2 className="mt-2 font-display text-2xl font-extrabold leading-tight tracking-[-0.04em] text-paper">
                  {state.topic || 'Your generated quiz'}
                </h2>
                <div className="mt-5 space-y-2.5 text-sm font-semibold text-paper/80">
                  <p className="flex items-center gap-2.5">
                    <ListChecks className="h-4 w-4 shrink-0 text-lime" aria-hidden="true" />
                    {pluralize(questionCount, 'question')}
                  </p>
                  <p className="flex items-center gap-2.5">
                    <Clock3 className="h-4 w-4 shrink-0 text-sky" aria-hidden="true" />
                    {state.timePerQuestion ?? '—'} seconds per question
                  </p>
                  <p className="flex items-center gap-2.5">
                    <Users className="h-4 w-4 shrink-0 text-violet" aria-hidden="true" />
                    {pluralize(playerCount, 'player')} in the room
                  </p>
                </div>
              </div>

              <div className="mt-6">
                {!connected && (
                  <Alert tone="warning" className="mb-3 bg-amber text-ink">
                    Reconnecting. Start unlocks when the socket is back.
                  </Alert>
                )}
                {awayNames.length > 0 && (
                  <Alert tone="warning" className="mb-3 bg-amber text-ink">
                    {pluralize(awayNames.length, 'player')} reconnecting. They keep their spot for a short window.
                  </Alert>
                )}
                {startError && (
                  <Alert tone="error" className="mb-3" title="Could not start">
                    {startError}
                  </Alert>
                )}
                {kickError && (
                  <Alert tone="error" className="mb-3" title="Could not remove player">
                    {kickError}
                  </Alert>
                )}
                <Button
                  size="lg"
                  fullWidth
                  loading={starting}
                  disabled={!connected || connectedCount === 0}
                  onClick={() => void handleStart()}
                  icon={<Play className="h-5 w-5 fill-current" aria-hidden="true" />}
                >
                  {starting ? 'Starting…' : 'Start quiz'}
                </Button>
                <p className="mt-2 text-center text-[11px] font-semibold text-paper/50">
                  {connectedCount === 0
                    ? 'At least one connected player must join first.'
                    : 'Questions reveal when everyone answers or time runs out.'}
                </p>
              </div>
            </Card>
          </div>

          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-2xl font-extrabold tracking-[-0.04em]">Players</h2>
                <span className="rounded-full border-2 border-ink bg-surface px-2.5 py-0.5 text-xs font-bold tabular-nums">
                  {playerCount}
                </span>
              </div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Nicknames appear live. Remove anyone who should not play.
              </p>
            </div>

            <Card padding="md" className="mt-3">
              {playerCount === 0 ? (
                <EmptyState
                  icon={<Users className="h-9 w-9" aria-hidden="true" />}
                  title="Waiting for the first player"
                  description="Share the room code. The list updates the moment someone joins."
                />
              ) : (
                <div className="max-h-[46vh] overflow-y-auto pr-1">
                  <PlayerChips
                    names={names}
                    awayNames={awayNames}
                    animate={playerCount < 40}
                    onRemove={(nickname) => void handleKick(nickname)}
                  />
                </div>
              )}
            </Card>
          </div>
        </Container>
      </Screen>
    </Page>
  );
}
