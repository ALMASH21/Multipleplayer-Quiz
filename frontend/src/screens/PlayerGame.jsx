import {
  CheckCircle2,
  Clock3,
  Lock,
  LogOut,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Card, Stage } from '../components/Card';
import { OptionButton } from '../components/OptionButton';
import { PausedOverlay } from '../components/PausedOverlay';
import { Spinner } from '../components/Spinner';
import { Container, Page, Screen, TopBar } from '../components/Shell';
import { useGame } from '../game/GameContext';
import { useServerTimer } from '../game/useServerTimer';
import { formatScore } from '../lib/format';
import RevealView from './RevealView';

function PlayerTopBar() {
  const { state, leave } = useGame();
  const navigate = useNavigate();
  const own = state.leaderboard.find((entry) => entry.nickname === state.nickname);

  function handleLeave() {
    const ok = window.confirm('Leave the quiz? Your progress will be removed from this room.');
    if (!ok) return;
    void leave();
    navigate('/', { replace: true });
  }

  return (
    <TopBar
      roleLabel="Player"
      right={(
        <>
          <span className="hidden rounded-full border-2 border-ink bg-surface px-3 py-1.5 font-display text-sm font-extrabold tracking-[0.14em] sm:inline-flex">
            {state.roomCode || '------'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-lime px-3 py-1.5 text-xs font-bold tabular-nums">
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            {formatScore(own?.score ?? 0)}
          </span>
          <button
            type="button"
            onClick={handleLeave}
            className="press inline-flex min-h-10 items-center gap-2 rounded-full border-2 border-ink bg-surface px-3.5 text-sm font-bold shadow-hard-sm"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </>
      )}
    />
  );
}

function PlayerLoading({ title = 'Loading the question…' }) {
  return (
    <Page className="paper-grid">
      <PlayerTopBar />
      <Screen className="flex items-center">
        <Container size="narrow">
          <Stage className="min-h-[320px]">
            <div className="flex items-center gap-3">
              <Spinner className="h-5 w-5" label="Loading" />
              <h1 className="font-display text-2xl font-extrabold tracking-[-0.04em]">{title}</h1>
            </div>
            <div className="mt-6 space-y-3" aria-hidden="true">
              <div className="skeleton h-7 w-11/12 rounded-lg" />
              <div className="skeleton h-7 w-2/3 rounded-lg" />
              <div className="mt-6 grid grid-cols-2 gap-2.5">
                {[0, 1, 2, 3].map((item) => <div key={item} className="skeleton h-24 rounded-[18px]" />)}
              </div>
            </div>
          </Stage>
        </Container>
      </Screen>
    </Page>
  );
}

function PlayerQuestionView() {
  const { state, submitAnswer, retryAnswer } = useGame();
  const question = state.question;
  const { secondsLeft, barRef, isTimeUp } = useServerTimer(
    question?.endsAt ?? null,
    (question?.timePerQuestion ?? 0) * 1000,
    Boolean(question),
  );

  if (!question) return <PlayerLoading />;

  const locked = state.selectedAnswer !== null;
  const urgent = !isTimeUp && secondsLeft <= 5;
  const submitting = state.answerStatus === 'submitting';
  const confirmed = state.answerStatus === 'confirmed';
  const failed = state.answerStatus === 'error';

  function choose(index) {
    if (locked || isTimeUp || submitting) return;
    void submitAnswer(index);
  }

  function optionState(index) {
    if (state.selectedAnswer === index) return 'selected';
    if (locked) return 'dimmed';
    return 'idle';
  }

  return (
    <Page className="paper-grid">
      <PlayerTopBar />
      <Screen className="pb-[max(1.5rem,var(--safe-bottom))]">
        <Container size="narrow">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted">
                Question {question.questionIndex + 1} of {question.questionCount}
              </p>
              <p className="mt-1 inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-surface px-3 py-1 text-xs font-bold shadow-hard-sm">
                <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                {question.timePerQuestion}s round
              </p>
            </div>
            <div className="w-full max-w-[220px]">
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">Time</span>
                <span
                  role="timer"
                  aria-label={`${secondsLeft} seconds left`}
                  className={`font-display text-xl font-extrabold tabular-nums tracking-[-0.04em] ${urgent ? 'text-danger' : 'text-ink'}`}
                >
                  {secondsLeft}s
                </span>
              </div>
              <div className="h-3 overflow-hidden rounded-full border-2 border-ink bg-paper-deep">
                <div
                  ref={barRef}
                  className={`h-full origin-left rounded-full ${urgent ? 'bg-coral' : 'bg-lime'}`}
                  style={{ transform: 'scaleX(1)' }}
                />
              </div>
            </div>
          </div>

          <Stage className="mt-4" key={question.questionIndex}>
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-question anywhere">{question.text}</h1>
              {locked && (
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 border-ink bg-lime px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Locked
                </span>
              )}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2">
              {question.options.map((option, index) => (
                <OptionButton
                  key={index}
                  index={index}
                  text={option}
                  state={optionState(index)}
                  disabled={locked || isTimeUp}
                  onClick={() => choose(index)}
                />
              ))}
            </div>

            <div className="mt-4 min-h-[76px]" aria-live="polite">
              {failed ? (
                <Alert
                  tone={isTimeUp ? 'warning' : 'error'}
                  title={isTimeUp ? 'Time is up' : 'Answer not confirmed'}
                  action={state.answerRetryable ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={retryAnswer}
                      icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
                    >
                      Retry
                    </Button>
                  ) : null}
                >
                  {state.answerError}
                </Alert>
              ) : submitting ? (
                <div className="flex min-h-[56px] items-center justify-center gap-2.5 rounded-[14px] border-2 border-ink bg-surface px-4 py-3 text-sm font-bold">
                  <Spinner className="h-4 w-4" label="Confirming answer" />
                  Locking in your answer…
                </div>
              ) : confirmed ? (
                <div className="flex min-h-[56px] items-center justify-center gap-2.5 rounded-[14px] border-2 border-ink bg-lime/45 px-4 py-3 text-sm font-bold">
                  <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
                  Answer locked. Waiting for the reveal…
                </div>
              ) : isTimeUp ? (
                <Alert tone="warning" title="Time's up">
                  You did not lock in an answer this round. The reveal is coming next.
                </Alert>
              ) : (
                <div className="flex min-h-[56px] items-center justify-center gap-2 rounded-[14px] border-2 border-dashed border-ink/20 px-4 py-3 text-sm font-medium text-muted">
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  Tap one answer. Faster answers earn a bigger bonus.
                </div>
              )}
            </div>
          </Stage>

          <Card padding="sm" className="mt-3">
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
              <p className="text-xs font-medium leading-snug text-muted">
                One answer per question. The server decides the score and reveal time — your selection locks instantly.
              </p>
            </div>
          </Card>
        </Container>
      </Screen>
    </Page>
  );
}

export default function PlayerGame() {
  const { state } = useGame();

  if (state.phase === 'paused') {
    return (
      <Page className="paper-grid">
        <PlayerTopBar />
        <Screen className="flex items-center">
          <Container size="narrow">
            <Stage className="min-h-[260px]">
              <h1 className="font-display text-3xl font-extrabold tracking-[-0.045em]">Game paused</h1>
              <p className="mt-2 text-sm text-muted">
                The host connection dropped. We are holding your spot until they return.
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
        <PlayerTopBar />
        <Screen>
          <Container size="narrow">
            <RevealView role="player" />
          </Container>
        </Screen>
      </Page>
    );
  }

  if (state.phase === 'question') return <PlayerQuestionView />;

  return <PlayerLoading title="Waiting for the next round…" />;
}
