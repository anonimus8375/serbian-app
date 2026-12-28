import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pathNodes, type PathNode } from '../src/engine/path.ts';
import { emptyProgress } from '../src/progress/progress.ts';
import { CARD, cardSide, pathRows } from '../src/ui/pathLayout.ts';
import { loadCourseFromDisk } from './load-course.ts';

const course = loadCourseFromDisk();
const css = readFileSync('src/styles/screens.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** The declarations of one rule of screens.css. */
const rule = (selector: string) => {
  const at = css.indexOf(`\n${selector} {`);
  expect(at, selector).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf('}', at));
};
const z = (selector: string) => Number(/z-index: (\d+)/.exec(rule(selector))?.[1]);

/** The circles of each unit, with every state a circle can be in while the learner works through it. */
const units = course.units.map((unit) => pathNodes({ ...course, units: [unit] }, emptyProgress('2026-12-28')).filter((n) => n.unit === unit));
const during = (circles: PathNode[]) =>
  [...circles.map((_, now) => now), circles.length].map((now) =>
    circles.map(({ kind }, i) => ({ kind, state: i < now ? ('done' as const) : i === now ? ('current' as const) : ('locked' as const) })),
  );

describe('the card of a circle on the path', () => {
  // The tallest one is 230 px on a 320 px screen; the shortest, "locked", about 90.
  it.each([90, 115, 190, 230, 300])('never reaches the next unit or its own banner (%i px tall)', (tall) => {
    let checked = 0;
    for (const circles of units.flatMap(during)) {
      const { rows, height } = pathRows(circles);
      circles.forEach((_, i) => {
        const above = cardSide(circles, i, tall) === 'above';
        const top = above ? rows[i].top - CARD.offset - tall : rows[i].bottom + CARD.offset;
        if (top < 0 || top + tall + CARD.clear > height) expect.fail(`circle ${i + 1} of ${circles.length}: ${top} to ${top + tall} of ${height}`);
        checked++;
      });
    }
    expect(checked).toBeGreaterThan(20_000);
  });

  it('opens above the trophy at the end of a unit, below the first lesson', () => {
    for (const circles of units) {
      expect(cardSide(circles, circles.length - 1, 190)).toBe('above');
      expect(cardSide(circles, 0, 190)).toBe('below');
    }
  });
});

describe('screens.css', () => {
  it('puts the card where the layout counts it', () => {
    expect(rule('.node-pop')).toContain(`top: calc(100% + ${CARD.offset}px)`);
    expect(rule('.node-pop.above')).toContain(`bottom: calc(100% + ${CARD.offset}px)`);
  });

  it('keeps the order of the layers: card, banner, level and points, tab bar, sheets', () => {
    const uiCss = readFileSync('src/styles/ui.css', 'utf8');
    const uiZ = (selector: string) => Number(/z-index: (\d+)/.exec(uiCss.slice(uiCss.indexOf(`\n${selector} {`)))?.[1]);
    const layers = [z('.node-start'), z('.node-pop'), z('.unit-banner'), z('.statsbar'), uiZ('.tabbar'), uiZ('.sheet-backdrop')];
    expect(layers.every((n, i) => n > 0 && (i === 0 || n > layers[i - 1])), layers.join(' < ')).toBe(true);
  });
});
