import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * Elements marked `data-glide="id"` travel from their old place to their new one when the
 * layout changes. Call the returned function just before the change. Display only.
 */
export function useGlide(box: RefObject<HTMLElement | null>): () => void {
  const before = useRef<Map<string, DOMRect> | null>(null);
  const items = useCallback(() => [...(box.current?.querySelectorAll<HTMLElement>('[data-glide]') ?? [])], [box]);

  useLayoutEffect(() => {
    const from = before.current;
    before.current = null;
    if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const el of items()) {
      const old = from.get(el.dataset.glide!);
      if (!old) continue;
      const now = el.getBoundingClientRect();
      const [dx, dy] = [old.left - now.left, old.top - now.top];
      if (Math.abs(dx) + Math.abs(dy) < 1) continue;
      el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], {
        duration: 260,
        easing: 'cubic-bezier(0.25, 1.15, 0.4, 1)',
      });
    }
  });

  return useCallback(() => {
    before.current = new Map(items().map((el) => [el.dataset.glide!, el.getBoundingClientRect()]));
  }, [items]);
}
