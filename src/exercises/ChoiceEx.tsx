import { glossKey } from '../engine/gloss.ts';
import { useCourse } from '../ui/CourseContext.tsx';
import { Options } from './Options.tsx';
import { Prompt } from './Prompt.tsx';
import type { ExerciseProps } from './types.ts';

/** A multiple-choice question; the question may be a Serbian word (flashcards). */
export function ChoiceEx({ ex, checked, onAnswer }: ExerciseProps<'choice'>) {
  const course = useCourse();
  const serbianQuestion = course.glossary.has(glossKey(ex.question));
  return (
    <div className="choice-ex">
      {serbianQuestion ? (
        <Prompt text={ex.question} lang="sr" color="purple" />
      ) : (
        <p className="question">{ex.question}</p>
      )}
      <Options options={ex.options} lang={ex.optionsLang} right={[ex.correct]} checked={checked} onAnswer={onAnswer} />
    </div>
  );
}
