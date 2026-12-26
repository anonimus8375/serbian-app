// Content validation shared by the CLI script and the tests.
import { glossKey, keysIn, segment } from '../engine/gloss.ts';
import { Characters, Unit, Vocab, type Exercise, type Unit as UnitT } from './schema.ts';
import { serbianTexts, tileWords } from './texts.ts';

export interface ContentFile {
  /** Path shown in error messages, e.g. "content/units/a1-01.json". */
  path: string;
  data: unknown;
}

export interface ContentFiles {
  vocab: ContentFile;
  characters: ContentFile;
  units: ContentFile[];
}

export const CYRILLIC = /[Ѐ-ӿԀ-ԯ]/;

/** Croatian or ijekavian words that slip in easily; the course is ekavian Serbian. */
const NOT_SERBIAN_WORDS = [
  'jučer', 'tjedan', 'tjedna', 'tjedno', 'kruh', 'kruha', 'kava', 'kavu', 'kave', 'tisuća', 'tisuću',
  'vlak', 'vlakom', 'kazalište', 'glazba', 'glazbu', 'sveučilište', 'obitelj', 'kuhati', 'kuham', 'kuhaš',
  'mlijeko', 'mlijeka', 'lijepo', 'lijep', 'lijepa', 'htio', 'htjela', 'sretan', 'sretna', 'točno', 'tko',
  'mjesec', 'mjesta', 'vrijeme', 'uvijek', 'dijete', 'nogomet', 'kino', 'dućan', 'rajčica', 'krumpir',
  'mrkva', 'zrakoplov', 'ljeto', 'bijel', 'bijela', 'bijeli', 'cijena', 'lijevo', 'pjesma', 'vjerojatno',
  'kolodvor', 'španjolska', 'njemačka', 'španjolka', 'talijan', 'talijanski', 'siječanj', 'veljača',
  'ožujak', 'travanj', 'svibanj', 'lipanj', 'srpanj', 'kolovoz', 'rujan', 'listopad', 'prosinac',
];
export const NOT_SERBIAN = new RegExp(`(?<!\\p{L})(${NOT_SERBIAN_WORDS.join('|')})(?!\\p{L})`, 'iu');

/** Formats a zod issue path as $.lessons[0].title */
function formatPath(path: readonly PropertyKey[]): string {
  return '$' + path.map((p) => (typeof p === 'number' ? `[${p}]` : `.${String(p)}`)).join('');
}

/** Every string anywhere in the value, with a JSON-path-like location. */
function* strings(value: unknown, at = '$'): Generator<[string, string]> {
  if (typeof value === 'string') {
    yield [at, value];
  } else if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) yield* strings(value[i], `${at}[${i}]`);
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) yield* strings(v, `${at}.${k}`);
  }
}

const NAME_ENDINGS = new Set(['', 'a', 'e', 'i', 'o', 'u', 'om', 'oj', 'em', 'in', 'ina', 'ine', 'ino', 'inu', 'ov', 'ova', 'ove', 'ovo', 'ovu']);

/** A character's name in another case: Ana → Anu, Ani, Anom; Marko → Marka, Markom. */
export function isNameForm(word: string, names: string[]): boolean {
  if (word[0] !== word[0].toUpperCase()) return false;
  const w = glossKey(word);
  return names.some((n) => {
    const stem = /[aeiou]$/.test(n) ? n.slice(0, -1) : n;
    return w.startsWith(stem) && NAME_ENDINGS.has(w.slice(stem.length));
  });
}

/** Checks that make sense only for one exercise type (indexes, references, graph). */
function checkExercise(ex: Exercise, where: string, speakers: Set<string>, cards: Set<string>): string[] {
  const errors: string[] = [];
  const speaker = (id: string) => {
    if (!speakers.has(id)) errors.push(`${where}: unknown speaker "${id}" (add it to content/characters.json)`);
  };
  const index = (i: number, list: unknown[], name: string) => {
    if (i >= list.length) errors.push(`${where}: ${name} ${i} is out of range`);
  };
  if (ex.grammar && !cards.has(ex.grammar)) {
    errors.push(`${where}: grammar card "${ex.grammar}" is not defined in this or an earlier unit`);
  }
  switch (ex.type) {
    case 'conversation':
      ex.lines.forEach((l) => speaker(l.speaker));
      break;
    case 'dialogue':
      speaker(ex.speaker);
      index(ex.correct, ex.options, 'correct');
      ex.alsoCorrect?.forEach((i) => index(i, ex.options, 'alsoCorrect'));
      break;
    case 'tiles': {
      const words = new Set(tileWords(ex.accepted[0]).map(glossKey));
      for (const d of ex.distractors) {
        if (words.has(glossKey(d))) errors.push(`${where}: distractor "${d}" is part of the answer`);
      }
      break;
    }
    case 'listen':
      if (ex.answer === 'pick' && !ex.options?.includes(ex.text)) {
        errors.push(`${where}: "pick" needs options that include the text`);
      }
      break;
    case 'fill':
      if (ex.options && !ex.options.includes(ex.accepted[0])) {
        errors.push(`${where}: options must include the first accepted answer`);
      }
      break;
    case 'choice':
      index(ex.correct, ex.options, 'correct');
      break;
    case 'roleplay': {
      if (!ex.nodes[ex.start]) errors.push(`${where}: start node "${ex.start}" does not exist`);
      for (const [id, node] of Object.entries(ex.nodes)) {
        speaker(node.speaker);
        if (!node.replies.some((r) => !r.wrong)) errors.push(`${where}: node "${id}" has no right reply`);
        for (const r of node.replies) {
          if (r.next !== null && !ex.nodes[r.next]) errors.push(`${where}: node "${id}" leads to missing "${r.next}"`);
        }
      }
      break;
    }
  }
  return errors;
}

