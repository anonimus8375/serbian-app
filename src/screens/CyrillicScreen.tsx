import { AZBUKA } from '../engine/cyrillic.ts';
import { letterPair } from '../engine/cyrillicSession.ts';
import type { CyrillicLesson, CyrillicModule } from '../content/cyrillic.ts';
import type { Progress } from '../progress/progress.ts';
import { Icon } from '../ui/Icon.tsx';

const doneIn = (module: CyrillicModule, progress: Progress) => module.lessons.filter((l) => progress.lessons[l.id]).length;

/** Way into the optional module; locked until the learner reaches B2. */
export function CyrillicCard({ module, progress, open, onOpen }: { module: CyrillicModule; progress: Progress; open: boolean; onOpen: () => void }) {
  const done = doneIn(module, progress);
  return (
    <button className="card card-pressable row-card cyr-card" disabled={!open} onClick={onOpen}>
      <span className="row-icon c-red cyr" aria-hidden="true">
        {open ? 'Ћ' : <Icon name="lock" size={26} />}
      </span>
      <span className="row-text">
        <h3>Ćirilica: read the other alphabet</h3>
        <span className="muted">
          {!open ? 'Optional. Unlocks when you reach B2.' : done ? `${done} of ${module.lessons.length} lessons done` : 'Optional. Signs, menus, papers: reading only, no new words.'}
        </span>
      </span>
      <Icon name="chevron" size={20} className="faint" />
    </button>
  );
}

/** The module's lessons, in order, and the whole alphabet. */
export function CyrillicScreen({
  module,
  progress,
  onStart,
  onClose,
}: {
  module: CyrillicModule;
  progress: Progress;
  onStart: (lesson: CyrillicLesson) => void;
  onClose: () => void;
}) {
  const done = doneIn(module, progress);
  return (
    <div className="lesson cyr-screen">
      <div className="screen">
        <button className="back-link" onClick={onClose}>
          ‹ Back
        </button>
        <h1 className="screen-title">Ćirilica</h1>
        <p className="muted">Reading only. Every word is one you already know, in its other clothes.</p>
        {module.lessons.map((lesson, i) => {
          const isDone = !!progress.lessons[lesson.id];
          const locked = !isDone && i > done;
          return (
            <button key={lesson.id} className="card card-pressable row-card" disabled={locked} onClick={() => onStart(lesson)}>
              <span className={`row-icon ${isDone ? 'c-green' : 'c-red'}`}>
                <Icon name={locked ? 'lock' : isDone ? 'check' : 'star'} size={26} />
              </span>
              <span className="row-text">
                <h3>{lesson.title}</h3>
                <span className="muted">{lesson.summary}</span>
              </span>
              <Icon name="chevron" size={20} className="faint" />
            </button>
          );
        })}

        <h3 className="section-label">The whole alphabet</h3>
        <ul className="azbuka">
          {AZBUKA.map((l) => (
            <li key={l}>
              <span className="cyr" lang="sr-Cyrl">
                {letterPair(l)}
              </span>
              <span className="muted" lang="sr-Latn">
                {l}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
