import { useState } from 'react';
import { UpdateBanner } from './components/UpdateBanner.tsx';
import { Icon, type IconName } from './ui/Icon.tsx';
import { Toaster } from './ui/toast.tsx';
import { LearnScreen } from './screens/LearnScreen.tsx';
import { ReviewScreen } from './screens/ReviewScreen.tsx';
import { GrammarScreen } from './screens/GrammarScreen.tsx';
import { MeScreen } from './screens/MeScreen.tsx';
import { LessonScreen } from './screens/LessonScreen.tsx';
import { SAMPLE_GLOSSARY_EN, SAMPLE_GLOSSARY_SR, SAMPLE_LESSON, SAMPLE_PATH } from './demo/sample.ts';

const GLOSSARY = { sr: SAMPLE_GLOSSARY_SR, en: SAMPLE_GLOSSARY_EN };

type Tab = 'learn' | 'review' | 'grammar' | 'me';

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'learn', label: 'Learn', icon: 'home' },
  { id: 'review', label: 'Review', icon: 'review' },
  { id: 'grammar', label: 'Grammar', icon: 'book' },
  { id: 'me', label: 'Me', icon: 'user' },
];

export function App() {
  const [tab, setTab] = useState<Tab>('learn');
  // Design preview state (not saved): the real progress store arrives in phase 3.
  const [progress, setProgress] = useState({ done: 2, xp: 45, streak: 3 });
  const [lesson, setLesson] = useState<{ pathIndex: number | null } | null>(null);

  const finishLesson = (xp: number) => {
    setProgress((p) => ({
      ...p,
      xp: p.xp + xp,
      done: lesson?.pathIndex === p.done ? p.done + 1 : p.done,
    }));
    setLesson(null);
  };

  return (
    <div className="app">
      <UpdateBanner />
      <Toaster />

      <div key={tab} className="tab-page" inert={lesson !== null}>
        {tab === 'learn' && (
          <LearnScreen
            units={SAMPLE_PATH}
            done={progress.done}
            streak={progress.streak}
            xp={progress.xp}
            onStart={(i) => setLesson({ pathIndex: i })}
          />
        )}
        {tab === 'review' && <ReviewScreen onPractice={() => setLesson({ pathIndex: null })} />}
        {tab === 'grammar' && <GrammarScreen />}
        {tab === 'me' && <MeScreen streak={progress.streak} xp={progress.xp} lessonsDone={progress.done} />}
      </div>

      <nav className="tabbar" aria-label="Main" inert={lesson !== null}>
        {TABS.map((t) => (
          <button
            key={t.id}
            className={t.id === tab ? 'tab active' : 'tab'}
            onClick={() => setTab(t.id)}
            aria-current={t.id === tab ? 'page' : undefined}
          >
            <Icon name={t.icon} size={26} />
            <span className="tab-label">{t.label}</span>
          </button>
        ))}
      </nav>

      {lesson && (
        <LessonScreen exercises={SAMPLE_LESSON} glossary={GLOSSARY} onClose={() => setLesson(null)} onFinish={finishLesson} />
      )}
    </div>
  );
}
