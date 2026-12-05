import { LogOut, Radio, Sparkles, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card, Stage } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { PlayerChips } from '../components/PlayerChips';
import { RoomCode } from '../components/RoomCode';
import { Container, Page, Screen, TopBar } from '../components/Shell';
import { useGame } from '../game/GameContext';
import { pluralize } from '../lib/format';

export default function PlayerLobby() {
  const { state, leave } = useGame();
  const navigate = useNavigate();

  const names = state.players.length > 0
    ? state.players
    : state.nickname
      ? [state.nickname]
      : [];
  const playerCount = Math.max(state.playerCount, names.length);

  function handleLeave() {
    const ok = window.confirm('Leave the lobby? You can rejoin with the room code if the game has not started.');
    if (!ok) return;
    leave();
    navigate('/', { replace: true });
  }

  return (
    <Page className="paper-grid">
      <TopBar
        roleLabel="Player"
        right={(
          <button
            type="button"
            onClick={handleLeave}
            className="press inline-flex min-h-10 items-center gap-2 rounded-full border-2 border-ink bg-surface px-3.5 text-sm font-bold text-ink shadow-hard-sm"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Leave
          </button>
        )}
      />

      <Screen className="flex items-center">
        <Container size="narrow">
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-lime px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.14em] shadow-hard-sm">
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              You&apos;re in
            </span>
            <h1 className="anywhere mt-5 font-display text-5xl font-extrabold leading-[1.02] tracking-[-0.055em] sm:text-6xl">
              {state.nickname || 'Player'}
            </h1>
            <p className="mt-2 text-base font-medium text-muted">
              Waiting for the host to start the quiz
              <span className="ml-1 inline-flex items-center gap-1" aria-hidden="true">
                <span className="dot-1 inline-block h-1.5 w-1.5 rounded-full bg-ink" />
                <span className="dot-2 inline-block h-1.5 w-1.5 rounded-full bg-ink" />
                <span className="dot-3 inline-block h-1.5 w-1.5 rounded-full bg-ink" />
              </span>
            </p>
          </div>

          <Stage className="mt-7">
            <div className="grid gap-5 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Room code</p>
                <p className="mt-1 font-display text-3xl font-extrabold tracking-[0.14em]">
                  {state.roomCode || '------'}
                </p>
                <p className="mt-2 text-sm font-medium leading-snug text-muted">
                  {state.topic || 'Your quiz is loading…'}
                </p>
              </div>
              <div className="rounded-card border-2 border-ink bg-violet px-5 py-4 text-center shadow-hard-sm">
                <p className="font-display text-4xl font-extrabold leading-none tracking-[-0.06em] tabular-nums">
                  {playerCount}
                </p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em]">
                  {playerCount === 1 ? 'player here' : 'players here'}
                </p>
              </div>
            </div>

            <div className="mt-5 border-t-2 border-ink/10 pt-5">
              <RoomCode code={state.roomCode} size="md" showShare={false} />
            </div>
          </Stage>

          <Card padding="md" className="mt-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-extrabold tracking-[-0.03em]">In the room</h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-paper px-2.5 py-1 text-xs font-bold">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {pluralize(playerCount, 'player')}
              </span>
            </div>

            {names.length === 0 ? (
              <EmptyState
                className="mt-4"
                icon={<Sparkles className="h-8 w-8" aria-hidden="true" />}
                title="Waiting for the room list"
                description="Your spot is saved. The player list appears as soon as the server confirms the room."
              />
            ) : (
              <div className="mt-4 max-h-[38vh] overflow-y-auto pr-1">
                <PlayerChips names={names} animate={playerCount < 40} />
              </div>
            )}
          </Card>

          <div className="safe-bottom mt-5 text-center">
            <p className="mx-auto max-w-sm text-xs font-medium leading-relaxed text-muted">
              Keep this tab open. If your connection drops, Quizpop will try to bring you back automatically.
            </p>
            <Button variant="ghost" size="sm" className="mt-2" onClick={handleLeave}>
              Leave lobby
            </Button>
          </div>
        </Container>
      </Screen>
    </Page>
  );
}
