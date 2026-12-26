import { useEffect, useState } from 'react';
import type { PassageEx as Passage } from '../content/schema.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { useCharacter } from '../ui/CourseContext.tsx';
import { GlossText } from '../ui/GlossText.tsx';
import { Icon } from '../ui/Icon.tsx';
import { lookOf } from '../ui/looks.ts';
import { narratorVoice, PassagePlayer } from './PassagePlayer.tsx';
import { SpeakButton } from './SpeakButton.tsx';

/** What to know before listening, and the player. The text comes only after it has been heard. */
export function PassageIntro({ text, onHeard, onSkip }: { text: Passage; onHeard: () => void; onSkip: () => void }) {
  const [heard, setHeard] = useState(false);
  const words = Object.entries(text.words);
  return (
    <div className="passage">
      <PassageHead text={text} />
      <p className="passage-about">{text.about}</p>
      <PassagePlayer
        text={text}
        onHeard={() => {
          setHeard(true);
          onHeard();
        }}
      />
      <p className="muted small center">{heard ? 'Play it again if you like, or go on.' : 'Listen to the end. You can read it afterwards.'}</p>
      {words.length > 0 && (
        <section className="passage-words">
          <h3>Words you haven’t met</h3>
          <Words words={words} />
        </section>
      )}
      {!heard && (
        <button className="link-btn passage-skip" onClick={onSkip}>
          I can’t listen now: show the text
        </button>
      )}
    </div>
  );
}

/** Forms with one meaning go together: "vetar, vetra: wind". */
function Words({ words }: { words: [string, string][] }) {
  const byMeaning = new Map<string, string[]>();
  for (const [w, en] of words) byMeaning.set(en, [...(byMeaning.get(en) ?? []), w]);
  return (
    <ul>
      {[...byMeaning].map(([en, forms]) => (
        <li key={en}>
          <SpeakButton text={forms[0]} small />
          <strong lang="sr-Latn">{forms.join(', ')}</strong>
          <span>{en}</span>
        </li>
      ))}
    </ul>
  );
}

function PassageHead({ text }: { text: Passage }) {
  return (
    <header className="passage-head">
      <p className="passage-kind">{text.genre}</p>
      <h3 lang="sr-Latn">{text.title}</h3>
      <p className="muted">{text.titleEn}</p>
    </header>
  );
}

/** The text to read, with the player on top: tap a word for its meaning. */
export function PassageText({ text, onRead }: { text: Passage; onRead?: () => void }) {
  const [line, setLine] = useState<number | null>(null);
  useEffect(() => onRead?.(), [onRead]);
  return (
    <div className="passage">
      {onRead && <PassageHead text={text} />}
      <PassagePlayer text={text} onLine={setLine} />
      <div className="passage-text">
        {text.lines.map((l, i) => (
          <Line key={i} line={l} on={line === i} before={text.lines[i - 1]?.speaker} name={text.cast?.[l.speaker ?? '']} />
        ))}
      </div>
    </div>
  );
}

function Line({ line, on, before, name }: { line: Passage['lines'][number]; on: boolean; before?: string; name?: string }) {
  const [translated, setTranslated] = useState(false);
  return (
    <div className={`passage-line${on ? ' is-on' : ''}`}>
      {line.speaker && line.speaker !== before && <Speaker id={line.speaker} name={name} />}
      <p>
        <GlossText text={line.text} />
      </p>
      <div className="passage-tools">
        <LineButton line={line} />
        <button className="translate-btn" onClick={() => setTranslated(!translated)}>
          {translated ? line.translation : 'Show translation'}
        </button>
      </div>
    </div>
  );
}

function LineButton({ line }: { line: Passage['lines'][number] }) {
  return line.speaker ? <SpeakerButton id={line.speaker} text={line.text} /> : <SpeakButton text={line.text} small gender={narratorVoice()} />;
}
const SpeakerButton = ({ id, text }: { id: string; text: string }) => <SpeakButton text={text} small gender={useCharacter(id).gender} />;

function Speaker({ id, name }: { id: string; name?: string }) {
  const who = useCharacter(id);
  return (
    <p className="passage-who">
      <Avatar color={who.color} long={who.longHair} look={name ? {} : lookOf(id)} />
      {name ?? who.name}
    </p>
  );
}

/** Above a question: the sound, and the text once it may be read. */
export function PassageHelp({ text, readable }: { text: Passage; readable: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="passage-help">
      {open ? <PassageText text={text} /> : <PassagePlayer text={text} />}
      {readable && (
        <button className="link-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name="book" size={20} /> {open ? 'Hide the text' : 'Look at the text'}
        </button>
      )}
    </div>
  );
}
