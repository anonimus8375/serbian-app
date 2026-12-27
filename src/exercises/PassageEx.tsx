import { Fragment, useEffect, useState } from 'react';
import { partsOf } from '../audio/sentences.ts';
import { speakNow, usesRecordings } from '../audio/voices.ts';
import { sentencesOf } from '../content/passages.ts';
import type { PassageEx as Passage } from '../content/schema.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { useCharacter, useCourse } from '../ui/CourseContext.tsx';
import { GlossText, useGloss } from '../ui/GlossText.tsx';
import { Icon } from '../ui/Icon.tsx';
import { lookOf } from '../ui/looks.ts';
import { PassagePlayer, voiceOf, type Place } from './PassagePlayer.tsx';
import { say, SpeakButton } from './SpeakButton.tsx';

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
  const { isNew } = useGloss();
  const byMeaning = new Map<string, string[]>();
  for (const [w, en] of words) byMeaning.set(en, [...(byMeaning.get(en) ?? []), w]);
  return (
    <ul>
      {[...byMeaning].map(([en, forms]) => (
        <li key={en}>
          <SpeakButton text={forms[0]} small />
          <strong lang="sr-Latn" className={isNew(forms[0], 'list') ? 'gloss is-new' : undefined}>{forms.join(', ')}</strong>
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
  const [place, setPlace] = useState<Place | null>(null);
  useEffect(() => onRead?.(), [onRead]);
  return (
    <div className="passage">
      {onRead && <PassageHead text={text} />}
      <PassagePlayer text={text} onPlace={setPlace} />
      <div className="passage-text">
        {text.lines.map((l, i) => (
          <Line key={i} line={l} on={place?.[0] === i ? place[1] : null} before={text.lines[i - 1]?.speaker} name={text.cast?.[l.speaker ?? '']} />
        ))}
      </div>
    </div>
  );
}

function Line({ line, on, before, name }: { line: Passage['lines'][number]; on: number | null; before?: string; name?: string }) {
  const [translated, setTranslated] = useState(false);
  const sentences = sentencesOf(line.text);
  // A device voice does not say where it is: the whole line is marked.
  const whole = on !== null && sentences.length > 1 && !(usesRecordings() && partsOf(line.text));
  return (
    <div className={`passage-line${on !== null ? ' is-on' : ''}`}>
      {line.speaker && line.speaker !== before && <Speaker id={line.speaker} name={name} />}
      <p>
        {sentences.map((s, i) => (
          <Fragment key={i}>
            {i > 0 && ' '}
            <span className={on === i && !whole ? 'sentence is-on' : 'sentence'}>
              <GlossText text={s} />
            </span>
          </Fragment>
        ))}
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
  const course = useCourse();
  return <SpeakButton text={line.text} small voice={voiceOf(course, line.speaker)} />;
}

function Speaker({ id, name }: { id: string; name?: string }) {
  const who = useCharacter(id);
  return (
    <p className="passage-who">
      <Avatar color={who.color} long={who.longHair} look={name ? {} : lookOf(id)} />
      {name ?? who.name}
    </p>
  );
}

type At = Passage['questions'][number]['at'];

/** The sentences that give the answer, each with its sound: tap a word for its meaning. */
export function PassageProof({ text, at }: { text: Passage; at: At }) {
  const course = useCourse();
  return (
    <ul className="passage-proof">
      {at.map(([line, sentence]) => {
        const { text: words, speaker } = text.lines[line];
        const sentences = sentencesOf(words);
        return (
          <li key={`${line}/${sentence}`}>
            <SpeakButton text={words} small voice={voiceOf(course, speaker)} part={sentences.length > 1 ? sentence : undefined} />
            <span>
              <GlossText text={sentences[sentence]} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Above a question: the sound, the text once it may be read, and a clue that costs nothing. */
export function PassageHelp({ text, readable, at }: { text: Passage; readable: boolean; at?: At }) {
  const course = useCourse();
  const [clue, setClue] = useState(false);
  /** By ear: says the sentences that matter, one after the other. */
  const hear = (i = 0) => {
    const [line, sentence] = at![i];
    const { text: words, speaker } = text.lines[line];
    const opts = { voice: voiceOf(course, speaker), part: sentencesOf(words).length > 1 ? sentence : undefined, onEnd: () => i + 1 < at!.length && hear(i + 1) };
    if (i === 0) say(words, opts);
    else speakNow(words, opts);
  };
  const [open, setOpen] = useState(false);
  return (
    <div className="passage-help">
      {open ? <PassageText text={text} /> : <PassagePlayer text={text} />}
      <div className="passage-links">
        {readable && (
          <button className="link-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
            <Icon name="book" size={20} /> {open ? 'Hide the text' : 'Look at the text'}
          </button>
        )}
        {at && !clue && (
          <button className="link-btn" onClick={() => (readable ? setClue(true) : hear())}>
            <Icon name="bulb" size={20} /> {readable ? 'Clue' : 'Clue: hear the part that matters'}
          </button>
        )}
      </div>
      {at && clue && <PassageProof text={text} at={at} />}
    </div>
  );
}
