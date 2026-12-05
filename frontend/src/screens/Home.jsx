import { ArrowUpRight, Clock3, Crown, Sparkles, Trophy, Users, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LogoMark } from '../components/Logo';
import { Container, FooterNote, Page, Screen, TopBar } from '../components/Shell';

const OPTION_COLORS = ['bg-coral', 'bg-sky', 'bg-lime', 'bg-violet'];
const LETTERS = ['A', 'B', 'C', 'D'];

export default function Home() {
  return (
    <Page className="paper-grid">
      <TopBar
        right={(
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-lime px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-ink shadow-hard-sm">
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            Live multiplayer
          </span>
        )}
      />

      <Screen className="flex items-center">
        <Container>
          <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-surface px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-ink shadow-hard-sm">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                AI-generated quizzes
              </span>

              <h1 className="text-hero mt-6">
                Quiz night,
                <br />
                but everyone&apos;s in.
              </h1>

              <p className="mt-5 max-w-xl text-base font-medium leading-relaxed text-muted sm:text-lg">
                Generate a quiz with AI, share one room code, and play together in real time.
                Host on the big screen. Everyone else plays from their phone.
              </p>

              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                <Link
                  to="/host"
                  className="press group flex min-h-[220px] flex-col justify-between rounded-stage border-2 border-ink bg-lime p-6 shadow-hard-lg transition-transform hover:-translate-y-1"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span className="grid h-12 w-12 place-items-center rounded-[14px] border-2 border-ink bg-surface shadow-hard-sm">
                      <Crown className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <ArrowUpRight className="h-6 w-6 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="font-display text-3xl font-extrabold tracking-[-0.045em]">Host a quiz</h2>
                    <p className="mt-1.5 text-sm font-medium leading-snug text-ink/70">
                      Generate questions, edit them, and run the show.
                    </p>
                  </div>
                </Link>

                <Link
                  to="/play"
                  className="press group flex min-h-[220px] flex-col justify-between rounded-stage border-2 border-ink bg-violet p-6 shadow-hard-lg transition-transform hover:-translate-y-1"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span className="grid h-12 w-12 place-items-center rounded-[14px] border-2 border-ink bg-surface shadow-hard-sm">
                      <Users className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <ArrowUpRight className="h-6 w-6 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="font-display text-3xl font-extrabold tracking-[-0.045em]">Join a quiz</h2>
                    <p className="mt-1.5 text-sm font-medium leading-snug text-ink/70">
                      Got a code? Pick a name and jump in.
                    </p>
                  </div>
                </Link>
              </div>

              <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 className="h-4 w-4" aria-hidden="true" />
                  No signup
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4" aria-hidden="true" />
                  100+ players
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                  Live leaderboard
                </span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-md lg:max-w-none" aria-hidden="true">
              <div className="absolute -left-4 -top-5 h-16 w-16 rotate-[-8deg] rounded-[18px] border-2 border-ink bg-amber shadow-hard" />
              <div className="absolute -bottom-5 -right-3 h-20 w-20 rotate-[7deg] rounded-full border-2 border-ink bg-sky shadow-hard" />

              <div className="relative rounded-stage border-2 border-ink bg-surface p-5 shadow-hard-lg sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <LogoMark className="h-8 w-8" />
                    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">
                      Question 4 of 10
                    </span>
                  </div>
                  <span className="rounded-full border-2 border-ink bg-amber px-3 py-1 font-display text-sm font-extrabold tabular-nums">
                    12s
                  </span>
                </div>

                <div className="mt-6 flex min-h-[128px] items-center justify-center rounded-[20px] border-2 border-ink bg-paper-deep p-5 text-center sm:min-h-[156px]">
                  <span className="font-display text-7xl font-extrabold tracking-[-0.08em] text-ink/25 sm:text-8xl">
                    ?
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  {OPTION_COLORS.map((color, index) => (
                    <div
                      key={color}
                      className={`flex min-h-[58px] items-center gap-2 rounded-[14px] border-2 border-ink ${color} px-3 shadow-hard-sm`}
                    >
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-ink bg-surface/80 font-display text-xs font-extrabold">
                        {LETTERS[index]}
                      </span>
                      <span className="h-2 w-full max-w-[76px] rounded-full bg-ink/20" />
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex items-center justify-between gap-3">
                  <div className="flex -space-x-2">
                    {['bg-lime', 'bg-coral', 'bg-sky'].map((color) => (
                      <span key={color} className={`h-8 w-8 rounded-full border-2 border-ink ${color}`} />
                    ))}
                  </div>
                  <span className="rounded-full border-2 border-ink bg-paper px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em]">
                    Room code ready
                  </span>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </Screen>

      <FooterNote>
        One code. No app. Built for phones first — and big screens when it counts.
      </FooterNote>
    </Page>
  );
}
