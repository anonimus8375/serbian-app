// Where things stand on the learning path, worked out before anything is drawn.
import type { PathNode } from '../engine/path.ts';

/** Sizes of the path in screens.css, in px (scripts/design.test.ts checks that they agree). */
export const PATH = { top: 42, bottom: 56, node: 72, checkpoint: 86, gap: 26, startAbove: 74, startBelow: 20 };

/** The card of a circle: how far it stands from it, and the room it leaves before the next unit's banner. */
export const CARD = { offset: 34, clear: 24 };

type Circle = Pick<PathNode, 'kind' | 'state'>;

/** Top and bottom of every circle of a unit, from the top of its path, and the height of the path. */
export function pathRows(circles: Circle[]): { rows: { top: number; bottom: number }[]; height: number } {
  let y = PATH.top;
  const rows = circles.map(({ kind, state }) => {
    const top = y + (state === 'current' ? PATH.startAbove : 0);
    const bottom = top + (kind === 'checkpoint' ? PATH.checkpoint : PATH.node);
    y = bottom + (state === 'current' ? PATH.startBelow : 0) + PATH.gap;
    return { top, bottom };
  });
  return { rows, height: y - PATH.gap + PATH.bottom };
}

/**
 * The side of a circle its card opens on: below, or above where it would reach past the end of the unit's path,
 * onto the unit's text or the banner of the next unit.
 */
export function cardSide(circles: Circle[], index: number, cardHeight: number): 'below' | 'above' {
  const { rows, height } = pathRows(circles);
  return rows[index].bottom + CARD.offset + cardHeight + CARD.clear <= height ? 'below' : 'above';
}
