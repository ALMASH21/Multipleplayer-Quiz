import {
  CheckCircle2,
  MinusCircle,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { AnswerCount } from '../components/AnswerCount';
import { Card, Stage } from '../components/Card';
import { LeaderboardList } from '../components/LeaderboardList';
import { OptionButton } from '../components/OptionButton';
import { useGame } from '../game/GameContext';
import { useLocalCountdown } from '../game/useServerTimer';
import { formatScore, ordinal, pluralize } from '../lib/format';

function LeaderboardSkeleton() {
  return (
    <div className="space-y-1.5" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((item) => (
        <div key={item} className="flex min-h-14 items-center gap-3 rounded-[14px] border-2 border-ink/10 bg-surface px-3">
          <div className="skeleton h-8 w-8 rounded-full" />
          <div className="skeleton h-8 w-8 rounded-[9px]" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="skeleton h-3 w-2/5 rounded-full" />
            <div className="skeleton h-2.5 w-1/4 rounded-full" />
          </div>
          <div className="skeleton h-5 w-14 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function NextUp({ questionIndex, questionCount }) {
  const { secondsLeft, barRef } = useLocalCountdown(3000, questionIndex);
  const isLast = questionIndex + 1 >= questionCount;

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">
          {isLast ? 'Final scores' : 'Next question'}
        </p>
        <p className="font-display text-sm font-extrabold tabular-nums">{secondsLeft}s</p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full border-2 border-ink bg-paper-deep">
        <div
          ref={barRef}
          className="h-full origin-left rounded-full bg-violet"
          style={{ transform: 'scaleX(1)' }}
        />
      </div>
      <p className="mt-2 text-xs font-medium text-muted">
        {isLast ? 'The podium is being prepared.' : 'The server moves everyone on automatically.'}
      </p>
    </div>
  );
}

export default function RevealView({ role }) {
  const { state } = useGame();
  const question = state.question;
  const reveal = state.reveal;
  const result = state.lastResult;
  const isPlayer = role === 'player';
  const leaderboardReady = state.leaderboard.length > 0;

  if (!question || !reveal) {
    return (
      <Stage>
        <div className="flex items-center gap-3">
          <Sparkles className="h-6 w-6" aria-hidden="true" />
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.04em]">Answer reveal</h1>
        </div>
        <p className="mt-2 text-sm text-muted">
          The next question is coming up. Reconnecting the reveal details…
        </p>
        <div className="mt-5">
          {leaderboardReady ? (
            <LeaderboardList
              entries={state.leaderboard}
              ownNickname={state.nickname}
              limit={5}
              dense
            />
          ) : <LeaderboardSkeleton />}
        </div>
      </Stage>
    );
  }

  const correctText = question.options[reveal.correctIndex];
  const noAnswer = result?.answerIndex === null || result?.answerIndex === undefined;
  const correct = Boolean(result?.correct);
  const optionCounts = Array.isArray(reveal.optionCounts) ? reveal.optionCounts : null;
  const totalAnswers = optionCounts ? optionCounts.reduce((sum, count) => sum + count, 0) : 0;
  const optionColors = ['bg-coral', 'bg-sky', 'bg-lime', 'bg-violet'];
  const resultTone = !result
    ? 'bg-paper-deep'
    : noAnswer
      ? 'bg-amber'
      : correct
        ? 'bg-lime'
        : 'bg-coral';

  return (
    <Stage className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted">
          Question {question.questionIndex + 1} of {question.questionCount} · Reveal
        </p>
        <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-surface px-3 py-1 text-xs font-bold">
          <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
          Correct answer
        </span>
      </div>

      {isPlayer ? (
        <div
          className={`mt-4 rounded-card border-2 border-ink p-5 shadow-hard sm:p-6 ${resultTone}`}
          aria-live="polite"
        >
          <div className="flex items-start gap-3">
            {!result ? (
              <Sparkles className="mt-0.5 h-8 w-8 shrink-0" aria-hidden="true" />
            ) : noAnswer ? (
              <MinusCircle className="mt-0.5 h-8 w-8 shrink-0" aria-hidden="true" />
            ) : correct ? (
              <CheckCircle2 className="mt-0.5 h-8 w-8 shrink-0" aria-hidden="true" />
            ) : (
              <XCircle className="mt-0.5 h-8 w-8 shrink-0" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-3xl font-extrabold leading-none tracking-[-0.05em] sm:text-4xl">
                {!result
                  ? 'Welcome back'
                  : noAnswer
                    ? 'No answer this round'
                    : correct
                      ? 'Nailed it!'
                      : 'Not this time'}
              </h1>
              <p className="mt-1.5 text-sm font-medium leading-snug text-ink/70">
                {!result
                  ? 'You reconnected during the reveal. Here is the correct answer and the live standings.'
                  : noAnswer
                    ? 'You did not lock in an answer before the timer ran out.'
                    : correct
                      ? 'The correct answer is highlighted below.'
                      : 'The correct answer is highlighted below — check where you landed.'}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-[12px] border-2 border-ink bg-surface/75 px-2 py-2.5">
              <p className="font-display text-xl font-extrabold tabular-nums">
                {result?.points === null || result?.points === undefined
                  ? '—'
                  : `+${formatScore(result.points)}`}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/55">Points</p>
            </div>
            <div className="rounded-[12px] border-2 border-ink bg-surface/75 px-2 py-2.5">
              <p className="font-display text-xl font-extrabold tabular-nums">
                {result ? formatScore(result.totalScore) : '—'}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/55">Total</p>
            </div>
            <div className="rounded-[12px] border-2 border-ink bg-surface/75 px-2 py-2.5">
              <p className="font-display text-xl font-extrabold tabular-nums">
                {result ? ordinal(result.rank) : '—'}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/55">Rank</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-card border-2 border-ink bg-lime p-5 shadow-hard sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink/60">Correct answer</p>
          <p className="mt-1 font-display text-2xl font-extrabold leading-tight tracking-[-0.04em] sm:text-3xl">
            {correctText}
          </p>
        </div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Answer review</h2>
          <div className="mt-2 grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
            {question.options.map((option, index) => {
              const isCorrect = index === reveal.correctIndex;
              const isWrongPick = isPlayer
                && result?.answerIndex === index
                && !isCorrect;
              return (
                <OptionButton
                  key={index}
                  index={index}
                  text={option}
                  disabled
                  state={isCorrect ? 'correct' : isWrongPick ? 'wrong' : 'dimmed'}
                />
              );
            })}
          </div>
          {isPlayer && result && (
            <p className="mt-2 text-xs font-medium text-muted">
              Your pick is outlined in {correct ? 'green' : 'red'}. The correct answer is always marked.
            </p>
          )}

          {!isPlayer && optionCounts && (
            <div className="mt-4 rounded-card border-2 border-ink bg-surface p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Answer split</h2>
                <span className="text-xs font-bold text-muted">{totalAnswers} answers</span>
              </div>
              <div className="mt-3 space-y-2">
                {question.options.map((option, index) => {
                  const count = optionCounts[index] ?? 0;
                  const ratio = totalAnswers > 0 ? count / totalAnswers : 0;
                  const isCorrect = index === reveal.correctIndex;
                  return (
                    <div key={index} className="flex items-center gap-2 text-xs font-semibold">
                      <span className="w-5 shrink-0 text-center font-display text-sm font-extrabold">
                        {String.fromCharCode(65 + index)}
                      </span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full border-2 border-ink bg-paper-deep">
                        <div
                          className={`h-full origin-left rounded-full ${isCorrect ? 'bg-success' : optionColors[index]}`}
                          style={{ transform: `scaleX(${ratio})` }}
                        />
                      </div>
                      <span className="w-8 text-right tabular-nums">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Live standings</h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted">
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              Top 5
            </span>
          </div>
          <div className="mt-2">
            {leaderboardReady ? (
              <LeaderboardList
                entries={state.leaderboard}
                ownNickname={state.nickname}
                limit={5}
                dense
              />
            ) : <LeaderboardSkeleton />}
          </div>

          {!isPlayer && (
            <div className="mt-3">
              <AnswerCount
                answered={state.answerCount?.answeredCount ?? 0}
                total={state.answerCount?.playerCount ?? state.playerCount}
              />
            </div>
          )}

          <Card padding="sm" className="mt-3">
            <NextUp questionIndex={question.questionIndex} questionCount={question.questionCount} />
          </Card>
        </div>
      </div>

      {isPlayer && (
        <p className="mt-4 text-center text-xs font-medium text-muted">
          {state.leaderboard.length > 0
            ? `${pluralize(state.leaderboard.length, 'player')} ranked so far.`
            : 'Waiting for the server to rank players…'}
        </p>
      )}
    </Stage>
  );
}
