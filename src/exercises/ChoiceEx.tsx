import { glossKey } from '../engine/gloss.ts';
import { hasCyrillic } from '../engine/cyrillic.ts';
import { CyrillicSign } from '../ui/CyrillicSign.tsx';
import { useCourse } from '../ui/CourseContext.tsx';
import { Options } from './Options.tsx';
import { Prompt } from './Prompt.tsx';
import type { ExerciseProps } from './types.ts';

/** A multiple-choice question; the question may be a Serbian word (flashcards). `quiet`: options are not read out. */
export function ChoiceEx({ ex, checked, onAnswer, quiet }: ExerciseProps<'choice'> & { quiet?: boolean }) {
  const course = useCourse();
  const cyrillic = hasCyrillic(ex.question);
  const serbianQuestion = course.glossary.has(glossKey(ex.question));
  return (
    <div className="choice-ex">
      {cyrillic ? (
        <CyrillicSign text={ex.question} />
      ) : serbianQuestion ? (
        <Prompt text={ex.question} lang="sr" color="purple" />
      ) : (
        <p className="question">{ex.question}</p>
      )}
      <Options options={ex.options} lang={ex.optionsLang} right={[ex.correct]} checked={checked} onAnswer={onAnswer} speak={!cyrillic && !quiet} />
    </div>
  );
}
