// Reads content/answers.txt: what else counts as right (the file itself explains the format).
import { Answers, NO_ANSWERS } from '../src/content/answers.ts';
import { promptKey } from '../src/content/texts.ts';
import { normalize } from '../src/engine/answer.ts';

export class AnswersError extends Error {}

/** "Mogu li [sesti/da sednem] (ovde)" → every sentence it stands for. */
export function expand(pattern: string): string[] {
  const choice = /\[([^[\]]+)\]/.exec(pattern);
  if (choice) return choice[1].split('/').flatMap((c) => expand(pattern.replace(choice[0], c.trim())));
  const optional = /\(([^()]+)\)/.exec(pattern);
  if (optional) return [optional[1], ''].flatMap((c) => expand(pattern.replace(optional[0], c)));
  return [pattern.replace(/\s+/g, ' ').trim()];
}

const list = (text: string) => text.split(' | ').map((s) => s.trim()).filter(Boolean);

/** `prompts`: every English sentence the course asks to have written in Serbian, with its model answers. */
export function compileAnswers(text: string, prompts: ReadonlyMap<string, readonly string[]>): Answers {
  const out: Answers = structuredClone(NO_ANSWERS);
  let section = '';
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    const fail = (why: string): never => {
      throw new AnswersError(`line ${i + 1}: ${why}: "${line}"`);
    };
    if (line.startsWith('## ')) {
      section = line.slice(3).trim();
      return;
    }
    if (!line || line.startsWith('#')) return;
    switch (section) {
      case 'same':
      case 'english same': {
        const group = list(line);
        if (group.length < 2) fail('needs two or more, with " | " between them');
        (section === 'same' ? out.same : out.sameEnglish).push(group);
        break;
      }
      case 'gender': {
        const [m, f, more] = line.split(' = ');
        if (!m || !f || more) fail('write "he = she"');
        out.gender.push([m.toLowerCase(), f.toLowerCase()]);
        break;
      }
      case 'imperatives':
        out.imperatives.push(...line.split(/\s+/));
        break;
      case 'sentences': {
        const waiting = line.startsWith('? ');
        const at = line.indexOf(' = ');
        if (at < 0) fail('write "English = Serbian | Serbian"');
        const prompt = line.slice(waiting ? 2 : 0, at).trim();
        const models = prompts.get(promptKey(prompt));
        if (!models) return fail('no exercise asks for this English sentence');
        const answers = list(line.slice(at + 3)).flatMap(expand);
        const known = new Set(models.map(normalize));
        const extra = [...new Set(answers)].filter((a) => !known.has(normalize(a)));
        if (!extra.length) return; // the lesson has it by now
        const to = waiting ? out.toReview : out.sentences;
        if (to[prompt]) fail('this English sentence is here twice');
        to[prompt] = extra;
        break;
      }
      default:
        fail('no section above it');
    }
  });
  return Answers.parse(out);
}
