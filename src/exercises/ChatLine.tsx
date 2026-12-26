import { useEffect, useState } from 'react';
import { speakAuto } from '../audio/voices.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { useCharacter } from '../ui/CourseContext.tsx';
import { GlossText, useGloss } from '../ui/GlossText.tsx';
import { lookOf } from '../ui/looks.ts';
import { SpeakButton } from './SpeakButton.tsx';

interface Props {
  speaker: string;
  text: string;
  translation?: string;
  /** Speak it when it appears (after a first tap has unlocked audio). */
  autoPlay?: boolean;
}

/** A line said by a character: avatar, bubble, listen button, tap hints, translation. */
export function ChatLine({ speaker, text, translation, autoPlay = true }: Props) {
  const who = useCharacter(speaker);
  const [showTranslation, setShowTranslation] = useState(false);
  const mine = speaker === 'you';
  const { closed, onHelp } = useGloss();

  useEffect(() => {
    if (autoPlay) speakAuto(text, { gender: who.gender });
  }, [autoPlay, text, who.gender]);

  return (
    <div className={`chat-row ${mine ? 'me' : 'them'}`}>
      {!mine && (
        <div className="chat-who">
          <Avatar color={who.color} long={who.longHair} look={lookOf(speaker)} />
          <span>{who.name}</span>
        </div>
      )}
      <div className={`bubble${mine ? ' mine' : ''}`}>
        <div className="bubble-line">
          <SpeakButton text={text} small gender={who.gender} />
          <span className="sr-text">
            <GlossText text={text} />
          </span>
        </div>
        {translation && !closed && (
          <button className="translate-btn" onClick={() => {
              setShowTranslation(!showTranslation);
              onHelp?.();
            }}>
            {showTranslation ? translation : 'Show translation'}
          </button>
        )}
      </div>
    </div>
  );
}
