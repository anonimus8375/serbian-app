import { GAP } from '../content/schema.ts';
import { GlossText } from '../ui/GlossText.tsx';

/** A Serbian sentence with a highlighted gap (filled with the current answer). */
export function GapSentence({ text, answer }: { text: string; answer: string | null }) {
  const [before, after] = text.split(GAP);
  return (
    <p className="gap-sentence" lang="sr-Latn">
      {before && <GlossText text={before} />}
      <span className={`gap${answer ? ' filled' : ''}`}>{answer ?? '\u00a0'}</span>
      {after && <GlossText text={after} />}
    </p>
  );
}
