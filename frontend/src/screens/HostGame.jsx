import {
  CheckCircle2,
  Clock3,
  Eye,
  LogOut,
  Radio,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Alert } from '../components/Alert';
import { AnswerCount } from '../components/AnswerCount';
import { Button } from '../components/Button';
import { Card, Stage } from '../components/Card';
import { OptionButton } from '../components/OptionButton';
import { PausedOverlay } from '../components/PausedOverlay';
import { Spinner } from '../components/Spinner';
import { Timer } from '../components/Timer';
import { Container, Page, Screen, TopBar } from '../components/Shell';
import { useGame } from '../game/GameContext';
import { pluralize } from '../lib/format';
import RevealView from './RevealView';

function HostTopBar() {
  const { state, endGame } = useGame();
  const [ending, setEnding] = useState(false);

  async function handleEnd() {
    const ok = window.confirm('End the quiz for everyone? Players will see the final standings.');
    if (!ok) return;
    setEnding(true);
    try {
      await endGame();
    } catch (error) {
      window.alert(error?.message || 'Could not end the quiz. Try again.');
    } finally {
      setEnding(false);
    }
  }

  return (
    <TopBar
      roleLabel="Host"
      right={(
        <>
          <span className="hidden rounded-full border-2 border-ink bg-surface px-3 py-1.5 font-display text-sm font-extrabold tracking-[0.14em] sm:inline-flex">
            {state.roomCode || '------'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-paper px-3 py-1.5 text-xs font-bold">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {state.playerCount}
          </span>
          <button
            type="button"
            onClick={() => void handleEnd()}
            disabled={ending}
            className="press inline-flex min-h-10 items-center gap-2 rounded-full border-2 border-ink bg-surface px-3.5 text-sm font-bold shadow-hard-sm disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{ending ? 'Ending…' : 'End quiz'}</span>
          </button>
        </>
      )}
    />
  );
}

function GameLoading({ title = 'Loading the next question…' }) {
  return (
    <Page className="paper-grid">
      <HostTopBar />
      <Screen className="flex items-center">
        <Container size="narrow">
          <Stage className="min-h-[320px]">
            <div className="flex items-center gap-3">
              <Spinner className="h-5 w-5" label="Loading" />
              <h1 className="font-display text-2xl font-extrabold tracking-[-0.04em]">{title}</h1>
            </div>
            <div className="mt-6 space-y-3" aria-hidden="true">
              <div className="skeleton h-8 w-10/12 rounded-lg" />
              <div className="skeleton h-8 w-7/12 rounded-lg" />
              <div className="mt-6 grid grid-cols-2 gap-3">
                {[0, 1, 2, 3].map((item) => <div key={item} className="skeleton h-24 rounded-[18px]" />)}
              </div>
            </div>
          </Stage>
        </Container>
      </Screen>
    </Page>
  );
}

function HostQuestionView() {
  const { state, revealNow } = useGame();
  const [revealing, setRevealing] = useState(false);
  const [revealError, setRevealError] = useState(null);
  const question = state.question;

  if (!question) return <GameLoading />;

  const answered = state.answerCount?.answeredCount ?? 0;
  const total = state.answerCount?.playerCount ?? state.playerCount;
  const allIn = total > 0 && answered >= total;

  async function handleReveal() {
    setRevealing(true);
    setRevealError(null);
    try {
      await revealNow();
    } catch (error) {
      setRevealError(error?.message || 'Could not reveal the answer.');
    } finally {
      setRevealing(false);
    }
  }

  return (
    <Page className="paper-grid">
      <HostTopBar />
      <Screen>
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted">
                Question {question.questionIndex + 1} of {question.questionCount}
              </p>
              <p className="mt-1 inline-flex items-center gap-2 rounded-full border-2 border-ink bg-surface px-3 py-1 text-xs font-bold shadow-hard-sm">
                <Radio className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                {state.topic || 'Live quiz'}
              </p>
            </div>
            <Timer
              endsAt={question.endsAt}
              totalSeconds={question.timePerQuestion}
              className="w-full max-w-xs"
            />
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_320px]">
            <Stage>
              <h1 className="text-question anywhere">{question.text}</h1>
              <div className="mt-6 grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2">
                {question.options.map((option, index) => (
                  <OptionButton
                    key={index}
                    index={index}
                    text={option}
                    disabled
                    state="idle"
                  />
                ))}
              </div>
            </Stage>

            <div className="space-y-3">
              <AnswerCount answered={answered} total={total} />

              <Button
                fullWidth
                variant="secondary"
                loading={revealing}
                onClick={() => void handleReveal()}
                icon={<Eye className="h-4 w-4" aria-hidden="true" />}
              >
                Reveal answer now
              </Button>

              {revealError && (
                <Alert tone="error" title="Could not reveal">
                  {revealError}
                </Alert>
              )}

              {allIn ? (
                <Alert tone="success" title="All answers are in">
                  Revealing the correct answer now.
                </Alert>
              ) : (
                <Alert tone="info" title="Answers are live">
                  Reveal happens when every connected player answers, or the timer runs out.
                </Alert>
              )}

              <Card padding="sm">
                <div className="flex items-start gap-2.5">
                  <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold">Server-timed round</p>
                    <p className="mt-0.5 text-xs leading-snug text-muted">
                      The countdown follows the server deadline, so every screen stays in sync.
                    </p>
                  </div>
                </div>
              </Card>

              <Card padding="sm" tone="violet">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold">{pluralize(total, 'player')} in this round</p>
                    <p className="mt-0.5 text-xs leading-snug text-ink/70">
                      Correct answers and speed bonus are calculated by the server.
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </Container>
      </Screen>
    </Page>
  );
}

export default function HostGame() {
  const { state } = useGame();

  if (state.phase === 'paused') {
    return (
      <Page className="paper-grid">
        <HostTopBar />
        <Screen className="flex items-center">
          <Container size="narrow">
            <Stage className="min-h-[260px]">
              <h1 className="font-display text-3xl font-extrabold tracking-[-0.045em]">Game paused</h1>
              <p className="mt-2 text-sm text-muted">
                The host connection dropped. Reconnecting and resuming the room…
              </p>
            </Stage>
          </Container>
        </Screen>
        <PausedOverlay />
      </Page>
    );
  }

  if (state.phase === 'reveal') {
    return (
      <Page className="paper-grid">
        <HostTopBar />
        <Screen>
          <Container>
            <RevealView role="host" />
          </Container>
        </Screen>
      </Page>
    );
  }

  if (state.phase === 'question') return <HostQuestionView />;

  return <GameLoading title="Calculating the next round…" />;
}
