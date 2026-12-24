import { useEffect, useRef, useState } from 'react';

const ACCENTS = ['č', 'ć', 'š', 'ž', 'đ', 'dž'];

interface Props {
  lang: 'sr' | 'en';
  checked: boolean;
  placeholder: string;
  onChange: (answer: string | null) => void;
  onSubmit: () => void;
  rows?: number;
}

/** A text box for typed answers. Serbian gets accent keys (no long-press needed on phones). */
export function TextAnswer({ lang, checked, placeholder, onChange, onSubmit, rows = 3 }: Props) {
  const [text, setText] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);

  // Puts the phone keyboard away: it would cover the feedback and the Continue button.
  useEffect(() => {
    if (checked) ref.current?.blur();
  }, [checked]);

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
    <>
      <textarea
        ref={ref}
        className="type-box"
        value={text}
        placeholder={placeholder}
        lang={lang === 'sr' ? 'sr-Latn' : 'en'}
        autoCapitalize="sentences"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="done"
        readOnly={checked}
        rows={rows}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (text.trim()) onSubmit();
          }
        }}
      />
      {lang === 'sr' && (
        <div className="accent-keys">
          {ACCENTS.map((a) => (
            <button
              key={a}
              className="accent-key"
              disabled={checked}
              // Keep the keyboard open: don't steal focus from the text box.
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => insert(a)}
            >
              {a}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
