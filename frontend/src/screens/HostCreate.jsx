import {
  ArrowRight,
  Check,
  Clock3,
  ListChecks,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Card, Stage } from '../components/Card';
import { Input } from '../components/Input';
import { Spinner } from '../components/Spinner';
import { Textarea } from '../components/Textarea';
import { Container, Page, Screen, TopBar } from '../components/Shell';
import { useGame } from '../game/GameContext';
import { clampInt, validateQuestion, validateQuestionCount, validateTimePerQuestion, validateTopic } from '../lib/validation';

const QUESTION_PRESETS = [5, 8, 10, 15];
const TIME_PRESETS = [10, 15, 20, 30];
const OPTION_COLORS = ['bg-coral', 'bg-sky', 'bg-lime', 'bg-violet'];
const LETTERS = ['A', 'B', 'C', 'D'];

function Stepper({ value, onChange, min, max, step = 1, label }) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label={`Decrease ${label}`}
        onClick={() => onChange(clampInt(value - step, min, max))}
        disabled={value <= min}
        className="press grid h-11 w-11 place-items-center rounded-[12px] border-2 border-ink bg-surface shadow-hard-sm disabled:opacity-40"
      >
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>
      <span className="min-w-14 text-center font-display text-2xl font-extrabold tabular-nums tracking-[-0.04em]">
        {value}
      </span>
      <button
        type="button"
        aria-label={`Increase ${label}`}
        onClick={() => onChange(clampInt(value + step, min, max))}
        disabled={value >= max}
        className="press grid h-11 w-11 place-items-center rounded-[12px] border-2 border-ink bg-surface shadow-hard-sm disabled:opacity-40"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function QuestionSkeleton() {
  return (
    <div className="rounded-card border-2 border-ink bg-surface p-5" aria-hidden="true">
      <div className="skeleton h-3 w-24 rounded-full" />
      <div className="skeleton mt-4 h-6 w-11/12 rounded-lg" />
      <div className="skeleton mt-2 h-6 w-2/3 rounded-lg" />
      <div className="mt-5 grid grid-cols-2 gap-2">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="skeleton h-12 rounded-[12px]" />
        ))}
      </div>
    </div>
  );
}

