import { useMemo, useState } from 'react';
import { UpdateBanner } from './components/UpdateBanner.tsx';
import { loadCourse, loadCyrillic } from './content/bundled.ts';
import type { Unit } from './content/schema.ts';
import { cyrillicSession } from './engine/cyrillicSession.ts';
import { currentUnit, pathNodes, reachedUnits, type PathNode } from './engine/path.ts';
import {
  checkpointSession,
  listeningSession,
  reviewSession,
  roundSession,
  testOutSession,
  unitReviewSession,
  type Session,
} from './engine/session.ts';
import { dayKey } from './progress/dates.ts';
import { stats } from './progress/progress.ts';
import { isWeak } from './progress/srs.ts';
import { getProgress, useProgress } from './progress/store.ts';
import { CyrillicCard, CyrillicScreen } from './screens/CyrillicScreen.tsx';
import { GrammarScreen } from './screens/GrammarScreen.tsx';
import { LearnScreen } from './screens/LearnScreen.tsx';
import { MeScreen } from './screens/MeScreen.tsx';
import { ReviewScreen } from './screens/ReviewScreen.tsx';
import { SessionScreen } from './screens/SessionScreen.tsx';
import { UnitGuide } from './screens/UnitGuide.tsx';
import { Button } from './ui/Button.tsx';
import { CourseProvider } from './ui/CourseContext.tsx';
import { Icon, type IconName } from './ui/Icon.tsx';
import { Toaster } from './ui/toast.tsx';

type Tab = 'learn' | 'review' | 'grammar' | 'me';

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'learn', label: 'Learn', icon: 'home' },
  { id: 'review', label: 'Review', icon: 'review' },
  { id: 'grammar', label: 'Grammar', icon: 'book' },
  { id: 'me', label: 'Me', icon: 'user' },
];

export function App() {
  const course = useMemo(loadCourse, []);
  const cyrillic = useMemo(loadCyrillic, []);
  const progress = useProgress();
  const [tab, setTab] = useState<Tab>('learn');
  const [session, setSession] = useState<Session | null>(null);
  const [guide, setGuide] = useState<Unit | null>(null);
  const [alphabet, setAlphabet] = useState(false);
  const [testOut, setTestOut] = useState<Unit | null>(null);

  const today = dayKey();
  const s = stats(progress, today);
  const nodes = pathNodes(course, progress);
  const level = currentUnit(course, progress)?.level ?? 'a1';
  // Optional, so it never blocks the path: open from the first B2 unit on.
  const cyrillicOpen = level === 'b2';
  const cyrillicCard = <CyrillicCard module={cyrillic} progress={progress} open={cyrillicOpen} onOpen={() => setAlphabet(true)} />;
  const reached = new Set(reachedUnits(course, progress).map((u) => u.id));
  const weak = Object.values(progress.cards).filter(isWeak).length;

  const start = (node: PathNode) =>
    setSession(
      node.kind === 'lesson'
        ? roundSession(course, node.unit, node.lesson, getProgress(), dayKey())
        : node.kind === 'checkpoint'
          ? checkpointSession(course, node.unit)
          : unitReviewSession(course, node.unit, Math.random, getProgress()),
    );

  const startReview = (mode: 'review' | 'weak' | 'listening') =>
    setSession(
      mode === 'listening'
        ? listeningSession(course, getProgress())
        : reviewSession(course, getProgress(), dayKey(), mode),
    );

  return (
    <CourseProvider value={course}>
      <div className="app">
        <UpdateBanner />
        <Toaster />

        <div key={tab} className="tab-page" inert={session !== null}>
          {tab === 'learn' && (
            <LearnScreen
              nodes={nodes}
              level={level}
              streak={s.streak}
              xp={s.xp}
              practisedToday={s.practisedToday}
              onStart={start}
              onTestOut={setTestOut}
              onGuide={setGuide}
              extra={cyrillicCard}
            />
          )}
          {tab === 'review' && (
            <ReviewScreen due={s.due} weak={weak} learned={s.wordsLearned} accuracy={s.reviewAccuracy} onStart={startReview} />
          )}
          {tab === 'grammar' && <GrammarScreen reached={reached} extra={cyrillicCard} />}
          {tab === 'me' && <MeScreen level={level} />}
        </div>

        <nav className="tabbar" aria-label="Main" inert={session !== null}>
          {TABS.map((t) => (
            <button
              key={t.id}
              className={t.id === tab ? 'tab active' : 'tab'}
              onClick={() => {
                setTab(t.id);
                window.scrollTo(0, 0); // Learn then scrolls to the current lesson itself
              }}
              aria-current={t.id === tab ? 'page' : undefined}
            >
              <Icon name={t.icon} size={26} />
              <span className="tab-label">{t.label}</span>
              {t.id === 'review' && s.due > 0 && <span className="tab-badge">{s.due > 99 ? '99+' : s.due}</span>}
            </button>
          ))}
        </nav>

        {guide && <UnitGuide unit={guide} onClose={() => setGuide(null)} />}

        {alphabet && (
          <CyrillicScreen
            module={cyrillic}
            progress={progress}
            onStart={(lesson) => setSession(cyrillicSession(cyrillic, lesson))}
            onClose={() => setAlphabet(false)}
          />
        )}

        {testOut && (
          <div className="sheet-backdrop" onClick={() => setTestOut(null)}>
            <div className="sheet" onClick={(e) => e.stopPropagation()}>
              <h2>Jump to {testOut.title}?</h2>
              <p className="muted">
                A test on everything up to this unit. Get 80% right at the first try and every unit up to here counts as
                done; its words go into your reviews.
              </p>
              <Button
                block
                onClick={() => {
                  setSession(testOutSession(course, testOut));
                  setTestOut(null);
                }}
              >
                Start the test
              </Button>
              <Button block variant="ghost" onClick={() => setTestOut(null)}>
                Not now
              </Button>
            </div>
          </div>
        )}

        {session && <SessionScreen key={`${session.kind} ${session.title} ${session.round ?? ''} ${session.steps[0]?.key}`} session={session} onClose={() => setSession(null)} onReview={() => startReview('review')} />}
      </div>
    </CourseProvider>
  );
}
