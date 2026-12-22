import { useState } from 'react';
import { GlossText } from '../ui/GlossText.tsx';
import { say } from './SpeakButton.tsx';

interface Props {
  options: string[];
  lang: 'sr' | 'en';
  /** Indexes that are right, shown after checking. */
  right: number[];
  checked: boolean;
  onAnswer: (answer: string | null) => void;
  /** Speak Serbian options when tapped. */
  speak?: boolean;
}

/** Numbered answer choices. */
export function Options({ options, lang, right, checked, onAnswer, speak = true }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div className="choices">
      {options.map((o, i) => {
        const state = !checked ? (picked === i ? 'selected' : '') : right.includes(i) ? 'right' : picked === i ? 'wrong' : 'dim';
        return (
          <button
            key={`${i}-${o}`}
            className={`choice ${state}`}
            disabled={checked}
            lang={lang === 'sr' ? 'sr-Latn' : 'en'}
            onClick={() => {
              setPicked(i);
              onAnswer(o);
              if (speak && lang === 'sr') say(o);
            }}
          >
            <span className="choice-num">{i + 1}</span>
            <span>{lang === 'sr' ? <GlossText text={o} interactive={false} highlight={checked} /> : o}</span>
          </button>
        );
      })}
    </div>
  );
}
