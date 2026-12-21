import { speak } from '../audio/voices.ts';
import { Icon } from '../ui/Icon.tsx';
import { toast } from '../ui/toast.tsx';

export function SpeakButton({ text, small = false }: { text: string; small?: boolean }) {
  return (
    <button
      className={`icon-btn speak-btn${small ? ' small' : ''}`}
      aria-label="Listen"
      onClick={async () => {
        if (!(await speak(text))) toast('No Serbian voice on this device. See Me → Device check.');
      }}
    >
      <Icon name="speaker" size={small ? 20 : 24} />
    </button>
  );
}
