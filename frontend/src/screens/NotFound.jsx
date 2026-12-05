import { Compass, Home, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../components/Button';
import { Container, Page, Screen, TopBar } from '../components/Shell';

export default function NotFound() {
  return (
    <Page className="paper-grid">
      <TopBar />

      <Screen className="flex items-center">
        <Container size="narrow">
          <div className="rounded-stage border-2 border-ink bg-surface p-7 text-center shadow-hard-lg sm:p-10">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-[18px] border-2 border-ink bg-amber shadow-hard-sm">
              <Compass className="h-8 w-8" aria-hidden="true" />
            </span>

            <p className="mt-6 font-display text-7xl font-extrabold leading-none tracking-[-0.08em]">
              404
            </p>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.045em]">
              This page is off the board.
            </h1>
            <p className="mx-auto mt-3 max-w-sm text-sm font-medium leading-relaxed text-muted">
              The link may be wrong, or the page moved. Head back home, or jump straight into a quiz.
            </p>

            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Link to="/">
                <Button fullWidth icon={<Home className="h-4 w-4" aria-hidden="true" />}>
                  Back home
                </Button>
              </Link>
              <Link to="/play">
                <Button fullWidth variant="secondary" icon={<Play className="h-4 w-4" aria-hidden="true" />}>
                  Join a quiz
                </Button>
              </Link>
            </div>
          </div>
        </Container>
      </Screen>
    </Page>
  );
}
