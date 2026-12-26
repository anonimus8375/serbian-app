import { useCallback, useEffect, useRef, useState } from 'react';
import { pauseClip, resumeClip, setClipSpeed } from '../audio/clips.ts';
import type { NeuralVoice } from '../audio/clipKey.ts';
import { nicholasReads } from '../audio/texts.ts';
import { speakFailureMessage, speakNow, stopSpeaking, usesRecordings } from '../audio/voices.ts';
import type { Course } from '../content/course.ts';
import type { PassageEx } from '../content/schema.ts';
import { useCourse } from '../ui/CourseContext.tsx';
import { Icon } from '../ui/Icon.tsx';
import { toast } from '../ui/toast.tsx';

/** Nicholas reads the men and the narrator: off until the learner asks, then kept from one text to the next. */
let withNicholas = false;
export const voiceOf = (course: Course, speaker?: string): NeuralVoice => (withNicholas && nicholasReads(course, speaker) ? 'nicholas' : 'sophie');

interface Props {
  text: PassageEx;
  /** Every line has been heard, up to the last. */
  onHeard?: () => void;
  /** The line being read out, or null. */
  onLine?: (line: number | null) => void;
}

/** Plays a text line by line: pause, one line back, two speeds, and a second voice for the men and the narrator. */
export function PassagePlayer({ text, onHeard, onLine }: Props) {
  const course = useCourse();
  const [line, setLine] = useState(0);
  const [state, setState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [slow, setSlow] = useState(false);
  const [second, setSecond] = useState(withNicholas);
  // Read when a line ends, long after the render that started it.
  const now = useRef({ slow, run: 0, reached: -1 });
  const told = useRef({ onHeard, onLine });
  useEffect(() => {
    told.current = { onHeard, onLine };
  });
  const last = text.lines.length - 1;

  const play = useCallback(
    (from: number) => {
      const run = ++now.current.run;
      const mine = () => now.current.run === run;
      const at = (i: number) => {
        const { speaker, text: words } = text.lines[i];
        setLine(i);
        setState('playing');
        told.current.onLine?.(i);
        const result = speakNow(words, {
          slow: now.current.slow,
          voice: voiceOf(course, speaker),
          onEnd: () => {
            if (!mine()) return;
            // Heard only if nothing was skipped on the way.
            if (i === now.current.reached + 1) now.current.reached = i;
            if (i < last) return at(i + 1);
            setState('idle');
            setLine(0);
            told.current.onLine?.(null);
            if (now.current.reached >= last) told.current.onHeard?.();
          },
          onCut: () => {
            if (!mine()) return;
            setState('paused');
            told.current.onLine?.(null);
          },
        });
        const problem = speakFailureMessage(result);
        if (problem) {
          toast(problem);
          setState('idle');
        }
      };
      at(from);
    },
    [text, course, last],
  );

  useEffect(
    () => () => {
      now.current.run++; // eslint-disable-line react-hooks/exhaustive-deps
      stopSpeaking();
    },
    [],
  );

  const toggle = () => {
    if (state === 'playing') {
      if (!pauseClip()) stopSpeaking(); // the device voice cannot pause: it starts the line again
      setState('paused');
      return;
    }
    if (state === 'paused' && resumeClip()) {
      told.current.onLine?.(line);
      return setState('playing');
    }
    play(line);
  };
  const setSpeed = () => {
    now.current.slow = !slow;
    setClipSpeed(!slow);
    setSlow(!slow);
  };
  const setReader = () => {
    withNicholas = !second;
    setSecond(!second);
    if (state === 'playing') play(line);
    else if (state === 'paused') now.current.run++, stopSpeaking();
  };
  const twoVoices = usesRecordings() && text.lines.some((l) => nicholasReads(course, l.speaker));
  const speaker = text.lines[line].speaker;

  return (
    <div className="player">
      <button className="player-play" aria-label={state === 'playing' ? 'Pause' : 'Play'} onClick={toggle}>
        <Icon name={state === 'playing' ? 'pause' : 'play'} size={34} />
      </button>
      <div className="player-main">
        <ol className="player-lines" aria-hidden="true">
          {text.lines.map((_, i) => (
            <li key={i} className={i < line || (i === line && state !== 'idle') ? 'on' : undefined} />
          ))}
        </ol>
        {/* One voice reads them all, so say whose turn it is. */}
        {text.lines.some((l) => l.speaker) && <p className="player-who">{state === 'idle' ? '\u00a0' : ((speaker && (text.cast?.[speaker] ?? course.characters[speaker]?.name)) || '\u00a0')}</p>}
        <div className="player-keys">
          <button aria-label="One line back" disabled={state === 'idle' && line === 0} onClick={() => play(Math.max(0, line - 1))}>
            <Icon name="back" size={20} />
          </button>
          <button aria-pressed={slow} onClick={setSpeed}>
            <Icon name="snail" size={20} /> {slow ? 'Slow' : 'Normal'}
          </button>
          {twoVoices && (
            <button aria-label="Nicholas reads the men and the narrator" aria-pressed={second} onClick={setReader}>
              <Icon name="user" size={20} /> Nicholas
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
