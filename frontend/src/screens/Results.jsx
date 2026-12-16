import {
  Crown,
  Home,
  Medal,
  PartyPopper,
  RotateCcw,
  Trophy,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Card, Stage } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { LeaderboardList } from '../components/LeaderboardList';
import { Podium } from '../components/Podium';
import { Container, FooterNote, Page, Screen, TopBar } from '../components/Shell';
import { Spinner } from '../components/Spinner';
import { useGame } from '../game/GameContext';
import { fetchResults } from '../lib/api';
import { formatScore, ordinal, pluralize, reasonLabel } from '../lib/format';
import { saveResults } from '../lib/storage';

function OwnResult({ entry, nickname, totalPlayers }) {
  if (!entry) {
    return (
      <Card tone="ink" padding="lg">
        <div className="flex items-start gap-3">
          <Trophy className="mt-0.5 h-7 w-7 shrink-0 text-amber" aria-hidden="true" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-paper/55">
              Your result
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold tracking-[-0.04em] text-paper">
              {nickname || 'Player'}
            </h2>
            <p className="mt-2 text-sm font-medium leading-snug text-paper/70">
              You are not on the final board — you may have left the room before the last
              question. The host still has the full results.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  const isPodium = entry.rank <= 3;

  return (
    <Card tone="ink" padding="lg" className="relative overflow-hidden">
      <span
        aria-hidden="true"
        className="absolute -right-6 -top-8 h-28 w-28 rounded-full border-2 border-paper/15 bg-lime/20"
      />
      <div className="relative">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 sm:flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-paper/55">
              Your result
            </p>
            <h2 className="mt-1 truncate font-display text-3xl font-extrabold tracking-[-0.045em] text-paper">
              {entry.nickname}
            </h2>
            <p className="mt-1 text-sm font-semibold text-paper/70">
              {pluralize(totalPlayers, 'player')} in this game
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border-2 border-paper/30 bg-paper/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-paper">
            {isPodium ? <Medal className="h-3.5 w-3.5 text-amber" aria-hidden="true" /> : <Trophy className="h-3.5 w-3.5 text-sky" aria-hidden="true" />}
            {isPodium ? 'Podium finish' : 'Final rank'}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-[14px] border-2 border-paper/25 bg-paper/10 px-2 py-3">
            <p className="font-display text-2xl font-extrabold tabular-nums text-paper">
              {formatScore(entry.score)}
            </p>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-paper/50">
              Points
            </p>
          </div>
          <div className="rounded-[14px] border-2 border-paper/25 bg-paper/10 px-2 py-3">
            <p className="font-display text-2xl font-extrabold tabular-nums text-paper">
              {entry.correctAnswers}
            </p>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-paper/50">
              Correct
            </p>
          </div>
          <div className="rounded-[14px] border-2 border-paper/25 bg-lime px-2 py-3 text-ink">
            <p className="font-display text-2xl font-extrabold tabular-nums text-ink">
              {ordinal(entry.rank)}
            </p>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">
              Place
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
}

export default function Results() {
  const { state, leave } = useGame();
  const navigate = useNavigate();
  const localFinished = state.finished;
  const [remoteRequest, setRemoteRequest] = useState(null);
  const roomCode = localFinished?.roomCode ?? state.roomCode;
  const shouldFetchRemote = !localFinished && !(state.leaderboard?.length > 0) && Boolean(roomCode);
  const remoteQuery = shouldFetchRemote ? roomCode : null;
  const matchingRemoteRequest = remoteRequest?.roomCode === remoteQuery ? remoteRequest : null;
  const remoteFinished = matchingRemoteRequest?.result ?? null;
  const loadingRemote = Boolean(remoteQuery && !matchingRemoteRequest);
  const remoteError = matchingRemoteRequest?.error ?? null;
  const finished = localFinished ?? remoteFinished;
  const entries = finished?.leaderboard ?? state.leaderboard ?? [];
  const isHost = state.role === 'host';
  const own = state.nickname
    ? entries.find((entry) => entry.nickname === state.nickname)
    : null;
  const winner = entries[0];
  const reason = finished?.reason ?? 'completed';

  useEffect(() => {
    if (!remoteQuery) return;
    let alive = true;
    fetchResults(remoteQuery)
      .then((result) => {
        if (!alive) return;
        setRemoteRequest({ roomCode: remoteQuery, result });
        saveResults(remoteQuery, result);
      })
      .catch((error) => {
        if (!alive) return;
        setRemoteRequest({
          roomCode: remoteQuery,
          error: error?.message ?? 'Could not load the saved results.',
        });
      });
    return () => {
      alive = false;
    };
  }, [remoteQuery]);

  function exitTo(path) {
    void leave();
    navigate(path, { replace: true });
  }

  if (!finished && entries.length === 0) {
    return (
      <Page className="paper-grid">
        <TopBar roleLabel={isHost ? 'Host' : 'Player'} />
        <Screen className="flex items-center">
          <Container size="narrow">
            {loadingRemote ? (
              <Card padding="lg" className="flex items-center gap-3">
                <Spinner className="h-5 w-5" label="Loading results" />
                <p className="text-sm font-bold">Loading the saved results…</p>
              </Card>
            ) : (
              <EmptyState
                icon={<Trophy className="h-10 w-10" aria-hidden="true" />}
                title="No results to show yet"
                description={remoteError ?? 'This game has not finished, or the results are not available. Head home and start a new quiz.'}
                action={(
                  <Button onClick={() => exitTo('/')} icon={<Home className="h-4 w-4" aria-hidden="true" />}>
                    Back home
                  </Button>
                )}
              />
            )}
          </Container>
        </Screen>
      </Page>
    );
  }

  return (
    <Page className="paper-grid">
      <TopBar
        roleLabel={isHost ? 'Host' : 'Player'}
        right={(
          <span className="hidden rounded-full border-2 border-ink bg-surface px-3 py-1.5 font-display text-sm font-extrabold tracking-[0.14em] sm:inline-flex">
            {roomCode || '------'}
          </span>
        )}
      />

      <Screen>
        <Container>
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-amber px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.14em] shadow-hard-sm">
              <PartyPopper className="h-3.5 w-3.5" aria-hidden="true" />
              Final results
            </span>
            <h1 className="text-hero mt-5">
              {reason === 'host_disconnected' ? 'Game over.' : 'That’s a wrap.'}
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-base font-medium leading-relaxed text-muted sm:text-lg">
              {winner
                ? <>The crown goes to <span className="font-bold text-ink">{winner.nickname}</span> with {formatScore(winner.score)} points.</>
                : reasonLabel(reason)}
            </p>
            {reason === 'host_disconnected' && (
              <p className="mx-auto mt-2 max-w-xl text-sm font-medium leading-relaxed text-muted">
                The host’s connection dropped for longer than the reconnect window, so the room ended.
                These are the final standings.
              </p>
            )}
          </div>

          <div className="mt-7 grid gap-5 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
            <div className="min-w-0 space-y-4">
              <Stage className="pb-0">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-xl font-extrabold tracking-[-0.03em]">
                    Podium
                  </h2>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted">
                    <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                    Top 3
                  </span>
                </div>
                <div className="mt-5">
                  <Podium entries={entries} ownNickname={state.nickname} />
                </div>
              </Stage>

              {isHost ? (
                <Card padding="md" className="bg-violet">
                  <div className="flex items-start gap-3">
                    <Users className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-display text-lg font-extrabold tracking-[-0.03em]">
                        {pluralize(entries.length, 'player')} finished the quiz
                      </p>
                      <p className="mt-1 text-sm font-medium leading-snug text-ink/70">
                        {winner
                          ? `Top score: ${formatScore(winner.score)} by ${winner.nickname}.`
                          : 'No scores were recorded for this game.'}
                      </p>
                    </div>
                  </div>
                </Card>
              ) : (
                <OwnResult entry={own} nickname={state.nickname} totalPlayers={entries.length} />
              )}

              {!isHost && !own && (
                <Alert tone="info" title="Not on the board?">
                  Players who reconnect after the room finishes may miss the saved result. Ask the
                  host to share the final standings.
                </Alert>
              )}

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Button
                  size="lg"
                  fullWidth
                  onClick={() => exitTo(isHost ? '/host' : '/play')}
                  icon={isHost
                    ? <RotateCcw className="h-5 w-5" aria-hidden="true" />
                    : <Trophy className="h-5 w-5" aria-hidden="true" />}
                >
                  {isHost ? 'Host another quiz' : 'Join another quiz'}
                </Button>
                <Button
                  size="lg"
                  fullWidth
                  variant="secondary"
                  onClick={() => exitTo('/')}
                  icon={<Home className="h-5 w-5" aria-hidden="true" />}
                >
                  Back home
                </Button>
              </div>
            </div>

            <Card padding="md" className="min-w-0 lg:sticky lg:top-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-extrabold tracking-[-0.04em]">
                    Full standings
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-muted">
                    {pluralize(entries.length, 'player')} ranked by score
                  </p>
                </div>
                <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-ink bg-lime">
                  <Trophy className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>

              <div className="mt-4 max-h-[64vh] overflow-y-auto pr-1">
                <LeaderboardList
                  entries={entries}
                  ownNickname={state.nickname}
                  showCorrect
                  dense={entries.length > 10}
                  emptyDescription="This game ended before anyone scored."
                />
              </div>
            </Card>
          </div>
        </Container>
      </Screen>

      <FooterNote>
        Final scores are calculated by the game server. Speed bonus is included.
      </FooterNote>
    </Page>
  );
}
