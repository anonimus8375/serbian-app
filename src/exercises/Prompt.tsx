import { useEffect } from 'react';
import { speakAuto } from '../audio/voices.ts';
import { Avatar } from '../ui/Avatar.tsx';
import type { AvatarColor } from '../ui/avatarColor.ts';
import { GlossText } from '../ui/GlossText.tsx';
import { SpeakButton } from './SpeakButton.tsx';

/** The sentence to translate, in a bubble. Serbian prompts can be heard and tapped. */
export function Prompt({ text, lang, color }: { text: string; lang: 'sr' | 'en'; color: AvatarColor }) {
  useEffect(() => {
    if (lang === 'sr') speakAuto(text);
  }, [lang, text]);
  return (
    <div className="chat-row them">
      <div className="chat-who">
        <Avatar color={color} />
      </div>
      <div className="bubble">
        <div className="bubble-line">
          {lang === 'sr' && <SpeakButton text={text} small />}
          <span className={lang === 'sr' ? 'sr-text' : undefined}>
            <GlossText text={text} lang={lang} />
          </span>
        </div>
      </div>
    </div>
  );
}
