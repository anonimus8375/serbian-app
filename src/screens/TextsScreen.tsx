import type { Course } from '../content/course.ts';
import { passageId } from '../content/passages.ts';
import type { PassageEx } from '../content/schema.ts';
import { nextPassage, passageDone, passageOpen, wordCount } from '../engine/passages.ts';
import type { Progress } from '../progress/progress.ts';
import { Icon } from '../ui/Icon.tsx';

const LEVELS = ['a1', 'a2', 'b1', 'b2'];

/** One text: on the path after its unit, and in the library. */
export function TextCard({ text, unitId, progress, onStart }: { text: PassageEx; unitId: string; progress: Progress; onStart: (unitId: string) => void }) {
  const open = passageOpen(progress, unitId);
  const done = progress.lessons[passageId(unitId)];
  return (
    <button className="card card-pressable row-card text-card" disabled={!open} onClick={() => onStart(unitId)}>
      <span className={`row-icon ${done ? 'c-green' : 'c-teal'}`}>
        <Icon name={open ? (done ? 'check' : 'headphones') : 'lock'} size={26} />
      </span>
      <span className="row-text">
        <h3 lang="sr-Latn">{text.title}</h3>
        <span className="muted">
          {text.genre} · {wordCount(text)} words{done ? ` · ${done.best}% right` : open ? '' : ` · opens after unit ${Number(unitId.slice(3))}`}
        </span>
      </span>
      <Icon name="chevron" size={20} className="faint" />
    </button>
  );
}

/** Every text of the course, by level. */
export function TextsScreen({ course, progress, onStart, onClose }: { course: Course; progress: Progress; onStart: (unitId: string) => void; onClose: () => void }) {
  const next = nextPassage(course, progress);
  const all = [...course.passages];
  return (
    <div className="lesson texts-screen">
      <div className="screen">
        <button className="back-link" onClick={onClose}>
          ‹ Back
        </button>
        <h1 className="screen-title">Stories</h1>
        <p className="muted">Longer texts: listen first, then read. Extra practice, so nothing on your path waits for them.</p>
        {next && (
          <section>
            <h2 className="section-label">Next for you</h2>
            <TextCard text={course.passages.get(next)!} unitId={next} progress={progress} onStart={onStart} />
          </section>
        )}
        {LEVELS.map((level) => {
          const here = all.filter(([u]) => u.startsWith(level));
          return (
            here.length > 0 && (
              <section key={level}>
                <h2 className="section-label">
                  {level.toUpperCase()} · {here.filter(([u]) => passageDone(progress, u)).length} of {here.length} done
                </h2>
                {here.map(([u, text]) => (
                  <TextCard key={u} text={text} unitId={u} progress={progress} onStart={onStart} />
                ))}
              </section>
            )
          );
        })}
      </div>
    </div>
  );
}
