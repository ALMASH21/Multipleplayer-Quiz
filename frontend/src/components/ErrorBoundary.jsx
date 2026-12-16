import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from './Button';
import { Card } from './Card';
import { Container, Page, Screen } from './Shell';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
    this.handleReset = this.handleReset.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Unhandled UI error:', error, info);
  }

  handleReset() {
    this.setState({ error: null });
    window.location.assign('/');
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <Page className="paper-grid">
        <Screen className="flex items-center">
          <Container size="narrow">
            <Card padding="lg" className="text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border-2 border-ink bg-amber shadow-hard-sm">
                <AlertTriangle className="h-7 w-7" aria-hidden="true" />
              </span>
              <h1 className="mt-5 font-display text-3xl font-extrabold tracking-[-0.045em]">
                Something went sideways.
              </h1>
              <p className="mx-auto mt-3 max-w-sm text-sm font-medium leading-relaxed text-muted">
                The screen hit an unexpected error. Reload to start fresh — an in-progress
                game can be resumed from the room code.
              </p>
              <Button
                className="mt-6"
                size="lg"
                onClick={this.handleReset}
                icon={<RotateCcw className="h-5 w-5" aria-hidden="true" />}
              >
                Reload the app
              </Button>
            </Card>
          </Container>
        </Screen>
      </Page>
    );
  }
}

export { ErrorBoundary };
