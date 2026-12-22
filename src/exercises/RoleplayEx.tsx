import { useEffect, useRef, useState } from 'react';
import { sfx } from '../audio/sfx.ts';
import { useCharacter } from '../ui/CourseContext.tsx';
import { GlossText } from '../ui/GlossText.tsx';
import { RichText } from '../ui/GrammarCardView.tsx';
import { Icon } from '../ui/Icon.tsx';
import { ChatLine } from './ChatLine.tsx';
import { say } from './SpeakButton.tsx';
import type { ExerciseProps } from './types.ts';

interface Turn {
  node: string;
  reply?: string;
}

/** A conversation where you choose what to say; several paths are right. */
export function RoleplayEx({ ex, onComplete }: ExerciseProps<'roleplay'>) {
  const [turns, setTurns] = useState<Turn[]>([{ node: ex.start }]);
  const [why, setWhy] = useState<{ index: number; text: string } | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [finished, setFinished] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const me = useCharacter('you');

  const current = turns[turns.length - 1];
  const node = ex.nodes[current.node];

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns, why]);

  const choose = (i: number) => {
    const r = node.replies[i];
    if (r.wrong) {
      sfx.wrong();
      setMistakes((m) => m + 1);
      setWhy({ index: i, text: r.wrong });
      return;
    }
    sfx.correct();
    say(r.text, { gender: me.gender });
    setWhy(null);
    const answered = [...turns.slice(0, -1), { ...current, reply: r.text }];
    if (r.next === null) {
      setTurns(answered);
      setFinished(true);
      onComplete(mistakes === 0);
    } else {
      // Let the reply be heard before the other person answers.
      const next = r.next;
      setTurns(answered);
      setTimeout(() => setTurns((t) => [...t, { node: next }]), 900);
    }
  };

  return (
    <div className="roleplay">
      {turns.map((t, i) => {
        const n = ex.nodes[t.node];
        return (
          <div key={i} className="conv-line">
            <ChatLine speaker={n.speaker} text={n.line} translation={n.translation} />
            {t.reply && (
              <div className="chat-row me">
                <div className="bubble mine" lang="sr-Latn">
                  <GlossText text={t.reply} />
                </div>
              </div>
            )}
          </div>
        );
      })}

      {!finished && !current.reply && (
        <div className="choices">
          {node.replies.map((r, i) => (
            <button key={i} className={`choice${why?.index === i ? ' wrong' : ''}`} lang="sr-Latn" onClick={() => choose(i)}>
              <span className="choice-num">{i + 1}</span>
              <span>
                <GlossText text={r.text} interactive={false} />
              </span>
            </button>
          ))}
        </div>
      )}
      {why && (
        <p className="why-tip">
          <Icon name="bulb" size={20} />
          <span>
            <RichText text={why.text} /> Try again.
          </span>
        </p>
      )}
      <div ref={end} />
    </div>
  );
}
