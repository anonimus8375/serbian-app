import { useEffect, useMemo, useRef, useState } from 'react';
import { stopSpeaking } from './audio/voices.ts';
import { UpdateBanner } from './components/UpdateBanner.tsx';
import { loadCourse, loadCyrillic } from './content/bundled.ts';
import type { Unit } from './content/schema.ts';
import { cyrillicSession } from './engine/cyrillicSession.ts';
import { passageDone, passageOpen, passageSession } from './engine/passages.ts';
import { soundsSession } from './engine/sounds.ts';
import { currentUnit, pathNodes, reachedUnits, type PathNode } from './engine/path.ts';
import {
  checkpointSession,
  listeningSession,
  prepareNext,
  reviewable,
  reviewSession,
  roundSession,
  testOutSession,
  unitReviewSession,
  unitsToSkip,
  JUMP_MAX,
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
import { TextCard, TextsScreen } from './screens/TextsScreen.tsx';
import { UnitGuide } from './screens/UnitGuide.tsx';
import { Button } from './ui/Button.tsx';
import { CourseProvider } from './ui/CourseContext.tsx';
import { Icon, type IconName } from './ui/Icon.tsx';
import { Sheet } from './ui/Sheet.tsx';
import { Toaster } from './ui/toast.tsx';
import { useToday } from './ui/useToday.ts';

type Tab = 'learn' | 'review' | 'grammar' | 'me';

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'learn', label: 'Learn', icon: 'home' },
  { id: 'review', label: 'Review', icon: 'review' },
  { id: 'grammar', label: 'Grammar', icon: 'book' },
  { id: 'me', label: 'Me', icon: 'user' },
];

/** So many items due that a review before the next lesson is worth suggesting. */
const MANY_DUE = 60;

