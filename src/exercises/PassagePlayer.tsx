import { useCallback, useEffect, useRef, useState } from 'react';
import { clipTime, pauseClip, prefetchClips, resumeClip } from '../audio/clips.ts';
import type { NeuralVoice } from '../audio/clipKey.ts';
import { partAt, partsOf } from '../audio/sentences.ts';
import { nicholasReads } from '../audio/texts.ts';
import { speakFailureMessage, speakNow, stopSpeaking, usesRecordings } from '../audio/voices.ts';
import type { Course } from '../content/course.ts';
import { sentencesOf } from '../content/passages.ts';
import type { PassageEx } from '../content/schema.ts';
import { useCourse } from '../ui/CourseContext.tsx';
import { Icon } from '../ui/Icon.tsx';
import { toast } from '../ui/toast.tsx';
import { SpeedButton } from './SpeedButton.tsx';

/** Nicholas reads the men and the narrator: off until the learner asks, then kept from one text to the next. */
let withNicholas = false;
export const voiceOf = (course: Course, speaker?: string): NeuralVoice => (withNicholas && nicholasReads(course, speaker) ? 'nicholas' : 'sophie');

/** A sentence of the text: [line, sentence], both from 0. */
export type Place = [line: number, sentence: number];

/** So far into a sentence, "back" says it again; sooner, it goes to the one before. */
const AGAIN = 1.2;

interface Props {
  text: PassageEx;
  /** Every line has been heard, up to the last. */
  onHeard?: () => void;
  /** The sentence being read out, or null. */
  onPlace?: (place: Place | null) => void;
}

/** Plays a text line by line: pause, one sentence back, three speeds, and a second voice for the men and the narrator. */
export function PassagePlayer({ text, onHeard, onPlace }: Props) {
  const course = useCourse();
  const [line, setLine] = useState(0);
  const [state, setState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [second, setSecond] = useState(withNicholas);
  // Read when a line ends, long after the render that started it.
  const now = useRef({ run: 0, reached: -1, place: [0, 0] as Place });
  const told = useRef({ onHeard, onPlace });
  useEffect(() => {
    told.current = { onHeard, onPlace };
  });
  const last = text.lines.length - 1;

  const play = useCallback(
    ([from, sentence]: Place) => {
      const run = ++now.current.run;
      const mine = () => now.current.run === run;
      const at = (i: number, s: number) => {
        const { speaker, text: words } = text.lines[i];
        setLine(i);
        setState('playing');
        now.current.place = [i, s];
        told.current.onPlace?.([i, s]);
        const result = speakNow(words, {
          ...(s > 0 && { part: s, onwards: true }),
          voice: voiceOf(course, speaker),
          onEnd: () => {
            if (!mine()) return;
            // Heard only if nothing was skipped on the way.
            if (i === now.current.reached + 1) now.current.reached = i;
            if (i < last) return at(i + 1, 0);
            setState('idle');
            setLine(0);
            now.current.place = [0, 0];
            told.current.onPlace?.(null);
            if (now.current.reached >= last) told.current.onHeard?.();
          },
          onCut: () => {
            if (!mine()) return;
            setState('paused');
            told.current.onPlace?.(null);
          },
        });
        const problem = speakFailureMessage(result);
        if (problem) {
          toast(problem);
          setState('idle');
        }
      };
      at(from, sentence);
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

  // Follows the voice from sentence to sentence.
  useEffect(() => {
    if (state !== 'playing') return;
    const timer = setInterval(() => {
      const { text: words, speaker } = text.lines[now.current.place[0]];
      const parts = usesRecordings() ? partsOf(words, voiceOf(course, speaker)) : undefined;
      const time = clipTime();
      if (!parts || !time) return;
      const s = partAt(parts, time);
      if (s <= now.current.place[1]) return;
      now.current.place = [now.current.place[0], s];
      told.current.onPlace?.(now.current.place);
    }, 80);
    return () => clearInterval(timer);
  }, [state, text, course]);

  const back = () => {
    const [i, s] = now.current.place;
    const { text: words, speaker } = text.lines[i];
    const start = partsOf(words, voiceOf(course, speaker))?.[s]?.[0] ?? 0;
    if ((clipTime() ?? 0) - start > AGAIN || (i === 0 && s === 0)) return play([i, s]);
    play(s > 0 ? [i, s - 1] : [i - 1, sentencesOf(text.lines[i - 1].text).length - 1]);
  };

  const toggle = () => {
    if (state === 'playing') {
      if (!pauseClip()) stopSpeaking(); // the device voice cannot pause: it starts the line again
      setState('paused');
      return;
    }
    if (state === 'paused' && resumeClip()) {
      told.current.onPlace?.(now.current.place);
      return setState('playing');
    }
    play(now.current.place);
  };
  const setReader = () => {
    withNicholas = !second;
    setSecond(!second);
    // Offline too, once he has been asked for.
    if (withNicholas) prefetchClips(text.lines.map((l) => l.text), 'nicholas');
    if (state === 'playing') play(now.current.place);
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
          <button aria-label="One sentence back" disabled={state === 'idle'} onClick={back}>
            <Icon name="back" size={20} />
          </button>
          <SpeedButton />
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
