// The short meaning of a glossary entry, for exercises about a single word. The full
// entry may add an example ("fine (as object): platio sam kaznu"), which would give
// the Serbian away or simply be too long for a question.

export function shortMeaning(en: string): string {
  let out = '';
  let depth = 0;
  for (const ch of en) {
    if (ch === '(') depth++;
    // Everything after the first ";" or ":" is a second meaning or an example.
    if (depth === 0 && (ch === ';' || ch === ':')) break;
    out += ch;
    if (ch === ')') depth = Math.max(0, depth - 1);
  }
  out = out
    .replace(/\(([^()]*)\)/g, (_, inside: string) => {
      if (inside.includes('=') || /[“”"]/.test(inside)) return '';
      const label = inside.split(/[:;]/)[0].trim();
      return label ? `(${label})` : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
  return out || en;
}

/** "bread, loaf (object)" → ["bread|object", "loaf|object"]: to find words that mean the same. */
export function meaningParts(en: string): string[] {
  const short = shortMeaning(en).toLowerCase();
  const label = [...short.matchAll(/\(([^()]*)\)/g)].map((m) => m[1]).join(' ');
  return short
    .replace(/\([^()]*\)/g, ' ')
    .split(/[,/]/)
    .map((p) => p.replace(/[!?.…]/g, '').replace(/^\s*(a|an|the|to)\s+/, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((p) => `${p}|${label}`);
}

/** Its meanings whatever the form: words sharing one can't be each other's wrong option. */
export const bareParts = (en: string): string[] => meaningParts(en).map((p) => p.split('|')[0]);

export function overlaps(a: string, b: string): boolean {
  const other = new Set(bareParts(b));
  return bareParts(a).some((p) => other.has(p));
}
