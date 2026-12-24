import { Button } from '../ui/Button.tsx';
import { Icon } from '../ui/Icon.tsx';

interface Props {
  due: number;
  weak: number;
  learned: number;
  accuracy: number | null;
  onStart: (mode: 'review' | 'weak' | 'listening') => void;
}

export function ReviewScreen({ due, weak, learned, accuracy, onStart }: Props) {
  const empty = learned === 0;
  return (
    <div className="screen">
      <h1 className="screen-title">Review</h1>

      <section className="hero-card c-blue">
        <div className="hero-art" aria-hidden="true">
          <Icon name="review" size={48} />
        </div>
        <h2>{empty ? 'Nothing to review yet' : due > 0 ? `${due} to review` : 'All caught up!'}</h2>
        <p>
          {empty
            ? 'Words and phrases from your lessons come back here right before you would forget them.'
            : due > 0
              ? 'These are due today. Reviews are unlimited: keep going as long as you like.'
              : 'Nothing is due. You can still practise: the words due soonest come first.'}
        </p>
        <Button block variant="outline" className="on-color" disabled={empty} onClick={() => onStart('review')}>
          {due > 0 ? 'Start review' : 'Practise anyway'}
        </Button>
      </section>

      <button className="card card-pressable row-card" disabled={weak === 0} onClick={() => onStart('weak')}>
        <span className="row-icon c-red">
          <Icon name="target" size={26} />
        </span>
        <span className="row-text">
          <h3>Weak items</h3>
          <span className="muted">{weak > 0 ? `${weak} ${weak === 1 ? 'thing' : 'things'} you got wrong` : 'Nothing weak right now'}</span>
        </span>
        <Icon name="chevron" size={20} className="faint" />
      </button>

      <button className="card card-pressable row-card" disabled={empty} onClick={() => onStart('listening')}>
        <span className="row-icon c-purple">
          <Icon name="speaker" size={26} />
        </span>
        <span className="row-text">
          <h3>Listening</h3>
          <span className="muted">Train your ear with what you know</span>
        </span>
        <Icon name="chevron" size={20} className="faint" />
      </button>

      {accuracy !== null && <p className="muted center small">Review accuracy so far: {accuracy}%</p>}
    </div>
  );
}