export function App() {
  const course = useMemo(loadCourse, []);
  const cyrillic = useMemo(loadCyrillic, []);
  const progress = useProgress();
  const [tab, setTab] = useState<Tab>('learn');
  const [session, setSession] = useState<{ run: number; now: Session } | null>(null);
  const [guide, setGuide] = useState<Unit | null>(null);
  const [alphabet, setAlphabet] = useState(false);
  const [library, setLibrary] = useState(false);
  const [testOut, setTestOut] = useState<Unit | null>(null);
  // A lesson waiting for the answer to "Review first?", asked once a day.
  const [asking, setAsking] = useState<PathNode | null>(null);
  const askedOn = useRef('');

  const today = useToday();
  const can = useMemo(() => reviewable(course, progress), [course, progress]);
  const s = useMemo(() => stats(progress, today, can), [progress, today, can]);
  const nodes = useMemo(() => pathNodes(course, progress), [course, progress]);
  const level = currentUnit(course, progress)?.level ?? 'a1';
  // Optional, so it never blocks the path: open from the first B2 unit on.
  const cyrillicOpen = level === 'b2';
  const cyrillicCard = <CyrillicCard module={cyrillic} progress={progress} open={cyrillicOpen} onOpen={() => setAlphabet(true)} />;
  // The furthest unit one test can jump to.
  const jumpTo = useMemo(() => course.units.filter((u) => !progress.units[u.id])[JUMP_MAX - 1]?.id ?? 'z', [course, progress]);
  const reached = useMemo(() => new Set(reachedUnits(course, progress).map((u) => u.id)), [course, progress]);
  const weak = Object.entries(progress.cards).filter(([id, c]) => isWeak(c) && can(id)).length;

  // Once the first screen is up, in short bursts that leave room for taps and scrolling.
  useEffect(() => {
    let timer = setTimeout(function step() {
      if (prepareNext(course, getProgress())) timer = setTimeout(step, 16);
    }, 600);
    return () => clearTimeout(timer);
  }, [course]);

  // Numbered, so that a second review in a row starts afresh even if its first question is the same.
  const open = (now: Session) => setSession((last) => ({ run: (last?.run ?? 0) + 1, now }));
  const close = () => {
    stopSpeaking();
    setSession(null);
  };

  const start = (node: PathNode) => {
    const behind = s.due >= MANY_DUE && s.reviewsLeft > 0 && !getProgress().days[today]?.answers;
    if (node.kind === 'lesson' && node.state === 'current' && behind && askedOn.current !== today) {
      askedOn.current = today;
      return setAsking(node);
    }
    begin(node);
  };

  const begin = (node: PathNode) =>
    open(
      node.kind === 'lesson'
        ? roundSession(course, node.unit, node.lesson, getProgress(), dayKey())
        : node.kind === 'checkpoint'
          ? checkpointSession(course, node.unit)
          : unitReviewSession(course, node.unit, Math.random, getProgress()),
    );

  const jump = testOut ? unitsToSkip(course, testOut, progress).length : 0;

  const startText = (unitId: string) => open(passageSession(course, unitId));
  const textIds = [...course.passages.keys()];
  const texts = { all: textIds.length, open: textIds.filter((u) => passageOpen(progress, u)).length, done: textIds.filter((u) => passageDone(progress, u) && passageOpen(progress, u)).length };

  const startReview = (mode: 'review' | 'weak' | 'listening' | 'sounds') =>
    open(
      mode === 'listening'
        ? listeningSession(course, getProgress())
        : mode === 'sounds'
        ? soundsSession()
        : reviewSession(course, getProgress(), dayKey(), mode),
    );

  return (
    <CourseProvider value={course}>
      <div className="app">
        <UpdateBanner hidden={session !== null} />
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
              jumpTo={jumpTo}
              onGuide={setGuide}
              extra={cyrillicCard}
              after={(unit) => {
                const text = course.passages.get(unit.id);
                return text && <TextCard text={text} unitId={unit.id} progress={progress} onStart={startText} />;
              }}
            />
          )}
          {tab === 'review' && (
            <ReviewScreen due={s.due} left={s.reviewsLeft} weak={weak} learned={s.itemsMet} accuracy={s.reviewAccuracy} texts={texts} onTexts={() => setLibrary(true)} onStart={startReview} />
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
              {t.id === 'review' && s.reviewsLeft > 0 && <span className="tab-badge">{s.reviewsLeft}</span>}
            </button>
          ))}
        </nav>

        {guide && <UnitGuide unit={guide} onClose={() => setGuide(null)} />}

        {alphabet && (
          <CyrillicScreen
            module={cyrillic}
            progress={progress}
            onStart={(lesson) => open(cyrillicSession(cyrillic, lesson))}
            onClose={() => setAlphabet(false)}
          />
        )}

        {library && <TextsScreen course={course} progress={progress} onStart={startText} onClose={() => setLibrary(false)} />}

        {asking && (
          <Sheet label="Review first?" onClose={() => setAsking(null)}>
            <h2>Review first?</h2>
            <p className="muted">{s.due} words are waiting to come back. One short review now, about 4 minutes, keeps them from slipping away.</p>
            <Button
              block
              onClick={() => {
                setAsking(null);
                startReview('review');
              }}
            >
              Review first
            </Button>
            <Button
              block
              variant="ghost"
              onClick={() => {
                setAsking(null);
                begin(asking);
              }}
            >
              Go to the lesson
            </Button>
          </Sheet>
        )}

        {testOut && (
          <Sheet label="Jump ahead?" onClose={() => setTestOut(null)}>
            <h2>Jump ahead?</h2>
            <p className="muted">
              This is a test on the {jump === 1 ? 'unit' : `${jump} units`} up to and including “<strong lang="sr-Latn">{testOut.title}</strong>”, without
              hints. Get 80% right at the first try and {jump === 1 ? 'it counts' : 'they count'} as done; the words go into your reviews over the next month.
            </p>
            <Button
              block
              onClick={() => {
                open(testOutSession(course, testOut, Math.random, getProgress()));
                setTestOut(null);
              }}
            >
              Start the test
            </Button>
            <Button block variant="ghost" onClick={() => setTestOut(null)}>
              Not now
            </Button>
          </Sheet>
        )}

        {session && <SessionScreen key={session.run} session={session.now} onClose={close} onReview={() => startReview('review')} />}
      </div>
    </CourseProvider>
  );
}
