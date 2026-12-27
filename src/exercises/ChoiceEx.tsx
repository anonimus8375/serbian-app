import { questionParts } from '../content/texts.ts';
import { glossKey } from '../engine/gloss.ts';
import { hasCyrillic } from '../engine/cyrillic.ts';
import { CyrillicSign } from '../ui/CyrillicSign.tsx';
import { useCourse } from '../ui/CourseContext.tsx';
import { Options } from './Options.tsx';
import { Prompt } from './Prompt.tsx';
import type { ExerciseProps } from './types.ts';

/**
 * A multiple-choice question. Its Serbian, a word (flashcards), a sentence or the whole question,
 * is heard and shown in a bubble. `quiet`: options are not read out.
 */
export function ChoiceEx({ ex, checked, onAnswer, quiet }: ExerciseProps<'choice'> & { quiet?: boolean }) {
  const course = useCourse();
  const cyrillic = hasCyrillic(ex.question);
  const isWord = (text: string) => course.glossary.has(glossKey(text));
  const parts = questionParts(ex.question);
  const { sr, en } = !cyrillic && !parts.sr && isWord(ex.question) ? { sr: ex.question, en: '' } : parts;
  return (
    <div className="choice-ex">
      {cyrillic ? (
        <CyrillicSign text={ex.question} />
      ) : (
        <>
          {/* A word asked by itself can't be looked up before answering: that would be the answer. */}
          {sr && <Prompt text={sr} lang="sr" color="purple" tap={checked || !isWord(sr.replace(/[.!?…]+$/, ''))} />}
          {en && <p className="question">{en}</p>}
        </>
      )}
      <Options options={ex.options} lang={ex.optionsLang} right={[ex.correct]} checked={checked} onAnswer={onAnswer} speak={!cyrillic && !quiet} />
    </div>
  );
}
