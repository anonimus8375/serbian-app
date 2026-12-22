import { useEffect, useState, type CSSProperties } from 'react';
import { Button } from '../ui/Button.tsx';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { say } from '../exercises/SpeakButton.tsx';

const CONFETTI_COLORS = ['#2f6bff', '#ee4b57', '#ffbf2e', '#21b86a', '#8b5cf6', '#ff8a1f'];

/** Counts from 0 up to `to` over ~0.8 s. */
function useCountUp(to: number, delay = 0) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const startAt = performance.now() + delay;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - startAt) / 800));
      setN(Math.round(to * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, delay]);
  return n;
}

function Tile({ icon, label, value, color, delay }: { icon: IconName; label: string; value: string; color: string; delay: number }) {
  return (
    <div className="result-tile" style={{ '--c': color, animationDelay: `${delay}ms` } as CSSProperties}>
      <span className="result-label">{label}</span>
      <span className="result-value">
        <Icon name={icon} size={22} />
        {value}
      </span>
    </div>
  );
}

interface Props {
  xp: number;
  accuracy: number;
  seconds: number;
  perfect: boolean;
  newWords: { word: string; meaning: string }[];
  heading: string;
  message: string;
  /** Confetti and trophy; off when a unit review was not passed. */
  celebrate?: boolean;
  /** Words due today; 0 hides the offer to review them. */
  due?: number;
  onReview?: () => void;
  onContinue: () => void;
}

export function LessonComplete({ xp, accuracy, seconds, perfect, newWords, heading, message, celebrate = true, due = 0, onReview, onContinue }: Props) {
  const xpShown = useCountUp(xp, 500);
  const accShown = useCountUp(accuracy, 650);
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  const [pieces] = useState(() =>
    Array.from({ length: 36 }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.6,
      duration: 1.8 + Math.random() * 1.4,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      rotate: Math.random() * 360,
      drift: (Math.random() - 0.5) * 120,
    })),
  );

  return (
    <div className="lesson complete">
      <div className="confetti" aria-hidden="true">
        {celebrate && pieces.map((p, i) => (
          <span
            key={i}
            style={
              {
                left: `${p.left}%`,
                background: p.color,
                animationDelay: `${p.delay}s`,
                animationDuration: `${p.duration}s`,
                '--r': `${p.rotate}deg`,
                '--drift': `${p.drift}px`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="complete-body">
        <div className={`complete-trophy${celebrate ? '' : ' dim'}`}>
          <Icon name={celebrate ? 'trophy' : 'target'} size={88} />
        </div>
        <h1>{heading}</h1>
        <p className="muted">{message}</p>

        <div className="result-tiles">
          <Tile icon="bolt" label="Total XP" value={String(xpShown)} color="var(--gold-edge)" delay={300} />
          <Tile icon="target" label={perfect ? 'Perfect' : 'Accuracy'} value={`${accShown}%`} color="var(--green)" delay={420} />
          <Tile icon="clock" label="Time" value={time} color="var(--blue)" delay={540} />
        </div>

        {newWords.length > 0 && (
          <section className="new-words">
            <h3>
              <span className="new-star">✦</span> {newWords.length} new {newWords.length === 1 ? 'word' : 'words'} to
              remember
            </h3>
            <p className="muted">They will come back in your reviews. Tap one to hear it.</p>
            <ul>
              {newWords.map((w) => (
                <li key={w.word}>
                  <button className="new-word" onClick={() => say(w.word)}>
                    <strong lang="sr-Latn">{w.word}</strong>
                    <span>{w.meaning}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <footer className="lesson-footer">
        <Button block onClick={onContinue}>
          Continue
        </Button>
        {due > 0 && onReview && (
          <Button block variant="ghost" onClick={onReview}>
            Refresh {due > 99 ? '99+' : due} older words first
          </Button>
        )}
      </footer>
    </div>
  );
}
