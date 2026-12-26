import { Button } from '../ui/Button.tsx';
import { Icon } from '../ui/Icon.tsx';

interface Props {
  due: number;
  /** Questions left of today's reviews (see DAILY_REVIEW). */
  left: number;
  weak: number;
  learned: number;
  accuracy: number | null;
  /** Longer texts: done, open and in all. */
  texts: { done: number; open: number; all: number };
  onTexts: () => void;
  onStart: (mode: 'review' | 'weak' | 'listening' | 'sounds') => void;
}

export function ReviewScreen({ due, left, weak, learned, accuracy, texts, onTexts, onStart }: Props) {
  const empty = learned === 0;
  return (
    <div className="screen">
      <h1 className="screen-title">Review</h1>

      <section className="hero-card c-blue">
        <div className="hero-art" aria-hidden="true">
          <Icon name="review" size={48} />
        </div>
        <h2>{empty ? 'Nothing to review yet' : left > 0 ? `${left} ${left === 1 ? 'question' : 'questions'} today` : due > 0 ? 'Done for today!' : 'All caught up!'}</h2>
        <p>
          {empty
            ? 'Words and phrases from your lessons come back here right before you would forget them.'
            : left > 0
              ? due > left
                ? `${due} words and patterns are waiting. The ones that matter most come first, several in each question.`
                : 'These are due today. Reviews are unlimited: keep going as long as you like.'
              : due > 0
              ? `${due} more can wait: the ones that matter most come first tomorrow. Or keep going, there is no limit.`
              : 'Nothing is due. You can still practise: the words due soonest come first.'}
        </p>
        <Button block variant="outline" className="on-color" disabled={empty} onClick={() => onStart('review')}>
          {left > 0 ? 'Start review' : due > 0 ? 'Keep going' : 'Practise anyway'}
        </Button>
      </section>

      <button className="card card-pressable row-card" disabled={weak === 0} onClick={() => onStart('weak')}>
        <span className="row-icon c-red">
          <Icon name="target" size={26} />
        </span>
        <span className="row-text">
          <h3>Weak items</h3>
          <span className="muted">{weak > 0 ? `${weak} to get right again. Write one from memory on two days and it leaves this list` : 'Nothing weak right now'}</span>
        </span>
        <Icon name="chevron" size={20} className="faint" />
      </button>

      <button className="card card-pressable row-card" onClick={onTexts}>
        <span className="row-icon c-teal">
          <Icon name="headphones" size={26} />
        </span>
        <span className="row-text">
          <h3>Stories</h3>
          <span className="muted">{texts.open === 0 ? 'Longer texts to hear and read. The first opens soon.' : texts.open > texts.done ? `${texts.open - texts.done} waiting: listen, then read` : `${texts.done} of ${texts.all} done. More open as you go.`}</span>
        </span>
        <Icon name="chevron" size={20} className="faint" />
      </button>

      <button className="card card-pressable row-card" disabled={empty} onClick={() => onStart('listening')}>
        <span className="row-icon c-purple">
          <Icon name="speaker" size={26} />
        </span>
        <span className="row-text">
          <h3>Listening</h3>
          <span className="muted">Train your ear with what you know, short and long</span>
        </span>
        <Icon name="chevron" size={20} className="faint" />
      </button>

      <button className="card card-pressable row-card" onClick={() => onStart('sounds')}>
        <span className="row-icon c-orange">
          <Icon name="target" size={26} />
        </span>
        <span className="row-text">
          <h3>Similar sounds</h3>
          <span className="muted">
            <span lang="sr-Latn">naš</span> or <span lang="sr-Latn">nas</span>? <span lang="sr-Latn">veče</span> or <span lang="sr-Latn">veće</span>?
          </span>
        </span>
        <Icon name="chevron" size={20} className="faint" />
      </button>

      {accuracy !== null && <p className="muted center small">Right without help in reviews: {accuracy}%</p>}
    </div>
  );
}
