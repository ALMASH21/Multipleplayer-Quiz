import { AlertCircle, X } from 'lucide-react';
import { useGame } from '../game/GameContext';

export function ServerErrorBanner() {
  const { state, clearError } = useGame();
  if (!state.error) return null;

  return (
    <div
      role="alert"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-3 pb-[max(0.75rem,var(--safe-bottom))]"
    >
      <div className="pointer-events-auto flex w-full max-w-xl items-start gap-3 rounded-[16px] border-2 border-ink bg-coral px-4 py-3 text-ink shadow-hard">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold leading-snug">
            {state.error.code === 'PERSISTENCE_FAILED' ? 'Results could not be saved' : 'Something went wrong'}
          </p>
          <p className="mt-0.5 text-sm leading-snug text-ink/80">{state.error.message}</p>
        </div>
        <button
          type="button"
          onClick={clearError}
          aria-label="Dismiss error"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-ink bg-surface"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
