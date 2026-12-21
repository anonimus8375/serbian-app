import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../ui/Button.tsx';
import { Icon } from '../ui/Icon.tsx';
import { ProgressBar } from '../ui/ProgressBar.tsx';
import { DialogueReply } from '../exercises/DialogueReply.tsx';
import { WordTiles } from '../exercises/WordTiles.tsx';
import { TypeTranslation } from '../exercises/TypeTranslation.tsx';
import { LessonComplete } from './LessonComplete.tsx';
import { checkAnswer } from '../engine/answer.ts';
import { sfx } from '../audio/sfx.ts';
import type { DemoExercise } from '../demo/sample.ts';
import { keysIn } from '../engine/gloss.ts';
import { getSeen, markSeen } from '../demo/seen.ts';
import { GlossProvider } from '../ui/GlossText.tsx';
import { serbianTexts } from '../audio/texts.ts';
import { prefetchClips } from '../audio/clips.ts';
import { chosenNeuralVoice } from '../audio/voices.ts';

export interface Glossary {
  sr: Record<string, string>;
  en: Record<string, string>;
}

interface Feedback {
  correct: boolean;
  accentsOff: boolean;
  expected: string;
}

// Serbian praise, so even the feedback teaches a word or two.
const PRAISE = ['Odlično!', 'Bravo!', 'Super!', 'Tačno!', 'Svaka čast!'];

function evaluate(ex: DemoExercise, answer: string): Feedback {
  if (ex.type === 'dialogue') {
    const expected = ex.options[ex.correct];
    return { correct: answer === expected, accentsOff: false, expected };
  }
  return checkAnswer(answer, ex.accepted);
}

interface Props {
  exercises: DemoExercise[];
  glossary: Glossary;
  onClose: () => void;
  onFinish: (xp: number) => void;
}

export function LessonScreen({ exercises, glossary, onClose, onFinish }: Props) {
  // Exercises answered wrongly are queued again at the end, until all are right.
  const [queue, setQueue] = useState(exercises);
  const [pos, setPos] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [solved, setSolved] = useState(0);
  const [missed, setMissed] = useState<Set<string>>(new Set());
  const [combo, setCombo] = useState(0);
  const [quitAsk, setQuitAsk] = useState(false);
  const [done, setDone] = useState(false);
  const started = useRef(Date.now());

  // Words and chunks met for the first time: highlighted all through this lesson,
  // then listed on the results screen and counted as seen.
  const has = (k: string) => k in glossary.sr;
  const [newKeys] = useState(() => {
    const seen = getSeen();
    const keys = exercises.flatMap((e) => serbianTexts(e).flatMap((t) => keysIn(t, has)));
    return [...new Set(keys)].filter((k) => !seen.has(k));
  });
  const gloss = useMemo(
    () => ({ sr: glossary.sr, en: glossary.en, isNew: (k: string) => newKeys.includes(k) }),
    [glossary, newKeys],
  );

  // Download the lesson's recorded audio up front: instant playback, and offline too.
  useEffect(() => {
    const voice = chosenNeuralVoice();
    if (!voice) return;
    const texts = exercises.flatMap(serbianTexts);
    prefetchClips([...texts, ...texts.flatMap((t) => keysIn(t, (k) => k in glossary.sr))], voice);
  }, [exercises, glossary]);

  const ex = queue[pos];
  const praise = useMemo(() => PRAISE[Math.floor(Math.random() * PRAISE.length)], [pos]);

  const check = () => {
    if (answer === null || feedback) return;
    const result = evaluate(ex, answer);
    setFeedback(result);
    if (result.correct) {
      sfx.correct();
      setSolved((s) => s + 1);
      setCombo((c) => c + 1);
    } else {
      sfx.wrong();
      setCombo(0);
      setMissed((m) => new Set(m).add(ex.id));
      setQueue((q) => [...q, ex]);
    }
  };

  const next = () => {
    if (pos + 1 >= queue.length) {
      markSeen(newKeys);
      sfx.complete();
      setDone(true);
      return;
    }
    setPos(pos + 1);
    setAnswer(null);
    setFeedback(null);
  };

  if (done) {
    const perfect = missed.size === 0;
    const xp = 10 + (perfect ? 5 : 0);
    return (
      <LessonComplete
        xp={xp}
        accuracy={Math.round(((exercises.length - missed.size) / exercises.length) * 100)}
        seconds={Math.round((Date.now() - started.current) / 1000)}
        perfect={perfect}
        newWords={newKeys.map((k) => ({ word: k, meaning: glossary.sr[k] }))}
        onContinue={() => onFinish(xp)}
      />
    );
  }

  const tone = feedback ? (feedback.correct ? 'is-correct' : 'is-wrong') : '';
  const exHasNew = serbianTexts(ex).some((t) => keysIn(t, has).some((k) => newKeys.includes(k)));

  return (
    <GlossProvider value={gloss}>
    <div className="lesson">
      <header className="lesson-top">
        <button className="icon-btn" aria-label="Quit lesson" onClick={() => (solved > 0 ? setQuitAsk(true) : onClose())}>
          <Icon name="close" size={26} />
        </button>
        <ProgressBar value={solved / exercises.length} />
        {combo >= 2 && (
          <span key={combo} className="combo">
            {combo} in a row!
          </span>
        )}
      </header>

      <main key={pos} className="lesson-body">
        <h2 className="instruction">{ex.instruction}</h2>
        {exHasNew && (
          <p className="new-tag">
            <span>✦ New words</span>
            {ex.type === 'tiles' ? 'Highlighted in gold' : 'Tap a word to see what it means'}
          </p>
        )}
        {ex.type === 'dialogue' && (
          <DialogueReply
            speaker={ex.speaker}
            line={ex.line}
            translation={ex.translation}
            options={ex.options}
            correct={ex.correct}
            checked={feedback !== null}
            onChange={setAnswer}
          />
        )}
        {ex.type === 'tiles' && (
          <WordTiles prompt={ex.prompt} tiles={ex.tiles} checked={feedback !== null} onChange={setAnswer} />
        )}
        {ex.type === 'type' && (
          <TypeTranslation prompt={ex.prompt} checked={feedback !== null} onChange={setAnswer} onSubmit={check} />
        )}
      </main>

      <footer className={`lesson-footer ${tone}`}>
        {feedback && (
          <div className="feedback">
            <span className="feedback-badge">
              <Icon name={feedback.correct ? 'check' : 'close'} size={28} />
            </span>
            <div>
              <h2>{feedback.correct ? praise : 'Not quite'}</h2>
              {!feedback.correct && (
                <p>
                  Correct answer: <strong lang="sr-Latn">{feedback.expected}</strong>
                </p>
              )}
              {feedback.accentsOff && (
                <p>
                  Watch the accents: <strong lang="sr-Latn">{feedback.expected}</strong>
                </p>
              )}
            </div>
          </div>
        )}
        <Button
          block
          variant={!feedback ? 'success' : feedback.correct ? 'success' : 'danger'}
          disabled={!feedback && answer === null}
          onClick={feedback ? next : check}
        >
          {feedback ? 'Continue' : 'Check'}
        </Button>
      </footer>

      {quitAsk && (
        <div className="sheet-backdrop" onClick={() => setQuitAsk(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>Wait, don’t go!</h2>
            <p className="muted">You’ll lose your progress in this lesson.</p>
            <Button block onClick={() => setQuitAsk(false)}>
              Keep learning
            </Button>
            <Button block variant="ghost" className="danger-text" onClick={onClose}>
              End lesson
            </Button>
          </div>
        </div>
      )}
    </div>
    </GlossProvider>
  );
}
