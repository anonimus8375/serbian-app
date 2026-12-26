import { useCallback, useEffect, useRef, useState } from 'react';
import { pauseClip, resumeClip, setClipSpeed } from '../audio/clips.ts';
import { chosenNeuralVoice, speakFailureMessage, speakNow, stopSpeaking } from '../audio/voices.ts';
import type { PassageEx } from '../content/schema.ts';
import { useCourse } from '../ui/CourseContext.tsx';
import { Icon } from '../ui/Icon.tsx';
import { toast } from '../ui/toast.tsx';

/** The narrator's voice stays as chosen from one step, and one text, to the next. */
let narrator: 'f' | 'm' | undefined;
export const narratorVoice = (): 'f' | 'm' => narrator ?? (chosenNeuralVoice() === 'sophie' ? 'f' : 'm');

interface Props {
  text: PassageEx;
  /** Every line has been heard, up to the last. */
  onHeard?: () => void;
  /** The line being read out, or null. */
  onLine?: (line: number | null) => void;
}

/** Plays a text line by line: pause, one line back, two speeds, and two voices where a narrator reads. */
export function PassagePlayer({ text, onHeard, onLine }: Props) {
  const { characters } = useCourse();
  const [line, setLine] = useState(0);
  const [state, setState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [slow, setSlow] = useState(false);
  const [voice, setVoice] = useState(narratorVoice);
  // Read when a line ends, long after the render that started it.
  const now = useRef({ slow, voice, run: 0, reached: -1 });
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
          gender: speaker ? characters[speaker]?.gender : now.current.voice,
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
    [text, characters, last],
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
    const next = voice === 'f' ? 'm' : 'f';
    narrator = now.current.voice = next;
    setVoice(next);
    if (state === 'playing') play(line);
    else if (state === 'paused') now.current.run++, stopSpeaking();
  };
  const twoVoices = !!chosenNeuralVoice() && text.lines.some((l) => !l.speaker);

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
        <div className="player-keys">
          <button aria-label="One line back" disabled={state === 'idle' && line === 0} onClick={() => play(Math.max(0, line - 1))}>
            <Icon name="back" size={20} />
          </button>
          <button aria-pressed={slow} onClick={setSpeed}>
            <Icon name="snail" size={20} /> {slow ? 'Slow' : 'Normal'}
          </button>
          {twoVoices && (
            <button aria-label={`Voice: ${voice === 'f' ? 'Sophie' : 'Nicholas'}. Change`} onClick={setReader}>
              <Icon name="user" size={20} /> {voice === 'f' ? 'Sophie' : 'Nicholas'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
