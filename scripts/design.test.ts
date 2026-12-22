// The design rules in src/styles/tokens.css: text stays readable in light and dark, and
// the other style sheets use the rules instead of inventing colours and corners.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = (name: string) => readFileSync(new URL(`../src/styles/${name}`, import.meta.url), 'utf8');
const tokens = css('tokens.css');
const [lightCss, darkCss] = tokens.split('@media (prefers-color-scheme: dark)');
const colours = (text: string) => Object.fromEntries([...text.matchAll(/--([a-z-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
const light = colours(lightCss);
const dark = { ...light, ...colours(darkCss) };

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('design rules', () => {
  for (const [mode, c] of [['light', light], ['dark', dark]] as const) {
    it(`text is readable in ${mode} mode`, () => {
      const pairs: [string, string][] = [
        ...['blue', 'purple', 'green', 'red', 'orange', 'teal', 'pink'].map((u): [string, string] => ['#ffffff', c[u]]),
        [c['on-gold'], c.gold],
        ...['blue', 'purple', 'green', 'red', 'orange', 'gold'].map((u): [string, string] => [c[`${u}-ink`], c[`${u}-soft`]]),
        ...['ink', 'ink-soft', 'ink-faint', 'blue-ink', 'purple-ink', 'red-ink', 'orange-ink', 'gold-ink'].flatMap((t): [string, string][] => [
          [c[t], c.bg],
          [c[t], c.surface],
        ]),
        [c['ink-soft'], c.sunk],
      ];
      const weak = pairs.filter(([a, b]) => contrast(a, b) < 4.5).map(([a, b]) => `${a} on ${b}: ${contrast(a, b).toFixed(2)}`);
      expect(weak).toEqual([]);
    });
  }

  it('every rule used exists', () => {
    const known = new Set([...tokens.matchAll(/--([a-z0-9-]+):/g)].map((m) => m[1]));
    const missing: string[] = [];
    for (const file of readdirSync(new URL('../src/styles/', import.meta.url))) {
      const text = css(file);
      const local = new Set([...text.matchAll(/--([a-z0-9-]+):/g)].map((m) => m[1]));
      for (const [, name] of text.matchAll(/var\(--([a-z0-9-]+)\)/g)) {
        // Set by a component, or by the press and theme rules in base.css.
        if (!known.has(name) && !local.has(name) && !['x', 'r', 'drift', 'u', 'u-edge', 'd'].includes(name)) missing.push(`${file}: --${name}`);
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });

  it('the path heights in LearnScreen match the style sheet', () => {
    const screen = readFileSync(new URL('../src/screens/LearnScreen.tsx', import.meta.url), 'utf8');
    const px = (selector: string, prop: string) => {
      const rule = css('screens.css').split(`\n${selector} {`)[1].split('}')[0];
      return [...rule.split(`\n  ${prop}:`)[1].split(';')[0].matchAll(/(\d+)(?:px| |$)/g)].map((m) => Number(m[1]));
    };
    const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
    const want = `padding: ${sum(px('.path', 'padding'))}, node: ${px('.node', 'height')[0]}, checkpoint: ${px('.node.checkpoint', 'height')[0]}, gap: ${px('.path', 'gap')[0]}, start: ${sum(px('.node-row.has-start', 'margin'))}`;
    expect(screen).toContain(`{ ${want} }`);
  });

  it('text sizes come from the scale, apart from the big Serbian sentences', () => {
    const odd = readdirSync(new URL('../src/styles/', import.meta.url)).flatMap((f) => [...css(f).matchAll(/font-size: (?!var)([^;]+);/g)].map((m) => `${f}: ${m[1]}`));
    expect(odd.length, odd.join(', ')).toBeLessThanOrEqual(7);
  });
});
