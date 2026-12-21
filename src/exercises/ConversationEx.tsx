import { useEffect, useRef, useState } from 'react';
import { Button } from '../ui/Button.tsx';
import { ChatLine } from './ChatLine.tsx';
import type { ExerciseProps } from './types.ts';

/** The unit's conversation, one line at a time: listen, read, tap words for hints. */
export function ConversationEx({ ex, onComplete }: ExerciseProps<'conversation'>) {
  const [shown, setShown] = useState(1);
  const end = useRef<HTMLDivElement>(null);
  const reported = useRef(false);
  const all = shown >= ex.lines.length;

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    if (all && !reported.current) {
      reported.current = true;
      onComplete(true);
    }
  }, [shown, all, onComplete]);

  return (
    <div className="conversation">
      {ex.lines.slice(0, shown).map((l, i) => (
        <div key={i} className="conv-line">
          <ChatLine speaker={l.speaker} text={l.text} translation={l.translation} />
        </div>
      ))}
      <div ref={end} />
      {!all && (
        <Button block variant="outline" onClick={() => setShown(shown + 1)}>
          Next line
        </Button>
      )}
    </div>
  );
}
