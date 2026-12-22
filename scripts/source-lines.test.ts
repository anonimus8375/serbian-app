// Checks the authoring sources for practice lines whose English does not cover the whole
// Serbian line (for example "Question? Answer. = Answer."): every sentence break in the
// Serbian must have one in the English too. Alternatives (|| and /) are checked separately.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = join(import.meta.dirname, '..', 'content', 'source');
const breaks = (s: string) => (s.match(/[.!?…]\s+\p{Lu}/gu) ?? []).length;

describe('practice lines', () => {
  it('translate the whole Serbian line', () => {
    const problems: string[] = [];
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.txt'))) {
      readFileSync(join(dir, file), 'utf8').split(/\r?\n/).forEach((line, i) => {
        const m = /^s [a-z-]+: (.*?) = (.*)$/.exec(line);
        if (!m) return;
        const sr = m[1].split('||')[0].trim();
        const en = m[2].split(' / ')[0].trim();
        if (breaks(sr) > breaks(en)) problems.push(`${file}:${i + 1} ${line}`);
      });
    }
    expect(problems).toEqual([]);
  });
});
