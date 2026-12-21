import { speakFailureMessage, speakNow } from '../audio/voices.ts';
import { Icon } from '../ui/Icon.tsx';
import { toast } from '../ui/toast.tsx';

/** Speaks Serbian text. Speech starts inside the tap handler, as iOS requires. */
export function say(text: string, opts?: { slow?: boolean }): void {
  const message = speakFailureMessage(speakNow(text, opts));
  if (message) toast(message);
}

export function SpeakButton({ text, small = false }: { text: string; small?: boolean }) {
  return (
    <button className={`icon-btn speak-btn${small ? ' small' : ''}`} aria-label="Listen" onClick={() => say(text)}>
      <Icon name="speaker" size={small ? 20 : 24} />
    </button>
  );
}
