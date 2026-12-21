import { useRef, useState } from 'react';
import { Avatar } from '../ui/Avatar.tsx';
import { GlossText } from '../ui/GlossText.tsx';

const ACCENTS = ['č', 'ć', 'š', 'ž', 'đ', 'dž'];

interface Props {
  prompt: string;
  checked: boolean;
  onChange: (answer: string | null) => void;
  onSubmit: () => void;
}

/** Type the Serbian sentence. Accent keys help on phones (no long-press needed). */
export function TypeTranslation({ prompt, checked, onChange, onSubmit }: Props) {
  const [text, setText] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);

  const set = (value: string) => {
    setText(value);
    onChange(value.trim() ? value : null);
  };

  const insert = (chars: string) => {
    const el = ref.current;
    if (!el) return;
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    set(text.slice(0, start) + chars + text.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + chars.length, start + chars.length);
    });
  };

  return (
    <div className="type-ex">
      <div className="chat-row them">
        <div className="chat-who">
          <Avatar color="teal" />
        </div>
        <div className="bubble">
          <GlossText text={prompt} lang="en" />
        </div>
      </div>

      <textarea
        ref={ref}
        className="type-box"
        value={text}
        placeholder="Type in Serbian"
        lang="sr-Latn"
        autoCapitalize="sentences"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="done"
        readOnly={checked}
        rows={3}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (text.trim()) onSubmit();
          }
        }}
      />

      <div className="accent-keys">
        {ACCENTS.map((a) => (
          <button
            key={a}
            className="accent-key"
            disabled={checked}
            // Keep the keyboard open: don't steal focus from the textarea.
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => insert(a)}
          >
            {a}
          </button>
        ))}
      </div>
    </div>
  );
}
