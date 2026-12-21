import { useEffect, useState } from 'react';
import { Avatar, type AvatarColor } from '../ui/Avatar.tsx';
import { SpeakButton } from './SpeakButton.tsx';
import { speakAuto } from '../audio/voices.ts';
import { GlossText } from '../ui/GlossText.tsx';

interface Props {
  speaker: { name: string; color: AvatarColor; long?: boolean };
  line: string;
  translation: string;
  options: string[];
  correct: number;
  /** Set once the answer has been checked. */
  checked: boolean;
  onChange: (answer: string | null) => void;
}

export function DialogueReply({ speaker, line, translation, options, correct, checked, onChange }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const [showTranslation, setShowTranslation] = useState(false);

  useEffect(() => {
    speakAuto(line); // only after a tap has unlocked audio (iOS rule)
  }, [line]);

  return (
    <div className="dialogue">
      <div className="chat-row them">
        <div className="chat-who">
          <Avatar color={speaker.color} long={speaker.long} />
          <span>{speaker.name}</span>
        </div>
        <div className="bubble">
          <div className="bubble-line">
            <SpeakButton text={line} small />
            <span className="sr-text">
              <GlossText text={line} />
            </span>
          </div>
          <button className="translate-btn" onClick={() => setShowTranslation(!showTranslation)}>
            {showTranslation ? translation : 'Show translation'}
          </button>
        </div>
      </div>

      <div className="chat-row me">
        <div className={`bubble mine${picked === null ? ' empty' : ''}`} lang="sr-Latn">
          {picked === null ? '…' : <GlossText text={options[picked]} />}
        </div>
      </div>

      <div className="choices">
        {options.map((o, i) => {
          const state = !checked ? (picked === i ? 'selected' : '') : i === correct ? 'right' : picked === i ? 'wrong' : 'dim';
          return (
            <button
              key={o}
              className={`choice ${state}`}
              disabled={checked}
              lang="sr-Latn"
              onClick={() => {
                setPicked(i);
                onChange(o);
              }}
            >
              <span className="choice-num">{i + 1}</span>
              <span>
                <GlossText text={o} interactive={false} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
