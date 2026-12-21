import { GAP } from '../content/schema.ts';
import { GlossText } from '../ui/GlossText.tsx';

/** A Serbian sentence with a highlighted gap (filled with the current answer). */
export function GapSentence({ text, answer, tone }: { text: string; answer: string | null; tone?: 'right' | 'wrong' }) {
  const [before, after] = text.split(GAP);
  return (
    <p className="gap-sentence" lang="sr-Latn">
      {before && <GlossText text={before} />}
      <span className={`gap${answer ? ' filled' : ''}${tone ? ` ${tone}` : ''}`}>{answer ?? '\u00a0'}</span>
      {after && <GlossText text={after} />}
    </p>
  );
}
