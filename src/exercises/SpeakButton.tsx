import type { NeuralVoice } from '../audio/clipKey.ts';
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
  voice?: NeuralVoice;
  slow?: boolean;
  big?: boolean;
  /** Only this sentence of a longer line. */
  part?: number;
}

export function SpeakButton({ text, small = false, voice, slow = false, big = false, part }: SpeakButtonProps) {
  const size = big ? (slow ? 34 : 48) : small ? 20 : 26;
  return (
    <button
      className={`icon-btn speak-btn${small ? ' small' : ''}${big ? ' big' : ''}${slow ? ' slow' : ''}`}
      aria-label={slow ? 'Listen slowly' : 'Listen'}
      onClick={() => say(text, { voice, slow, part })}
    >
      <Icon name={slow ? 'snail' : 'speaker'} size={size} />
    </button>
  );
}
