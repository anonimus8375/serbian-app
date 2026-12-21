import { Button } from '../ui/Button.tsx';
import { Icon } from '../ui/Icon.tsx';
import { toast } from '../ui/toast.tsx';

export function ReviewScreen({ onPractice }: { onPractice: () => void }) {
  return (
    <div className="screen">
      <h1 className="screen-title">Review</h1>

      <section className="hero-card c-blue">
        <div className="hero-art" aria-hidden="true">
          <Icon name="review" size={44} />
        </div>
        <h2>Daily review</h2>
        <p>Words and phrases come back right before you would forget them.</p>
        <Button block variant="outline" className="on-color" onClick={onPractice}>
          Start review
        </Button>
      </section>

      <button className="card card-pressable row-card" onClick={onPractice}>
        <span className="row-icon c-red">
          <Icon name="target" size={26} />
        </span>
        <span className="row-text">
          <h3>Weak items</h3>
          <span className="muted">Practise the things you got wrong</span>
        </span>
        <Icon name="chevron" size={20} className="faint" />
      </button>

      <button className="card card-pressable row-card" onClick={() => toast('Listening practice arrives in phase 3.')}>
        <span className="row-icon c-purple">
          <Icon name="speaker" size={26} />
        </span>
        <span className="row-text">
          <h3>Listening</h3>
          <span className="muted">Train your ear with what you know</span>
        </span>
        <Icon name="chevron" size={20} className="faint" />
      </button>
    </div>
  );
}
