import { Component, type ReactNode } from 'react';
import { dayKey } from '../progress/dates.ts';
import { makeBackup } from '../progress/store.ts';
import { Button } from '../ui/Button.tsx';
import { shareFile } from '../ui/share.ts';

/** If a screen breaks: say so, keep the progress safe and offer a way back, instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="screen crash" role="alert">
        <h1>Something went wrong</h1>
        <p className="muted">Your progress is saved on this phone. Reload the app to carry on.</p>
        <Button block onClick={() => location.reload()}>
          Reload
        </Button>
        <Button
          block
          variant="outline"
          onClick={() => shareFile(`srpski-backup-${dayKey()}.json`, JSON.stringify(makeBackup(), null, 1), 'application/json')}
        >
          Save a backup
        </Button>
        <p className="small faint">{this.state.error.message}</p>
      </div>
    );
  }
}
