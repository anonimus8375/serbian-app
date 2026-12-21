import { useState } from 'react';
import { UpdateBanner } from './components/UpdateBanner.tsx';
import { DeviceCheck } from './components/DeviceCheck.tsx';

type Tab = 'learn' | 'review' | 'grammar' | 'me';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'learn', label: 'Learn', icon: '📚' },
  { id: 'review', label: 'Review', icon: '🔁' },
  { id: 'grammar', label: 'Grammar', icon: '📖' },
  { id: 'me', label: 'Me', icon: '👤' },
];

export function App() {
  const [tab, setTab] = useState<Tab>('learn');

  return (
    <div className="app">
      <UpdateBanner />
      <main className="screen">
        {tab === 'learn' && (
          <Placeholder title="Learn" text="The learning path (A1 to B2) arrives in phase 3." />
        )}
        {tab === 'review' && (
          <Placeholder title="Review" text="Spaced repetition reviews arrive in phase 3." />
        )}
        {tab === 'grammar' && (
          <Placeholder title="Grammar" text="Grammar cards arrive in phase 3." />
        )}
        {tab === 'me' && (
          <>
            <Placeholder title="Me" text="Streak, XP, stats and backup arrive in phase 3." />
            <DeviceCheck />
          </>
        )}
      </main>
      <nav className="tabbar" aria-label="Main">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={t.id === tab ? 'tab active' : 'tab'}
            onClick={() => setTab(t.id)}
            aria-current={t.id === tab ? 'page' : undefined}
          >
            <span className="tab-icon" aria-hidden="true">
              {t.icon}
            </span>
            <span className="tab-label">{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <section className="card">
      <h1>{title}</h1>
      <p className="muted">{text}</p>
    </section>
  );
}
