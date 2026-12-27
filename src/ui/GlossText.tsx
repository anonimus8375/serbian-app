import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { segment, withPunctuation, type Piece } from '../engine/gloss.ts';
import { speakNow } from '../audio/voices.ts';

interface Gloss {
  sr: Record<string, string>;
  en: Record<string, string>;
  /** Is this place in the exercise the first ever to show the word (see firstseen.ts)? */
  isNew: (key: string, place: string, card?: boolean) => boolean;
  /** Told when help is taken: the Serbian looked up, or nothing for a whole translation. */
  onHelp?: (serbian?: string) => void;
  /** A test: no hints and no translations until it is answered. */
  closed?: boolean;
}

const GlossContext = createContext<Gloss>({ sr: {}, en: {}, isNew: () => false });

export function GlossProvider({ value, children }: { value: Gloss; children: ReactNode }) {
  return <GlossContext.Provider value={value}>{children}</GlossContext.Provider>;
}

export const useGloss = () => useContext(GlossContext);

interface OpenHint {
  index: number;
  rect: DOMRect;
  meaning: string;
  isNew: boolean;
}

/**
 * Text whose known words are underlined: tap one to see its meaning (and hear it,
 * for Serbian). A word never seen before gets a highlighter. With interactive=false (inside a
 * button), words are only highlighted; highlight={false} where it would give an answer away.
 */
export function GlossText({ text, lang = 'sr', interactive = true, highlight = true }: { text: string; lang?: 'sr' | 'en'; interactive?: boolean; highlight?: boolean }) {
  const gloss = useGloss();
  const dict = lang === 'sr' ? gloss.sr : gloss.en;
  const segments = useMemo(() => withPunctuation(segment(text, (k) => k in dict)), [text, dict]);
  const [open, setOpen] = useState<OpenHint | null>(null);
  const root = useRef<HTMLSpanElement>(null);

  return (
    <span ref={root} className="gloss-text" lang={lang === 'sr' ? 'sr-Latn' : 'en'}>
      {segments.map((s, i) => {
        if (!s.key) return s.text;
        const isNew = highlight && lang === 'sr' && gloss.isNew(s.key, `${text}/${i}`);
        const cls = `gloss${isNew ? ' is-new' : ''}${open?.index === i ? ' is-open' : ''}`;
        if (!interactive) {
          return (
            <Glued key={i} piece={s}>
              <span className={cls}>{s.text}</span>
            </Glued>
          );
        }
        const key = s.key;
        return (
          <Glued key={i} piece={s}>
            {/* Not a <button>: browsers make that a solid block, and a long phrase could not wrap. */}
            <span
              role="button"
              tabIndex={0}
              className={cls}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                e.currentTarget.click();
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (open?.index === i) return setOpen(null);
                gloss.onHelp?.(lang === 'sr' ? key : dict[key]);
                if (lang === 'sr') speakNow(s.text); // inside the tap, as iOS requires
                const word = e.currentTarget;
                // Over two lines: point at the line that was tapped.
                const line = [...word.getClientRects()].find((r) => e.clientY >= r.top && e.clientY <= r.bottom);
                setOpen({ index: i, rect: line ?? word.getBoundingClientRect(), meaning: dict[key], isNew });
              }}
            >
              {s.text}
            </span>
          </Glued>
        );
      })}
      {open && <HintBubble hint={open} owner={root} onClose={() => setOpen(null)} />}
    </span>
  );
}

/** A word with the punctuation touching it. A phrase may wrap between its words. */
function Glued({ piece, children }: { piece: Piece; children: ReactNode }) {
  const { before = '', text, after = '' } = piece;
  if (!before && !after) return children;
  return (
    <span className={text.includes(' ') ? undefined : 'glued'}>
      {before}
      {children}
      {after}
    </span>
  );
}

function HintBubble({ hint, owner, onClose }: { hint: OpenHint; owner: RefObject<HTMLElement | null>; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; arrow: number; below: boolean } | null>(null);

  // Place above the word (below if there is no room), kept inside the screen.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const margin = 12;
    const centre = hint.rect.left + hint.rect.width / 2;
    const left = Math.min(Math.max(centre - width / 2, margin), window.innerWidth - width - margin);
    const below = hint.rect.top - height - 12 < margin;
    const top = below ? hint.rect.bottom + 12 : hint.rect.top - height - 12;
    setPos({ top, left, arrow: centre - left, below });
  }, [hint]);

  useEffect(() => {
    // Taps on another word of the same text are handled by that word's own click.
    const close = (e: Event) => {
      const word = e.type === 'pointerdown' && (e.target as Element | null)?.closest?.('.gloss');
      if (word && owner.current?.contains(word)) return;
      onClose();
    };
    const t = setTimeout(() => {
      document.addEventListener('pointerdown', close);
      window.addEventListener('scroll', close, true);
    });
    return () => {
      clearTimeout(t);
      document.removeEventListener('pointerdown', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [onClose, owner]);

  return createPortal(
    <div
      ref={ref}
      className={`hint-bubble${pos?.below ? ' below' : ''}`}
      role="tooltip"
      style={pos ? { top: pos.top, left: pos.left, ['--arrow' as string]: `${pos.arrow}px` } : { visibility: 'hidden', top: 0, left: 0 }}
    >
      {hint.isNew && <span className="hint-new">✦ New word</span>}
      <span>{hint.meaning}</span>
    </div>,
    document.body,
  );
}
