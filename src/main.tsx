import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { initSpeech, onSpeechProblem } from './audio/voices.ts';
import { followOtherTabs, onSaveProblem, requestPersistence } from './progress/store.ts';
import { toast } from './ui/toast.tsx';
import './styles/tokens.css';
import './styles/base.css';
import './styles/ui.css';
import './styles/screens.css';
import './styles/lesson.css';
import './styles/exercises.css';

// iOS Safari only applies :active styles (the button "press") when a touch listener exists.
document.addEventListener('touchstart', () => {}, { passive: true });

// The path scrolls to the current lesson itself; the browser must not put it back elsewhere.
history.scrollRestoration = 'manual';

initSpeech();
requestPersistence();
followOtherTabs();
onSpeechProblem(toast);
onSaveProblem(() => toast('Your progress could not be saved: the storage is full or blocked.'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
