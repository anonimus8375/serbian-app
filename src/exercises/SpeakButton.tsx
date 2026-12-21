import { speakFailureMessage, speakNow, type SpeakOptions } from '../audio/voices.ts';
import { Icon } from '../ui/Icon.tsx';
import { toast } from '../ui/toast.tsx';

/** Speaks Serbian text. Speech starts inside the tap handler, as iOS requires. */
export function say(text: string, opts?: SpeakOptions): void {
  const message = speakFailureMessage(speakNow(text, opts));
  if (message) toast(message);
}

interface SpeakButtonProps {
  text: string;
  small?: boolean;
  gender?: 'f' | 'm';
  slow?: boolean;
  big?: boolean;
}

export function SpeakButton({ text, small = false, gender, slow = false, big = false }: SpeakButtonProps) {
  const size = big ? (slow ? 30 : 44) : small ? 20 : 24;
  return (
    <button
      className={`icon-btn speak-btn${small ? ' small' : ''}${big ? ' big' : ''}${slow ? ' slow' : ''}`}
      aria-label={slow ? 'Listen slowly' : 'Listen'}
      onClick={() => say(text, { gender, slow })}
    >
      <Icon name={slow ? 'snail' : 'speaker'} size={size} />
    </button>
  );
}
