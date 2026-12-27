// Compiles a unit written in the plain-text authoring format (content/source/*.txt,
// described in docs/content-format.md) into the unit JSON the app reads, plus the
// unit's vocabulary entries. Sentences marked `s:` become varied exercises
// automatically (tiles, typing, listening, both directions), with distractors chosen
// from the course's own words.
import { glossKey } from '../src/engine/gloss.ts';
import type { Exercise, GrammarBlock, GrammarCard, Lesson, Unit, VocabEntry } from '../src/content/schema.ts';
import { written } from '../src/content/names.ts';
import { questionParts, tileWords } from '../src/content/texts.ts';
import { shortMeaning } from '../src/engine/meaning.ts';

export class SourceError extends Error {}

type Rng = () => number;

function seeded(text: string): Rng {
  let a = 0;
  for (const ch of text) a = (Math.imul(a, 31) + ch.codePointAt(0)!) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const POS: Record<string, VocabEntry['pos']> = {
  n: 'noun',
  v: 'verb',
  adj: 'adjective',
  adv: 'adverb',
  pron: 'pronoun',
  num: 'numeral',
  prep: 'preposition',
  conj: 'conjunction',
  part: 'particle',
  interj: 'interjection',
  phr: 'phrase',
};

/** ASCII id for a vocabulary entry: "ćao" → "cao", "laku noć" → "laku-noc". */
export function vocabId(lemma: string): string {
  return lemma
    .toLowerCase()
    .replace(/đ/g, 'dj')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const AUTO = ['tiles', 'listen', 'tiles-en', 'type', 'pick', 'type-en'] as const;
type SentenceMode = (typeof AUTO)[number];

interface Sentence {
  sr: string[];
  en: string[];
}

export interface CompileContext {
  /** Serbian words (single) known from earlier units, for distractors. */
  earlierWords: string[];
  /** Speaker ids that exist. */
  speakers: Set<string>;
  /** Their names, for the line of a conversation that proves an answer. */
  names?: Record<string, string>;
}

export interface Compiled {
  unit: Unit;
  vocab: VocabEntry[];
  /** Keys of the glossary taught in `## extra` lessons or listed in `## forms`. */
  extraKeys: Set<string>;
}

/** One line of an `## extra` lesson: a new word with the sentence that shows it. */
interface ExtraWord {
  word: string;
  meaning: string;
  sentence: Sentence;
}

const split = (s: string, sep: string) => s.split(sep).map((x) => x.trim()).filter(Boolean);

/** "Text = translation" → [text, translation]. */
function pair(s: string, line: number): [string, string] {
  const i = s.indexOf(' = ');
  if (i < 0) throw new SourceError(`line ${line}: expected "Serbian = English"`);
  return [s.slice(0, i).trim(), s.slice(i + 3).trim()];
}

/** A lesson should take 3 to 5 minutes. */
export const LESSON_MAX = 12;
const LESSON_CHUNK = 10;

/**
 * Splits any lesson longer than LESSON_MAX: it keeps its first LESSON_CHUNK exercises,
 * and the rest become "Extra practice" lessons of about LESSON_CHUNK each. They go
 * before the unit's last lesson (Your turn) or right after the lesson they came from.
 * Existing lesson ids never change; the new lessons take the next free numbers.
 */
export function splitLongLessons(unitId: string, lessons: Lesson[]): void {
  let next = lessons.length + 1;
  for (let i = 0; i < lessons.length; i++) {
    const lesson = lessons[i];
    if (lesson.exercises.length <= LESSON_MAX) continue;
    const rest = lesson.exercises.splice(LESSON_CHUNK);
    const chunks: Exercise[][] = [];
    for (let at = 0; at < rest.length; at += LESSON_CHUNK) chunks.push(rest.slice(at, at + LESSON_CHUNK));
    if (chunks.length > 1 && chunks[chunks.length - 1].length < 6) {
      const tail = chunks.pop()!;
      chunks[chunks.length - 1].push(...tail);
    }
    if (chunks.length === 1 && chunks[0].length < 6) {
      lesson.exercises.push(...chunks[0]);
      continue;
    }
    const extras: Lesson[] = chunks.map((exercises, k) => ({
      id: `${unitId}-l${next++}` as Lesson['id'],
      title: k === 0 ? 'Extra practice' : `Extra practice ${k + 1}`,
      kind: 'parts' as Lesson['kind'],
      reviewed: lesson.reviewed,
      exercises: exercises.map((ex, j) => ({ ...ex, id: `e${j + 1}` })),
    }));
    const isLast = i === lessons.length - 1;
    lessons.splice(isLast ? i : i + 1, 0, ...extras);
    i += isLast ? extras.length : extras.length;
  }
}

export function compileUnit(source: string, ctx: CompileContext): Compiled {
  const lines = source.replace(/\r/g, '').split('\n');
  const header = lines.findIndex((l) => l.startsWith('# '));
  if (header < 0) throw new SourceError('missing "# unit-id | Serbian title | English title" header');
  const [id, title, titleEn] = split(lines[header].slice(2), '|');
  const meta: Record<string, string> = {};
  const glossary: Unit['glossary'] = {};
  const glossaryEn: Unit['glossaryEn'] = {};
  const grammar: GrammarCard[] = [];
  const lessons: Lesson[] = [];
  const vocab: VocabEntry[] = [];
  const sentences: Sentence[] = []; // all of the unit, for listening distractors
  let section = 'meta';
  let autoIndex = 0;

  // First pass: collect sentences (for "pick" distractors).
  for (const raw of lines) {
    const m = raw.trim().match(/^s(?: [a-z-]+)?: (.*)$/);
    if (m) {
      const [sr, en] = pair(m[1], 0);
      sentences.push({ sr: split(sr, '||'), en: split(en, ' / ') });
    }
  }

  /** Adds a word (or another form of one) to the glossary, from `## words` or `## extra`. */
  const addWord = (text: string, n: number, formOf?: string): string => {
    // "word = meaning [pos extra… lemma]", e.g. [n f], [v impf živeti], [adj]
    const m = text.match(/^(.*?) = (.*?)(?:\s*\[([^\]]+)\])?$/);
    if (!m) throw new SourceError(`line ${n}: expected "word = meaning [pos gender]"`);
    const [, left, en, tags] = m;
    if (en.includes('[')) throw new SourceError(`line ${n}: put the [part of speech] at the end of the line`);
    // "šumu ~ šuma = forest (object)" is another form of a word already in the vocabulary.
    const [word, tilde] = left.split(' ~ ').map((x) => x.trim());
    const base = tilde ?? (tags ? undefined : formOf);
    const key = glossKey(word);
    const entry: Unit['glossary'][string] = { en };
    if (base && tags) throw new SourceError(`line ${n}: a form (~) takes its part of speech from "${base}"`);
    if (base) entry.vocab = vocabId(base);
    if (tags) {
      const [pos, ...rest] = tags.trim().split(/\s+/);
      if (!POS[pos]) throw new SourceError(`line ${n}: unknown part of speech "${pos}"`);
      let lemma = word;
      let gender: VocabEntry['gender'];
      let aspect: VocabEntry['aspect'];
      const lemmaParts: string[] = [];
      for (const t of rest) {
        if (t === 'm' || t === 'f' || t === 'n') gender = t;
        else if (t === 'impf') aspect = 'imperfective';
        else if (t === 'pf') aspect = 'perfective';
        else lemmaParts.push(t);
      }
      if (lemmaParts.length) lemma = lemmaParts.join(' ');
      const vid = vocabId(lemma);
      entry.vocab = vid;
      const v: VocabEntry = { id: vid, lemma, english: en.replace(/\s*\(.*?\)\s*/g, ' ').trim() || en, pos: POS[pos], unit: id as Unit['id'], reviewed: reviewed() };
      if (gender) v.gender = gender;
      if (aspect) v.aspect = aspect;
      vocab.push(v);
    }
    glossary[key] = entry;
    return key;
  };

  const extras: { title: string; line: number; words: ExtraWord[] }[] = [];
  const extraKeys = new Set<string>();
  /** Later sittings of a conversation, by the lesson they follow. */
  const more = new Map<Lesson, Lesson[]>();

  let card: GrammarCard | null = null;
  let story: Lesson | null = null;
  let lesson: Lesson | null = null;
  let last: Exercise | null = null;
  let lastTalk: Extract<Exercise, { type: 'conversation' }> | undefined;
  let block: { kind: 'talk' | 'roleplay'; ex: Exercise; node?: string } | null = null;
  const reviewed = () => meta.reviewed === 'yes';

  const forms = new Set<string>();
  const unitWords = () => Object.keys(glossary).filter((k) => !k.includes(' ') && !forms.has(k));
  /** `others`: the other right answers, whose words would make a wrong tile right. */
  const pickDistractors = (answerWords: string[], n: number, lang: 'sr' | 'en', others: string[] = []): string[] => {
    const rng = seeded(id + answerWords.join(' ') + lang);
    const avoid = new Set([...answerWords, ...others.flatMap(tileWords)].map(glossKey));
    const pool =
      lang === 'sr'
        ? [...unitWords(), ...ctx.earlierWords]
        : sentences.flatMap((s) => tileWords(s.en[0]));
    const options = [...new Set(pool.map((w) => (lang === 'sr' ? w : w.toLowerCase())))].filter((w) => !avoid.has(glossKey(w)));
    return shuffle(options, rng).slice(0, n).map((w) => (lang === 'sr' ? written(w) : w));
  };

  const add = (ex: Exercise) => {
    if (!lesson) throw new SourceError(`exercise before any "## lesson"`);
    lesson.exercises.push(ex);
    last = ex;
  };
  const nextId = () => `e${(lesson?.exercises.length ?? 0) + 1}`;
  const base = () => ({ id: nextId(), reviewed: reviewed() });

  const sentenceExercise = (s: Sentence, mode: SentenceMode, pool: readonly Sentence[] = sentences): Exercise => {
    // Seeded by the sentence itself, so editing one line never reshuffles the others.
    const rng = seeded(id + s.sr[0] + mode);
    switch (mode) {
      case 'tiles':
        return { ...base(), type: 'tiles', direction: 'to-sr', prompt: s.en[0], accepted: s.sr, distractors: pickDistractors(tileWords(s.sr[0]), 2, 'sr', s.sr) };
      case 'tiles-en':
        return { ...base(), type: 'tiles', direction: 'to-en', prompt: s.sr[0], accepted: s.en, distractors: pickDistractors(tileWords(s.en[0]), 2, 'en') };
      case 'type':
        return { ...base(), type: 'type', direction: 'to-sr', prompt: s.en[0], accepted: s.sr };
      case 'type-en':
        return { ...base(), type: 'type', direction: 'to-en', prompt: s.sr[0], accepted: s.en };
      case 'listen':
        return { ...base(), type: 'listen', text: s.sr[0], translation: s.en[0], answer: 'type' };
      case 'pick': {
        // Same shuffle as always; a sentence that occurs twice in the unit is skipped
        // the second time, so the options are always three different sentences.
        const others = [
          ...new Set(shuffle(pool.filter((o) => o.sr[0] !== s.sr[0]).map((o) => o.sr[0]), rng)),
        ].slice(0, 2);
        if (others.length < 2) return sentenceExercise(s, 'listen', pool);
        return { ...base(), type: 'listen', text: s.sr[0], translation: s.en[0], answer: 'pick', options: shuffle([s.sr[0], ...others], rng) };
      }
    }
  };

  /** Options "right | wrong | +also-right": right first in the source, shuffled here. */
  const options = (spec: string) => {
    const rng = seeded(id + spec);
    const raw = split(spec, '|');
    const entries = raw.map((o, i) => ({ text: o.replace(/^\+/, ''), right: i === 0 || o.startsWith('+') }));
    const mixed = shuffle(entries, rng);
    return {
      options: mixed.map((e) => e.text),
      correct: mixed.findIndex((e) => e.text === entries[0].text),
      also: mixed.flatMap((e, i) => (e.right && e.text !== entries[0].text ? [i] : [])),
    };
  };

  lines.forEach((raw, index) => {
    const n = index + 1;
    const line = raw.trim();
    if (index <= header || line.startsWith('//')) return;
    if (!line) {
      block = null;
      return;
    }

    if (line.startsWith('## ')) {
      block = null;
      const head = line.slice(3);
      if (head === 'words' || head === 'english' || head === 'forms') {
        section = head;
      } else if (head.startsWith('grammar ')) {
        section = 'grammar';
        const [cid, ctitle, summary] = split(head.slice(8), '|');
        card = { id: cid, title: ctitle, summary: summary ?? ctitle, reviewed: reviewed(), blocks: [] };
        grammar.push(card);
      } else if (head.startsWith('extra ')) {
        section = 'extra';
        extras.push({ title: head.slice(6).trim(), line: n, words: [] });
      } else if (head.startsWith('story ')) {
        section = 'lesson';
        story = { id: `${id}-story`, title: head.slice(6).trim(), kind: 'parts', reviewed: reviewed(), exercises: [] };
        lesson = story;
      } else if (head.startsWith('lesson ')) {
        section = 'lesson';
        const m = head.slice(7).match(/^(.*?)\s*\[(conversation|parts|your-turn)\]$/);
        if (!m) throw new SourceError(`line ${n}: "## lesson Title [conversation|parts|your-turn]"`);
        lesson = { id: `${id}-l${lessons.length + 1}`, title: m[1], kind: m[2] as Lesson['kind'], reviewed: reviewed(), exercises: [] };
        lessons.push(lesson);
      } else if (head.startsWith('more ')) {
        // A long conversation goes on in a lesson of its own: l1, then l1b, l1c. No other id changes.
        section = 'lesson';
        const first = lessons.at(-1);
        if (first?.kind !== 'conversation') throw new SourceError(`line ${n}: "## more" follows a conversation lesson`);
        const later = more.get(first) ?? [];
        lesson = { ...first, id: `${first.id}${'bcd'[later.length]}`, title: head.slice(5).trim(), exercises: [] };
        more.set(first, [...later, lesson]);
      } else {
        throw new SourceError(`line ${n}: unknown section "${head}"`);
      }
      return;
    }

    if (section === 'meta') {
      const m = line.match(/^([a-z]+):\s*(.*)$/);
      if (!m) throw new SourceError(`line ${n}: expected "key: value"`);
      meta[m[1]] = m[2];
      return;
    }

    if (section === 'words') {
      addWord(line, n);
      return;
    }

    if (section === 'forms') {
      // Forms of words already known that only a question or an exercise uses. They have a hint like any
      // other, but are no extra tile anywhere, so that adding one leaves the other exercises as they were.
      if (!line.includes(' ~ ')) throw new SourceError(`line ${n}: expected "form ~ word = meaning"`);
      const key = addWord(line, n);
      extraKeys.add(key);
      forms.add(key);
      return;
    }

    if (section === 'extra') {
      // "word = meaning [pos] | Sentence. = Translation. | form = meaning; form ~ other = meaning"
      const [head, sentence, forms, more] = line.split(' | ').map((x) => x.trim());
      if (!sentence || more) throw new SourceError(`line ${n}: expected "word = meaning [pos] | Sentence. = Translation."`);
      const left = head.split(' = ')[0].split(' ~ ');
      const word = left[0].trim();
      const key = addWord(head, n);
      extraKeys.add(key);
      const lemma = vocab.find((v) => v.id === glossary[key].vocab)?.lemma ?? left[1]?.trim();
      for (const f of split(forms ?? '', ';')) extraKeys.add(addWord(f, n, lemma));
      const [sr, en] = pair(sentence, n);
      extras[extras.length - 1].words.push({ word, meaning: shortMeaning(glossary[key].en), sentence: { sr: split(sr, '||'), en: split(en, ' / ') } });
      return;
    }

    if (section === 'english') {
      const [en, sr] = pair(line, n);
      glossaryEn[glossKey(en)] = sr;
      return;
    }

    if (section === 'grammar' && card) {
      const blocks = card.blocks;
      const prev = blocks[blocks.length - 1] as GrammarBlock | undefined;
      if (line.startsWith('|')) {
        const cellsRaw = line.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
        if (prev?.type === 'table') prev.rows.push(cellsRaw);
        else blocks.push({ type: 'table', head: cellsRaw, rows: [] });
      } else if (line.startsWith('- ')) {
        const [sr, en] = pair(line.slice(2), n);
        if (prev?.type === 'examples') prev.items.push({ sr, en });
        else blocks.push({ type: 'examples', items: [{ sr, en }] });
      } else if (line.startsWith('! ')) {
        blocks.push({ type: 'tip', text: line.slice(2) });
      } else {
        blocks.push({ type: 'text', text: line });
      }
      return;
    }

    // ---------- Lessons ----------
    const b = block as { kind: 'talk' | 'roleplay'; ex: Exercise; node?: string } | null;
    if (b?.kind === 'talk') {
      const m = line.match(/^([a-z]+): (.*)$/);
      if (m && ctx.speakers.has(m[1])) {
        const [text, translation] = pair(m[2], n);
        (b.ex as Extract<Exercise, { type: 'conversation' }>).lines.push({ speaker: m[1], text, translation });
        return;
      }
    }
    if (b?.kind === 'roleplay') {
      const rp = b.ex as Extract<Exercise, { type: 'roleplay' }>;
      const node = line.match(/^@([a-z0-9]+) ([a-z]+): (.*)$/);
      if (node) {
        const [text, translation] = pair(node[3], n);
        rp.nodes[node[1]] = { speaker: node[2], line: text, translation, replies: [] };
        if (!rp.start) rp.start = node[1];
        b.node = node[1];
        return;
      }
      const reply = line.match(/^([+-]) (.*)$/);
      if (reply && b.node) {
        const r = reply[2];
        if (reply[1] === '+') {
          const [text, next] = r.split(' -> ').map((x) => x.trim());
          rp.nodes[b.node].replies.push({ text, next: !next || next === 'end' ? null : next });
        } else {
          const [text, why] = r.split(' :: ').map((x) => x.trim());
          rp.nodes[b.node].replies.push({ text, next: null, wrong: why ?? 'Not quite.' });
        }
        return;
      }
    }

    const m = line.match(/^([a-z-]+)(?: ([a-z-]+))?: (.*)$/);
    if (!m) throw new SourceError(`line ${n}: cannot read "${line}"`);
    const [, tag, arg, rest] = m;
    switch (tag) {
      case 'talk': {
        const ex: Exercise = { ...base(), type: 'conversation', lines: [] };
        if (rest) ex.instruction = rest;
        add(ex);
        lastTalk = ex;
        block = { kind: 'talk', ex };
        return;
      }
      case 'roleplay': {
        const ex: Exercise = { ...base(), type: 'roleplay', start: '', nodes: {} };
        if (rest) ex.instruction = rest;
        add(ex);
        block = { kind: 'roleplay', ex };
        return;
      }
      case 's': {
        const [sr, en] = pair(rest, n);
        const s = { sr: split(sr, '||'), en: split(en, ' / ') };
        const mode = (arg ?? AUTO[autoIndex++ % AUTO.length]) as SentenceMode;
        if (!AUTO.includes(mode)) throw new SourceError(`line ${n}: unknown sentence mode "${arg}"`);
        add(sentenceExercise(s, mode));
        return;
      }
      case 'say':
      case 'build': {
        const sp = rest.match(/^([a-z]+): (.*)$/);
        if (!arg && !sp) throw new SourceError(`line ${n}: "say speaker: line = translation -> right | wrong"`);
        const speaker = arg ?? sp![1];
        const body = arg ? rest : sp![2];
        const [said, answers] = body.split(' -> ');
        const [lineText, translation] = pair(said, n);
        if (tag === 'build') {
          const answer = answers.trim();
          const decoy = sentences.find((s) => s.sr[0] !== answer)?.sr[0] ?? lineText;
          add({ ...base(), type: 'dialogue', speaker, line: lineText, translation, options: [answer, decoy], correct: 0, buildWith: pickDistractors(tileWords(answer), 3, 'sr') });
        } else {
          const o = options(answers);
          const ex: Exercise = { ...base(), type: 'dialogue', speaker, line: lineText, translation, options: o.options, correct: o.correct };
          if (o.also.length) ex.alsoCorrect = o.also;
          add(ex);
        }
        return;
      }
      case 'qs': {
        // A question in Serbian about the conversation; "@3" is the line that answers it, shown afterwards.
        const m = rest.match(/^(.*\?) -> (.*?)(?: @(\d+))?$/);
        if (!m || m[1].includes('*')) throw new SourceError(`line ${n}: "qs: Serbian question? -> right | wrong @line"`);
        const o = options(m[2]);
        const ex: Exercise = { ...base(), type: 'choice', question: `*${m[1]}*`, optionsLang: 'sr', options: o.options, correct: o.correct };
        if (m[3]) {
          const said = lastTalk?.lines[Number(m[3]) - 1];
          if (!said) throw new SourceError(`line ${n}: the conversation has no line ${m[3]}`);
          ex.note = `${ctx.names?.[said.speaker] ?? said.speaker}: *${said.text}*`;
        }
        add(ex);
        return;
      }
      case 'q':
      case 'qe': {
        const [question, answers] = rest.split(' -> ');
        if (tag === 'qe' && !questionParts(question.trim()).en) throw new SourceError(`line ${n}: a question all in Serbian is a "qs:"`);
        const o = options(answers);
        add({ ...base(), type: 'choice', question: question.trim(), optionsLang: tag === 'q' ? 'sr' : 'en', options: o.options, correct: o.correct });
        return;
      }
      case 'fill': {
        const [sentence, answers] = rest.split(' -> ');
        const [text, translation] = pair(sentence, n);
        if (arg === 'type') {
          add({ ...base(), type: 'fill', text, translation, accepted: split(answers, '/') });
        } else {
          const raw = split(answers, '|');
          add({ ...base(), type: 'fill', text, translation, accepted: [raw[0]], options: shuffle(raw, seeded(id + text)) });
        }
        return;
      }
      case 'aspect': {
        const [sentence, rest2] = rest.split(' -> ');
        const [text, translation] = pair(sentence, n);
        const [opts, why] = rest2.split(' :: ');
        const [a, c] = split(opts, '|');
        const correct = c.startsWith('*') ? 1 : 0;
        add({ ...base(), type: 'aspect', text, translation, options: [a.replace(/^\*/, ''), c.replace(/^\*/, '')], correct, why: (why ?? '').trim() || 'See the grammar card.' });
        return;
      }
      case 'match': {
        let pairs: [string, string][];
        if (rest.trim() === 'auto') {
          const words = Object.entries(glossary).filter(([k]) => !k.includes(' '));
          pairs = shuffle(words, seeded(id + (lesson?.id ?? '')))
            .slice(0, 5)
            .map(([k, g]) => [written(k), g.en.replace(/\s*\(.*?\)/g, '').split(/[;,]/)[0].trim()]);
        } else {
          pairs = split(rest, ';').map((p) => pair(p, n)).map(([sr, en]) => [written(sr), en]);
        }
        add({ ...base(), type: 'match', pairs });
        return;
      }
      case 'note':
      case 'hint':
      case 'grammar':
      case 'do': {
        if (!last) throw new SourceError(`line ${n}: "${tag}:" must follow an exercise`);
        const target = last as Exercise & Record<string, unknown>;
        if (tag === 'note') target.note = rest;
        if (tag === 'grammar') target.grammar = rest;
        if (tag === 'do') target.instruction = rest;
        if (tag === 'hint') {
          if (target.type !== 'fill') throw new SourceError(`line ${n}: "hint:" only works on fill`);
          if (/^[a-z0-9]+(-[a-z0-9]+)+$/.test(rest) || grammar.some((g) => g.id === rest)) throw new SourceError(`line ${n}: "hint: ${rest}" is the name of a card: write "grammar: ${rest}"`);
          target.hint = rest;
        }
        return;
      }
      default:
        throw new SourceError(`line ${n}: unknown tag "${tag}"`);
    }
  });

  splitLongLessons(id, lessons);

  // Word lessons go before the unit's last lesson and take the next free numbers, so the
  // ids of the other lessons (and the progress saved under them) never change.
  for (const { title, line, words } of extras) {
    if (words.length < 3 || words.length > 6) throw new SourceError(`line ${line}: an extra lesson has 3 to 6 words, not ${words.length}`);
    const extra: Lesson = { id: `${id}-l${lessons.length + 1}`, title, kind: 'parts', reviewed: reviewed(), exercises: [] };
    lesson = extra;
    const pool = extras.flatMap((e) => e.words.map((w) => w.sentence));
    const pairs = words.map((w): [string, string] => [w.word, w.meaning]);
    if (new Set(pairs.map((p) => p[1])).size < pairs.length) throw new SourceError(`line ${line}: two words with the same meaning in one lesson`);
    add({ ...base(), type: 'match', pairs });
    // Each sentence comes twice, first to understand and later to build or write down.
    words.forEach((w, i) => add(sentenceExercise(w.sentence, i % 2 ? 'pick' : 'tiles-en', pool)));
    words.forEach((w, i) => add(sentenceExercise(w.sentence, i % 2 ? 'tiles' : 'listen', pool)));
    lessons.splice(lessons.length - 1, 0, extra);
  }
  // Last, so that they take no number from the others.
  for (const [first, later] of more) lessons.splice(lessons.indexOf(first) + 1, 0, ...later);

  const unit: Unit = {
    id: id as Unit['id'],
    level: (meta.level ?? id.slice(0, 2)) as Unit['level'],
    section: Number(meta.section ?? 1),
    title,
    titleEn,
    situation: meta.situation ?? '',
    reviewed: reviewed(),
    glossary,
    glossaryEn,
    grammar,
    lessons,
  };
  if (story) unit.checkpoint = { title: (story as Lesson).title, exercises: (story as Lesson).exercises };
  return { unit, vocab, extraKeys };
}
