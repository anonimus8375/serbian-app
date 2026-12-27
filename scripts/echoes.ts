// Conversations in which somebody only gives back what they were told ("Dobar dan!" / "Dobar dan!").
// Used by the validator and the tests: a greeting is returned with something to go on with.
import type { Course } from '../src/content/course.ts';

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L} ]/gu, '').replace(/\s+/g, ' ').trim();

export function echoes(course: Course): string[] {
  const out: string[] = [];
  const same = (where: string, line: string, reply: string) => {
    if (plain(line) === plain(reply)) out.push(`${where}: "${reply}" only repeats "${line}". Let the reply add something.`);
  };
  for (const unit of course.units) {
    for (const { id, exercises } of [...unit.lessons, ...(unit.checkpoint ? [{ id: `${unit.id}-checkpoint`, exercises: unit.checkpoint.exercises }] : [])]) {
      for (const ex of exercises) {
        const where = `${id}/${ex.id}`;
        if (ex.type === 'conversation') ex.lines.forEach((l, i) => i && same(where, ex.lines[i - 1].text, l.text));
        if (ex.type === 'dialogue') same(where, ex.line, ex.options[ex.correct]);
        if (ex.type === 'roleplay') {
          for (const node of Object.values(ex.nodes)) {
            // One plain answer among several is fine, as long as there is another way.
            const right = node.replies.filter((r) => !r.wrong);
            if (right.length && right.every((r) => plain(r.text) === plain(node.line))) same(where, node.line, right[0].text);
          }
        }
      }
    }
  }
  return out;
}
