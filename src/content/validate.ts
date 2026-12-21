// Content validation shared by the CLI script and the tests.
import { Unit, Vocab } from './schema.ts';

export interface ContentFile {
  /** Path shown in error messages, e.g. "content/units/a1-01.json". */
  path: string;
  data: unknown;
}

const CYRILLIC = /[Ѐ-ӿԀ-ԯ]/;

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

/** Checks all unit files plus the vocabulary list. Returns human-readable errors. */
export function validateContent(vocabFile: ContentFile, unitFiles: ContentFile[]): string[] {
  const errors: string[] = [];
  const unitIds = new Set<string>();
  const seenIds = new Map<string, string>(); // id -> where it was first seen

  const claimId = (id: string, where: string) => {
    const first = seenIds.get(id);
    if (first) errors.push(`${where}: duplicate id "${id}" (first used in ${first})`);
    else seenIds.set(id, where);
  };

  for (const file of [vocabFile, ...unitFiles]) {
    for (const [at, s] of strings(file.data)) {
      if (CYRILLIC.test(s)) errors.push(`${file.path} ${at}: Cyrillic text is not allowed (use latinica): "${s}"`);
    }
  }

  for (const file of unitFiles) {
    const parsed = Unit.safeParse(file.data);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push(`${file.path} ${formatPath(issue.path)}: ${issue.message}`);
      }
      continue;
    }
    const unit = parsed.data;
    const expectedName = `${unit.id}.json`;
    if (!file.path.replaceAll('\\', '/').endsWith(`/${expectedName}`)) {
      errors.push(`${file.path}: file name must be ${expectedName} to match the unit id`);
    }
    if (!unit.id.startsWith(unit.level)) {
      errors.push(`${file.path}: unit id ${unit.id} does not match level ${unit.level}`);
    }
    unitIds.add(unit.id);
    claimId(unit.id, file.path);
    for (const lesson of unit.lessons) {
      claimId(lesson.id, `${file.path} lesson ${lesson.id}`);
      for (const ex of lesson.exercises) claimId(ex.id, `${file.path} exercise ${ex.id}`);
    }
  }

  const vocab = Vocab.safeParse(vocabFile.data);
  if (!vocab.success) {
    for (const issue of vocab.error.issues) {
      errors.push(`${vocabFile.path} ${formatPath(issue.path)}: ${issue.message}`);
    }
  } else {
    const vocabIds = new Set<string>();
    for (const entry of vocab.data) {
      if (vocabIds.has(entry.id)) errors.push(`${vocabFile.path}: duplicate vocab id "${entry.id}"`);
      vocabIds.add(entry.id);
      if (!unitIds.has(entry.unit)) {
        errors.push(`${vocabFile.path}: "${entry.id}" is introduced in unit ${entry.unit}, which does not exist`);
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