/**
 * Validates all content. Besides the schema: ids, file names, references between
 * files, and that every Serbian word has a hint (in this unit's glossary or an
 * earlier one), so tap-for-meaning always works.
 */
export function validateContent(files: ContentFiles, opts: { minUses?: number } = {}): string[] {
  const minUses = opts.minUses ?? MIN_USES;
  const errors: string[] = [];
  const { vocab: vocabFile, characters: charFile, units: unitFiles } = files;

  for (const file of [vocabFile, charFile, ...unitFiles]) {
    for (const [at, s] of strings(file.data)) {
      if (CYRILLIC.test(s)) errors.push(`${file.path} ${at}: Cyrillic text is not allowed (use latinica): "${s}"`);
      if (/^\s*(\.\.\.|…|TODO|XXX)\s*$/.test(s)) errors.push(`${file.path} ${at}: placeholder text "${s}"`);
      const foreign = NOT_SERBIAN.exec(s);
      if (foreign) errors.push(`${file.path} ${at}: "${foreign[1]}" is Croatian or ijekavian, not standard Serbian: "${s}"`);
    }
  }

  const speakers = new Set<string>();
  const chars = Characters.safeParse(charFile.data);
  if (!chars.success) {
    for (const issue of chars.error.issues) errors.push(`${charFile.path} ${formatPath(issue.path)}: ${issue.message}`);
  } else {
    for (const c of chars.data) {
      if (speakers.has(c.id)) errors.push(`${charFile.path}: duplicate character "${c.id}"`);
      speakers.add(c.id);
    }
  }
  // Proper names need no hint ("Una", "Baba Duda" → "baba" is a word, though).
  const names = chars.success
    ? chars.data.filter((c) => !c.role).flatMap((c) => glossKey(c.name).split(' ').slice(-1))
    : [];

  const units: { file: ContentFile; unit: UnitT }[] = [];
  for (const file of unitFiles) {
    const parsed = Unit.safeParse(file.data);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) errors.push(`${file.path} ${formatPath(issue.path)}: ${issue.message}`);
      continue;
    }
    units.push({ file, unit: parsed.data });
  }
  units.sort((a, b) => a.unit.id.localeCompare(b.unit.id));

  const unitIds = new Set<string>();
  const ids = new Map<string, string>(); // unit, lesson and card ids -> first place
  const claim = (id: string, where: string) => {
    const first = ids.get(id);
    if (first) errors.push(`${where}: duplicate id "${id}" (first used in ${first})`);
    else ids.set(id, where);
  };
  const glossary = new Set<string>(names);
  const vocab = Vocab.safeParse(vocabFile.data);
  const vocabById = new Map(vocab.success ? vocab.data.map((v) => [v.id as string, v]) : []);
  const cards = new Set<string>();

  for (const { file, unit } of units) {
    if (!file.path.replaceAll('\\', '/').endsWith(`/${unit.id}.json`)) {
      errors.push(`${file.path}: file name must be ${unit.id}.json to match the unit id`);
    }
    if (!unit.id.startsWith(unit.level)) errors.push(`${file.path}: unit id ${unit.id} does not match level ${unit.level}`);
    unitIds.add(unit.id);
    claim(unit.id, file.path);

    for (const key of Object.keys(unit.glossary)) {
      if (key !== glossKey(key)) errors.push(`${file.path}: glossary key "${key}" should be written "${glossKey(key)}"`);
      if (!/^[\p{L}' ]+$/u.test(key)) errors.push(`${file.path}: glossary key "${key}" can only contain letters and spaces (chunks never span punctuation)`);
      glossary.add(glossKey(key));
    }
    for (const card of unit.grammar) {
      claim(card.id, `${file.path} grammar`);
      cards.add(card.id);
    }

    const has = (k: string) => glossary.has(k);
    const uses = new Map<string, number>(); // glossary key -> exercises using it in this unit
    const checkpoint = unit.checkpoint
      ? [{ id: `${unit.id}-checkpoint`, title: unit.checkpoint.title, kind: 'parts' as const, reviewed: false, exercises: unit.checkpoint.exercises }]
      : [];
    for (const lesson of [...unit.lessons, ...checkpoint]) {
      claim(lesson.id, `${file.path} lesson`);
      if (!lesson.id.startsWith(`${unit.id}-`)) errors.push(`${file.path}: lesson id "${lesson.id}" must start with ${unit.id}-`);
      const exIds = new Set<string>();
      for (const ex of lesson.exercises) {
        const where = `${file.path} ${lesson.id}/${ex.id}`;
        if (exIds.has(ex.id)) errors.push(`${where}: duplicate exercise id in this lesson`);
        exIds.add(ex.id);
        errors.push(...checkExercise(ex, where, speakers, cards));
        // A word inside a chunk counts too: "dobro" is practised in "dobro jutro".
        const seen = new Set(serbianTexts(ex).flatMap((t) => keysIn(t, has)).flatMap((k) => [k, ...k.split(' ').filter(has)]));
        for (const k of seen) uses.set(k, (uses.get(k) ?? 0) + 1);
        for (const full of serbianTexts(ex)) {
          // Words quoted from another language (Kako se kaže “thank you”?) need no hint.
          const text = full.replace(/“[^”]*”/g, ' ');
          const missing = segment(text, has)
            .filter((s) => !s.key)
            .flatMap((s) => s.text.match(/\p{L}+(?:['’]\p{L}+)*/gu) ?? [])
            .filter((w) => !isNameForm(w, names));
          for (const word of new Set(missing)) {
            errors.push(`${where}: no hint for "${word}" (in "${full}"): add it to the glossary`);
          }
        }
      }
    }
    // Forms of one word (šuma, šumu) are practised together: the word needs the full count in
    // the unit that teaches it, and a new form of a word from an earlier unit needs one use.
    const count = (key: string) => uses.get(glossKey(key)) ?? 0;
    const entries = Object.entries(unit.glossary);
    for (const [key, g] of entries) {
      const word = g.vocab ? vocabById.get(g.vocab) : undefined;
      const known = word !== undefined && word.unit < unit.id;
      const n = known ? count(key) : word ? entries.reduce((sum, [k, o]) => sum + (o.vocab === g.vocab ? count(k) : 0), 0) : count(key);
      if (minUses > 0 && count(key) === 0) {
        errors.push(`${file.path}: "${key}" is never practised`);
      } else if (n < (known ? Math.min(1, minUses) : minUses)) errors.push(`${file.path}: "${key}" is practised in ${n} exercise(s); new words need at least ${minUses}`);
    }
  }

  return errors.concat(vocabErrors(vocabFile, unitIds, units));
}

/** How often a new word must be practised in the unit that teaches it. */
export const MIN_USES = 3;

function vocabErrors(vocabFile: ContentFile, unitIds: Set<string>, units: { file: ContentFile; unit: UnitT }[]): string[] {
  const errors: string[] = [];
  const vocab = Vocab.safeParse(vocabFile.data);
  if (!vocab.success) {
    for (const issue of vocab.error.issues) errors.push(`${vocabFile.path} ${formatPath(issue.path)}: ${issue.message}`);
  } else {
    const vocabIds = new Set<string>();
    for (const entry of vocab.data) {
      if (vocabIds.has(entry.id)) errors.push(`${vocabFile.path}: duplicate vocab id "${entry.id}"`);
      vocabIds.add(entry.id);
      if (!unitIds.has(entry.unit)) {
        errors.push(`${vocabFile.path}: "${entry.id}" is introduced in unit ${entry.unit}, which does not exist`);
      }
    }
    for (const { file, unit } of units) {
      for (const [key, g] of Object.entries(unit.glossary)) {
        if (g.vocab && !vocabIds.has(g.vocab)) errors.push(`${file.path}: glossary "${key}" points to unknown vocab "${g.vocab}"`);
      }
    }
  }

  return errors;
}

export interface UnreviewedItem {
  path: string;
  id: string;
  location: string;
}

/** Lists every object that has an id and `reviewed: false`. */
export function findUnreviewed(file: ContentFile): UnreviewedItem[] {
  const found: UnreviewedItem[] = [];
  const walk = (value: unknown, at: string) => {
    if (Array.isArray(value)) {
      value.forEach((v, i) => walk(v, `${at}[${i}]`));
    } else if (value && typeof value === 'object') {
      const obj = value as Record<string, unknown>;
      if (obj.reviewed === false && typeof obj.id === 'string') {
        found.push({ path: file.path, id: obj.id, location: at });
      }
      for (const [k, v] of Object.entries(obj)) walk(v, `${at}.${k}`);
    }
  };
  walk(file.data, '$');
  return found;
}
