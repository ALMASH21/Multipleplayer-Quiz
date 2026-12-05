import {
  ArrowRight,
  Check,
  Hash,
  RefreshCw,
  Server,
  User,
  Users,
  WifiOff,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { LogoMark } from '../components/Logo';
import { Container, Page, Screen, TopBar } from '../components/Shell';
import { useGame } from '../game/GameContext';
import { checkHealth } from '../lib/api';
import { SERVER_URL } from '../lib/config';
import {
  normalizeRoomCode,
  validateNickname,
  validateRoomCode,
} from '../lib/validation';

function mapJoinError(error, setters) {
  const code = error?.code;
  const message = error?.message || 'Could not join that room.';

  if (code === 'NICKNAME_TAKEN') {
    setters.setNicknameError(message);
    return;
  }
  if (code === 'ROOM_NOT_FOUND') {
    setters.setCodeError('We could not find a room with that code. Check it and try again.');
    return;
  }
  if (code === 'ROOM_ALREADY_STARTED') {
    setters.setCodeError('That quiz already started. Ask the host for a new room.');
    return;
  }
  if (code === 'RATE_LIMITED') {
    setters.setFormError('Too many attempts. Wait a few seconds, then try again.');
    return;
  }
  if (code === 'CONNECTION_FAILED' || code === 'CONNECTION_TIMEOUT' || code === 'TIMEOUT') {
    setters.setFormError('Could not reach the game server. Check the server URL and try again.');
    return;
  }
  setters.setFormError(message);
}

export default function Join() {
  const [params] = useSearchParams();
  const [code, setCode] = useState(() => normalizeRoomCode(params.get('code') || ''));
  const [nickname, setNickname] = useState('');
  const [codeError, setCodeError] = useState(null);
  const [nicknameError, setNicknameError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [health, setHealth] = useState('checking');
  const { joinRoom } = useGame();
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    checkHealth().then((ok) => {
      if (alive) setHealth(ok ? 'ready' : 'down');
    });
    return () => {
      alive = false;
    };
  }, []);

  async function refreshHealth() {
    setHealth('checking');
    const ok = await checkHealth();
    setHealth(ok ? 'ready' : 'down');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const normalized = normalizeRoomCode(code);
    const nextCodeError = validateRoomCode(normalized);
    const nextNicknameError = validateNickname(nickname);

    setCodeError(nextCodeError);
    setNicknameError(nextNicknameError);
    setFormError(null);
    if (nextCodeError || nextNicknameError) return;

    setSubmitting(true);
    try {
      await joinRoom(normalized, nickname.trim());
      navigate('/play/lobby', { replace: true });
    } catch (error) {
      mapJoinError(error, { setCodeError, setNicknameError, setFormError });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Page className="paper-grid">
      <TopBar
        right={(
          <Link
            to="/host"
            className="press inline-flex min-h-10 items-center gap-2 rounded-full border-2 border-ink bg-lime px-3.5 text-sm font-bold text-ink shadow-hard-sm"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            Host instead
          </Link>
        )}
      />

      <Screen className="flex items-center">
        <Container>
          <div className="grid items-start gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:gap-12">
            <div className="mx-auto w-full max-w-md lg:mx-0 lg:pt-6">
              <LogoMark className="h-14 w-14 rounded-[16px]" />
              <h1 className="mt-6 font-display text-4xl font-extrabold tracking-[-0.05em] sm:text-5xl">
                Jump into the room.
              </h1>
              <p className="mt-3 text-base leading-relaxed text-muted">
                Type the six-character code from the host, pick a nickname, and you&apos;re in.
                No account, no download.
              </p>

              <div className="mt-6 space-y-3">
                {[
                  'Get the room code from the host screen.',
                  'Pick a nickname the leaderboard can show.',
                  'Answer fast. Speed earns bonus points.',
                ].map((step, index) => (
                  <div key={step} className="flex items-start gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-ink bg-surface font-display text-xs font-extrabold">
                      {index + 1}
                    </span>
                    <p className="pt-0.5 text-sm font-medium leading-snug text-ink/80">{step}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex items-center gap-2 text-xs font-semibold text-muted">
                {health === 'ready' && (
                  <>
                    <span className="h-2.5 w-2.5 rounded-full bg-success" />
                    <Server className="h-3.5 w-3.5" aria-hidden="true" />
                    Server ready
                  </>
                )}
                {health === 'down' && (
                  <>
                    <WifiOff className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                    Server unreachable
                    <button
                      type="button"
                      onClick={() => void refreshHealth()}
                      className="inline-flex items-center gap-1 font-bold text-ink underline underline-offset-2"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      Retry
                    </button>
                  </>
                )}
                {health === 'checking' && (
                  <>
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber" />
                    Checking server…
                  </>
                )}
              </div>
              <p className="mt-1 break-all text-[11px] text-muted/80">{SERVER_URL}</p>
            </div>

            <Card padding="lg" className="mx-auto w-full max-w-lg">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-extrabold tracking-[-0.04em]">
                  Join a quiz
                </h2>
                <span className="rounded-full border-2 border-ink bg-violet px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em]">
                  Player
                </span>
              </div>

              {formError && (
                <Alert tone="error" className="mt-5" title="Could not join">
                  {formError}
                </Alert>
              )}

              {health === 'down' && (
                <Alert tone="warning" className="mt-5" title="Server not responding">
                  The app will still try to connect when you join. If this keeps failing, start the backend.
                </Alert>
              )}

              <form className="mt-5 space-y-5" onSubmit={handleSubmit} noValidate>
                <Input
                  label="Room code"
                  value={code}
                  onChange={(event) => {
                    setCode(normalizeRoomCode(event.target.value));
                    setCodeError(null);
                    setFormError(null);
                  }}
                  onBlur={() => {
                    if (code) setCodeError(validateRoomCode(code));
                  }}
                  placeholder="ABC123"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={6}
                  inputMode="text"
                  error={codeError}
                  hint="Six letters or numbers. We uppercase it for you."
                  leftSlot={<Hash className="h-5 w-5" aria-hidden="true" />}
                  rightSlot={code.length === 6 && !codeError
                    ? <Check className="h-5 w-5 text-success" aria-hidden="true" />
                    : null}
                  className="font-display text-xl uppercase tracking-[0.28em]"
                />

                <Input
                  label="Nickname"
                  value={nickname}
                  onChange={(event) => {
                    setNickname(event.target.value);
                    setNicknameError(null);
                    setFormError(null);
                  }}
                  onBlur={() => {
                    if (nickname) setNicknameError(validateNickname(nickname));
                  }}
                  placeholder="e.g. Quizzy McBuzz"
                  autoComplete="nickname"
                  maxLength={24}
                  error={nicknameError}
                  hint="This is what everyone sees on the leaderboard. Max 24 characters."
                  leftSlot={<User className="h-5 w-5" aria-hidden="true" />}
                  rightSlot={<span className="text-xs font-bold tabular-nums text-muted">{nickname.length}/24</span>}
                />

                <Button
                  type="submit"
                  size="lg"
                  fullWidth
                  loading={submitting}
                  icon={<ArrowRight className="h-5 w-5" aria-hidden="true" />}
                >
                  {submitting ? 'Joining…' : 'Join the quiz'}
                </Button>
              </form>

              <p className="mt-4 text-center text-xs font-medium leading-relaxed text-muted">
                Hosting instead?{' '}
                <Link to="/host" className="font-bold text-ink underline underline-offset-2">
                  Create a quiz
                </Link>
              </p>
            </Card>
          </div>
        </Container>
      </Screen>
    </Page>
  );
}