export default function HostCreate() {
  const [topic, setTopic] = useState('');
  const [questionCount, setQuestionCount] = useState(8);
  const [timePerQuestion, setTimePerQuestion] = useState(20);
  const [errors, setErrors] = useState({});
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState(null);
  const [created, setCreated] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [editingIndex, setEditingIndex] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [editError, setEditError] = useState(null);
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState(null);
  const previewRef = useRef(null);
  const { createRoom, openHostRoom } = useGame();
  const navigate = useNavigate();

  const editsDirty = Boolean(
    created && JSON.stringify(questions) !== JSON.stringify(created.questions),
  );

  useEffect(() => {
    if (!created) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    previewRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, [created]);

  async function handleGenerate(event) {
    event.preventDefault();
    const nextErrors = {
      topic: validateTopic(topic),
      count: validateQuestionCount(questionCount),
      time: validateTimePerQuestion(timePerQuestion),
    };
    setErrors(nextErrors);
    setGenerateError(null);
    if (nextErrors.topic || nextErrors.count || nextErrors.time) return;

    setGenerating(true);
    try {
      const room = await createRoom({
        topic: topic.trim(),
        questionCount,
        timePerQuestion,
      });
      setCreated(room);
      setQuestions(room.questions.map((question) => ({
        ...question,
        options: [...question.options],
      })));
    } catch (error) {
      setGenerateError(error?.message || 'Question generation failed. Try again.');
    } finally {
      setGenerating(false);
    }
  }

  function startOver() {
    const ok = window.confirm(
      'Start over? The generated room is already reserved on the server, so a new generation creates a new room.',
    );
    if (!ok) return;
    setCreated(null);
    setQuestions([]);
    setEditingIndex(null);
    setEditDraft(null);
    setOpenError(null);
  }

  function beginEdit(index) {
    setEditingIndex(index);
    setEditDraft({
      ...questions[index],
      options: [...questions[index].options],
    });
    setEditError(null);
  }

  function cancelEdit() {
    setEditingIndex(null);
    setEditDraft(null);
    setEditError(null);
  }

  function saveEdit() {
    if (!editDraft) return;
    const message = validateQuestion(editDraft);
    if (message) {
      setEditError(message);
      return;
    }
    setQuestions((current) => current.map((question, index) => (
      index === editingIndex ? editDraft : question
    )));
    setEditingIndex(null);
    setEditDraft(null);
    setEditError(null);
  }

  async function openLobby() {
    if (!created) return;
    for (let index = 0; index < questions.length; index += 1) {
      const message = validateQuestion(questions[index]);
      if (message) {
        setOpenError(`Question ${index + 1}: ${message}`);
        return;
      }
    }

    setOpening(true);
    setOpenError(null);
    try {
      await openHostRoom(created, questions, timePerQuestion);
      navigate('/host/lobby', { replace: true });
    } catch (error) {
      setOpenError(error?.message || 'Could not open the host lobby. Try again.');
    } finally {
      setOpening(false);
    }
  }

  return (
    <Page className="paper-grid">
      <TopBar
        backTo="/"
        right={(
          <Link
            to="/play"
            className="press inline-flex min-h-10 items-center gap-2 rounded-full border-2 border-ink bg-violet px-3.5 text-sm font-bold text-ink shadow-hard-sm"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            Join instead
          </Link>
        )}
      />

      <Screen>
        <Container>
          <div className="mx-auto max-w-3xl">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted">Host setup</p>
                <h1 className="mt-1 font-display text-4xl font-extrabold tracking-[-0.05em] sm:text-5xl">
                  {created ? 'Preview your quiz.' : 'Build a quiz in one prompt.'}
                </h1>
              </div>
              <div className="hidden items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-muted sm:flex">
                <span className={created ? 'text-success' : 'text-ink'}>01 Setup</span>
                <span aria-hidden="true">→</span>
                <span className={created ? 'text-ink' : ''}>02 Preview</span>
                <span aria-hidden="true">→</span>
                <span>03 Lobby</span>
              </div>
            </div>

            {!created ? (
              <Stage className="mt-6">
                <form onSubmit={handleGenerate} noValidate>
                  <div className="grid gap-7 lg:grid-cols-[1fr_0.8fr]">
                    <div className="space-y-6">
                      <div>
                        <Input
                          label="What should the quiz be about?"
                          value={topic}
                          onChange={(event) => {
                            setTopic(event.target.value);
                            setErrors((current) => ({ ...current, topic: null }));
                          }}
                          placeholder="e.g. Space exploration, 90s cartoons, world capitals"
                          maxLength={120}
                          autoFocus
                          error={errors.topic}
                          hint="Be specific. The AI uses this topic for every question."
                          leftSlot={<Sparkles className="h-5 w-5" aria-hidden="true" />}
                        />
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {['Space exploration', 'World capitals', '90s cartoons'].map((example) => (
                            <button
                              key={example}
                              type="button"
                              onClick={() => {
                                setTopic(example);
                                setErrors((current) => ({ ...current, topic: null }));
                              }}
                              className="rounded-full border border-ink/20 bg-paper px-2.5 py-1 text-xs font-semibold text-muted hover:border-ink hover:text-ink"
                            >
                              {example}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="flex items-center gap-2 text-sm font-bold">
                              <ListChecks className="h-4 w-4" aria-hidden="true" />
                              Number of questions
                            </p>
                            <p className="mt-0.5 text-xs text-muted">1–50 questions.</p>
                          </div>
                          <Stepper
                            value={questionCount}
                            onChange={(value) => {
                              setQuestionCount(value);
                              setErrors((current) => ({ ...current, count: null }));
                            }}
                            min={1}
                            max={50}
                            label="question count"
                          />
                        </div>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {QUESTION_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setQuestionCount(preset)}
                              className={`min-h-9 rounded-full border-2 px-3 text-xs font-bold ${
                                questionCount === preset
                                  ? 'border-ink bg-ink text-paper'
                                  : 'border-ink/20 bg-paper text-muted hover:border-ink hover:text-ink'
                              }`}
                            >
                              {preset} questions
                            </button>
                          ))}
                        </div>
                        {errors.count && <p className="mt-2 text-sm font-semibold text-danger">{errors.count}</p>}
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="flex items-center gap-2 text-sm font-bold">
                              <Clock3 className="h-4 w-4" aria-hidden="true" />
                              Time per question
                            </p>
                            <p className="mt-0.5 text-xs text-muted">5–120 seconds.</p>
                          </div>
                          <Stepper
                            value={timePerQuestion}
                            onChange={(value) => {
                              setTimePerQuestion(value);
                              setErrors((current) => ({ ...current, time: null }));
                            }}
                            min={5}
                            max={120}
                            step={5}
                            label="seconds per question"
                          />
                        </div>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {TIME_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setTimePerQuestion(preset)}
                              className={`min-h-9 rounded-full border-2 px-3 text-xs font-bold ${
                                timePerQuestion === preset
                                  ? 'border-ink bg-ink text-paper'
                                  : 'border-ink/20 bg-paper text-muted hover:border-ink hover:text-ink'
                              }`}
                            >
                              {preset} seconds
                            </button>
                          ))}
                        </div>
                        {errors.time && <p className="mt-2 text-sm font-semibold text-danger">{errors.time}</p>}
                      </div>
                    </div>

                    <div className="flex flex-col justify-between rounded-card border-2 border-ink bg-paper p-5">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">What happens next</p>
                        <ol className="mt-4 space-y-3 text-sm font-medium leading-snug text-ink/80">
                          <li className="flex gap-2.5">
                            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-ink bg-lime font-display text-[11px] font-extrabold">1</span>
                            The backend AI writes the full question set.
                          </li>
                          <li className="flex gap-2.5">
                            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-ink bg-sky font-display text-[11px] font-extrabold">2</span>
                            You preview and edit every question.
                          </li>
                          <li className="flex gap-2.5">
                            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-ink bg-violet font-display text-[11px] font-extrabold">3</span>
                            Open the lobby and share the room code.
                          </li>
                        </ol>
                      </div>
                      <p className="mt-5 text-xs leading-relaxed text-muted">
                        Generation can take 10–30 seconds. Keep this tab open while the AI works.
                      </p>
                    </div>
                  </div>

                  {generateError && (
                    <Alert tone="error" className="mt-6" title="Generation failed">
                      {generateError}
                    </Alert>
                  )}

                  <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Button
                      type="submit"
                      size="lg"
                      loading={generating}
                      icon={<Sparkles className="h-5 w-5" aria-hidden="true" />}
                      className="sm:flex-1"
                    >
                      {generating ? 'Writing your questions…' : 'Generate with AI'}
                    </Button>
                    <p className="text-center text-xs font-medium text-muted sm:max-w-[180px] sm:text-left">
                      {generating
                        ? 'The backend is calling its LLM. This is the slow part.'
                        : 'Questions are generated live — no hardcoded quiz bank.'}
                    </p>
                  </div>
                </form>

                {generating && (
                  <div className="mt-8 space-y-3" aria-busy="true" aria-live="polite">
                    <div className="flex items-center gap-2 text-sm font-bold text-muted">
                      <Spinner className="h-4 w-4" label="Generating questions" />
                      Drafting {questionCount} questions…
                    </div>
                    <QuestionSkeleton />
                    <QuestionSkeleton />
                  </div>
                )}
              </Stage>
            ) : (
              <div ref={previewRef} className="mt-6 scroll-mt-24">
                <Card padding="md" className="bg-lime">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink/60">Room reserved</p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 font-display text-2xl font-extrabold tracking-[-0.04em]">
                        <span className="rounded-[10px] border-2 border-ink bg-surface px-2.5 py-1 font-display tracking-[0.14em]">
                          {created.roomCode}
                        </span>
                        <span className="text-base font-bold text-ink/70">{created.topic}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs font-bold">
                      <span className="rounded-full border-2 border-ink bg-surface px-3 py-1.5">
                        {questions.length} questions
                      </span>
                      <span className="rounded-full border-2 border-ink bg-surface px-3 py-1.5">
                        {timePerQuestion}s each
                      </span>
                      {editsDirty && (
                        <span className="rounded-full border-2 border-ink bg-amber px-3 py-1.5">
                          Unsaved edits
                        </span>
                      )}
                    </div>
                  </div>
                </Card>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-2xl font-extrabold tracking-[-0.04em]">
                    Preview and edit
                  </h2>
                  <button
                    type="button"
                    onClick={startOver}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-ink/25 px-3 text-xs font-bold text-muted hover:border-ink hover:text-ink"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Start over
                  </button>
                </div>

                <div className="mt-3 overflow-hidden rounded-stage border-2 border-ink bg-surface shadow-hard">
                  {questions.map((question, index) => {
                    const isEditing = editingIndex === index;

                    return (
                      <div
                        key={`${index}-${question.text.slice(0, 12)}`}
                        className={index > 0 ? 'border-t-2 border-ink/10 p-5 sm:p-6' : 'p-5 sm:p-6'}
                      >
                        {isEditing && editDraft ? (
                          <div>
                            <div className="flex items-center justify-between gap-3">
                              <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">
                                Editing question {index + 1}
                              </p>
                              <button
                                type="button"
                                onClick={cancelEdit}
                                aria-label="Cancel editing"
                                className="grid h-8 w-8 place-items-center rounded-full border-2 border-ink bg-paper"
                              >
                                <X className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>

                            <Textarea
                              label="Question"
                              value={editDraft.text}
                              onChange={(event) => setEditDraft((current) => (
                                current ? { ...current, text: event.target.value } : current
                              ))}
                              rows={2}
                              maxLength={1000}
                              containerClassName="mt-3"
                            />

                            <div className="mt-3 grid gap-2 sm:grid-cols-2">
                              {editDraft.options.map((option, optionIndex) => (
                                <div key={optionIndex} className="flex items-start gap-2">
                                  <button
                                    type="button"
                                    role="radio"
                                    aria-checked={editDraft.correctIndex === optionIndex}
                                    aria-label={`Mark option ${LETTERS[optionIndex]} correct`}
                                    onClick={() => setEditDraft((current) => (
                                      current ? { ...current, correctIndex: optionIndex } : current
                                    ))}
                                    className={`mt-2 grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-ink font-display text-xs font-extrabold ${
                                      editDraft.correctIndex === optionIndex ? 'bg-success text-paper' : 'bg-surface'
                                    }`}
                                  >
                                    {editDraft.correctIndex === optionIndex
                                      ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                                      : LETTERS[optionIndex]}
                                  </button>
                                  <Input
                                    aria-label={`Option ${LETTERS[optionIndex]}`}
                                    value={option}
                                    onChange={(event) => setEditDraft((current) => {
                                      if (!current) return current;
                                      const options = current.options.map((value, i) => (
                                        i === optionIndex ? event.target.value : value
                                      ));
                                      return { ...current, options };
                                    })}
                                    maxLength={500}
                                    containerClassName="flex-1"
                                  />
                                </div>
                              ))}
                            </div>

                            {editError && (
                              <p role="alert" className="mt-3 text-sm font-semibold text-danger">{editError}</p>
                            )}

                            <div className="mt-4 flex flex-wrap items-center gap-2">
                              <Button size="sm" onClick={saveEdit} icon={<Check className="h-4 w-4" aria-hidden="true" />}>
                                Save question
                              </Button>
                              <Button size="sm" variant="ghost" onClick={cancelEdit}>
                                Cancel
                              </Button>
                              <p className="text-xs text-muted">Tap a letter to mark the correct answer.</p>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex min-w-0 items-start gap-3">
                                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper font-display text-xs font-extrabold">
                                  {index + 1}
                                </span>
                                <p className="min-w-0 pt-0.5 text-base font-bold leading-snug anywhere">
                                  {question.text}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => beginEdit(index)}
                                className="press inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border-2 border-ink bg-surface px-3 text-xs font-bold shadow-hard-sm"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                Edit
                              </button>
                            </div>

                            <div className="mt-3 grid gap-1.5 pl-11 sm:grid-cols-2">
                              {question.options.map((option, optionIndex) => {
                                const correct = question.correctIndex === optionIndex;
                                return (
                                  <div
                                    key={optionIndex}
                                    className={`flex items-start gap-2 rounded-[10px] border px-2.5 py-1.5 text-sm ${
                                      correct
                                        ? 'border-ink bg-lime/50 font-semibold'
                                        : 'border-ink/10 bg-paper/60 text-ink/75'
                                    }`}
                                  >
                                    <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${correct ? 'bg-ink text-paper' : `text-ink ${OPTION_COLORS[optionIndex]}`}`}>
                                      {correct ? <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" /> : LETTERS[optionIndex]}
                                    </span>
                                    <span className="min-w-0 leading-snug anywhere">{option}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {openError && (
                  <Alert tone="error" className="mt-5" title="Could not open the lobby">
                    {openError}
                  </Alert>
                )}

                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs font-medium leading-relaxed text-muted sm:max-w-sm">
                    {editsDirty
                      ? 'Your edits are sent to the backend when you open the lobby.'
                      : 'Everything looks good. Open the lobby when you are ready to share the code.'}
                  </p>
                  <Button
                    size="lg"
                    onClick={() => void openLobby()}
                    loading={opening}
                    icon={<ArrowRight className="h-5 w-5" aria-hidden="true" />}
                    className="sm:min-w-[220px]"
                  >
                    {opening ? 'Opening lobby…' : 'Open host lobby'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Container>
      </Screen>
    </Page>
  );
}
