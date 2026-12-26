// Is a typed Serbian sentence right, even if it isn't word for word the one in the course?
// Serbian drops its pronouns, moves its words around, has a male and a female "I'm tired"
// and a ti and a Vi for "you". The language data is in content/answers.txt; here are the
// rules. A sentence with the right words in an order the rules can't judge is not called
// wrong: it is "unsure", and does not count for or against the learner.
import type { Answers } from '../content/answers.ts';
import { foldDiacritics, normalize } from './answer.ts';
import { paradigm, readingsOf, type Reading, type Spec } from './forms.ts';

export type Verdict = 'right' | 'unsure' | 'order' | 'wrong';

export interface Match {
  verdict: Verdict;
  /** Right only after putting back č ć š ž đ. */
  accentsOff: boolean;
}

export interface SerbianContext {
  answers: Answers;
  /** Part of speech of a word, when the course knows it. */
  pos: (word: string) => string | undefined;
  /** Could one word stand for the other? Same meaning and form, another word. */
  synonyms?: (a: string, b: string) => boolean;
  /** How words change their form (content/forms.json). */
  forms?: Record<string, Spec>;
}

const readings = (w: string, ctx: SerbianContext): Reading[] => (ctx.forms ? readingsOf(ctx.forms, w) : []);

const set = (words: string) => new Set(words.split(' '));

// ---------- Closed classes ----------

const SUBJECTS = set('ja ti on ona ono mi vi oni one');
/** The little unstressed words, in the order in which they line up behind the first word. */
const CLITICS: Record<string, number> = {};
[
  'li',
  'sam si smo ste su ću ćeš će ćemo ćete bih bi bismo biste',
  'mi ti mu joj nam vam im',
  'me te ga je ju nas vas ih',
  'se',
].forEach((group, rank) => group.split(' ').forEach((w) => (CLITICS[w] = rank)));
const PREPOSITIONS = set('u na sa kod iz od do za o po pre posle nakon bez pored ispred iza iznad ispod između kroz preko oko protiv zbog prema ka uz tokom umesto među niz pod nad usred duž blizu povodom');
const JOINERS = set('i a ali pa ili nego');
const SUBORDINATORS = set('da kad ako što jer koji koja koje kojeg kojem kojoj kojom kojim koju gde dok čim iako mada pošto otkako čiji');
/** Clauses these open can stand before or after the main one. */
const MOVABLE = set('kad ako dok čim iako mada pošto otkako');
const QUESTIONS = set('šta ko koga kome kim gde kuda odakle kad kako zašto koliko koji koja koje koju kog kojoj čiji čija čije kakav kakva kakvo čime');
/** Belong to the word right after them. */
const FOCUS = set('samo baš i čak bar makar vrlo tako');
/** Belong to the next word only when it names or describes something: "više vode", but "više volim". */
const MEASURE = set('još previše malo više manje najviše mnogo dovoljno skoro');
const DETERMINERS = set('moj moja moje moju mog moji mojih mojoj mojim tvoj tvoja tvoje tvoju tvog tvoji tvojoj naš naša naše našu našeg naši naših vaš vaša vaše vašu njegov njegova njegovo njegovu njen njena njeno njenu njihov njihova njihovo svoj svoja svoje svoju svog ovaj ova ovo ovu ovog ovi ove ovim taj ta to tu tog ti te onaj ona ono svaki svaka svako svaku neki neka neko neku jedan jedna jedno jednu jednog jednom dva dve tri četiri pet šest sedam osam devet deset dvadeset trideset sto hiljadu prvi prva prvo drugi druga drugu treći trećem ceo cela celu celo');
const POLITE_WORDS = set('hvala molim izvini izvinite ljubavi zdravo');
/** End like a "you" form or a participle but are something else. */
const NOT_YOU = set('pasoš baš još naš vaš koš groš miš kiš dete');
const NOT_PARTICIPLE = set('ceo beo deo sto oko ako kako tako malo mnogo samo ovo ono to lepo toplo selo pivo mleko preko brzo dugo rano kasno');
const NOT_FEMALE = set('hvala škola kola skala sala šala cela mala bela');

/** Clitic, as it stands in a sentence. "Je" is both "is" and "her": last but for "se". */
const isClitic = (w: string) => w in CLITICS;
/** Where the little words stand. "Kod nas", "za vas": there the word is stressed. */
const cliticsAt = (words: string[]) => words.flatMap((w, i) => (isClitic(w) && !((w === 'nas' || w === 'vas') && PREPOSITIONS.has(words[i - 1])) ? [i] : []));
const withoutClitics = (words: string[]) => {
  const at = new Set(cliticsAt(words));
  return words.filter((_, i) => !at.has(i));
};

const cached = <T>(make: (a: Answers) => T) => {
  const known = new WeakMap<Answers, T>();
  return (a: Answers): T => {
    let v = known.get(a);
    if (!v) known.set(a, (v = make(a)));
    return v;
  };
};

// ---------- Words that count as the same ----------

/** First word of each group → the group's other wordings, longest first. */
const groups = cached((a) => {
  const byStart = new Map<string, { from: string[]; to: string }[]>();
  for (const group of a.same) {
    const to = normalize(group[0]).replaceAll(' ', '_');
    for (const g of group) {
      const from = normalize(g).split(' ');
      if (from.length === 1 && from[0] === to) continue;
      byStart.set(from[0], [...(byStart.get(from[0]) ?? []), { from, to }].sort((x, y) => y.from.length - x.from.length));
    }
  }
  return byStart;
});

/** Every word the "same" groups know: for putting diacritics back. */
const groupWords = cached((a) => new Set(a.same.flatMap((g) => g.flatMap((w) => normalize(w).split(' ')))));

const FUTURE = /^(\p{L}*[aeiu])(ću|ćeš|će|ćemo|ćete)$/u;
const NOT_FUTURE = set('hoću hoćeš hoće hoćemo hoćete neću nećeš neće nećemo nećete kuću kuće noću voće cveće sreću sreće sveću sveće veće odeću odeće obuću obuće braću braće gaće treće pleće iduće sledeće moguće buduće domaću domaće vruće vruću tisuću proleće lišće');

/** One spelling for words and phrases that mean the same; "kuvaću" becomes "kuvati ću". */
function canonical(tokens: string[], answers: Answers): string[] {
  const byStart = groups(answers);
  const out: string[] = [];
  for (let i = 0; i < tokens.length; ) {
    const hit = byStart.get(tokens[i])?.find((g) => g.from.every((w, k) => tokens[i + k] === w));
    if (hit) {
      out.push(hit.to);
      i += hit.from.length;
      continue;
    }
    const future = FUTURE.exec(tokens[i]);
    if (future && !NOT_FUTURE.has(tokens[i])) out.push(`${future[1]}ti`, future[2]);
    else out.push(tokens[i]);
    i++;
  }
  return out;
}

// ---------- He or she, ti or Vi ----------

const adjectives = cached((a) => ({ toF: new Map(a.gender), toM: new Map(a.gender.map(([m, f]) => [f, m] as const)) }));

const participleToF = (w: string): string | null => {
  if (NOT_PARTICIPLE.has(w) || w.length < 3 || !/(ao|eo|io|uo|ro)$/.test(w)) return null;
  if (/(šao|gao)$/.test(w) && w !== 'lagao') return `${w.slice(0, -2)}la`;
  if (/^(re|is?pe|ope|pu|dota|izvu|obu|sle|ve)kao$/.test(w)) return `${w.slice(0, -2)}la`;
  return `${w.slice(0, -1)}la`;
};
const participleToM = (w: string): string | null => {
  if (NOT_FEMALE.has(w) || w.length < 4 || !w.endsWith('la')) return null;
  if (/[šgk]la$/.test(w)) return `${w.slice(0, -2)}ao`;
  return `${w.slice(0, -2)}o`;
};

const ME_OR_YOU = set('sam si nisam nisi jesam jesi bih ste niste jeste budem budeš');

/** The sentence as the other sex would say it, or null when nothing changes. */
function otherSex(clauses: string[][], ctx: SerbianContext): string[][] | null {
  const { toF, toM } = adjectives(ctx.answers);
  let changed = false;
  const out = clauses.map((clause) => {
    if (!clause.some((w) => ME_OR_YOU.has(w))) return clause;
    const participles = clause.filter((w) => participleToF(w) ?? participleToM(w));
    return clause.map((w, i) => {
      // "Slušao sam radio": only one of the two is the verb.
      const next = clause[i + 1];
      const beforeNoun = !!next && ctx.pos(next) === 'noun';
      const adjective = beforeNoun ? undefined : (toF.get(w) ?? toM.get(w));
      const verb = w === 'radio' && participles.length > 1 ? null : ctx.pos(w) === 'noun' && w !== 'radio' ? null : (participleToF(w) ?? participleToM(w));
      const to = adjective ?? verb;
      if (to) changed = true;
      return to ?? w;
    });
  });
  return changed ? out : null;
}

const YOU_TO_VI: Record<string, string> = {
  si: 'ste', nisi: 'niste', jesi: 'jeste', ćeš: 'ćete', nećeš: 'nećete', hoćeš: 'hoćete', bi: 'biste', budeš: 'budete', nemoj: 'nemojte', budi: 'budite',
  ti: 'vam', te: 'vas', tebe: 'vas', tebi: 'vama', tobom: 'vama', izvini: 'izvinite', tvoj: 'vaš', tvoja: 'vaša', tvoje: 'vaše', tvoju: 'vašu', tvog: 'vašeg', tvom: 'vašem', tvoji: 'vaši', tvojoj: 'vašoj',
};
const VI_TO_YOU: Record<string, string> = Object.fromEntries(Object.entries(YOU_TO_VI).map(([a, b]) => [b, a]));
Object.assign(VI_TO_YOU, { vama: 'tebi', vas: 'te', biste: 'bi' });

/** "pomognete" → "pomogneš", "dodajte" → "dodaj", and back: from the table of forms, where a form can be one thing only. */
function otherNumber(w: string, to: 'sg' | 'pl', ctx: SerbianContext): string | undefined {
  const own = readings(w, ctx);
  const first = own[0]?.cell;
  if (!first || (first.tense !== 'pres' && first.tense !== 'imp')) return undefined;
  if (!own.every((r) => r.lemma === own[0].lemma && r.cell.kind === 'verb' && r.cell.tense === first.tense && r.cell.person === 2 && r.cell.num !== to)) return undefined;
  const spec = ctx.forms![own[0].lemma];
  return spec && [...paradigm(own[0].lemma, spec)].find(([, cells]) => cells.some((c) => c.kind === 'verb' && c.tense === first.tense && c.person === 2 && c.num === to))?.[0];
}

const imperatives = cached((a) => new Set(a.imperatives));

/** The sentence said to a stranger instead of a friend, or the other way round. */
function otherYou(clauses: string[][], ctx: SerbianContext): string[][] | null {
  const orders = imperatives(ctx.answers);
  const { toF, toM } = adjectives(ctx.answers);
  const isVi = (w: string) => /[aeij]te$/.test(w) && !NOT_YOU.has(w) && (orders.has(w.slice(0, -2)) || !/noun|adjective/.test(ctx.pos(w) ?? '') || !!otherNumber(w, 'sg', ctx));
  const all = clauses.flat();
  const formal = all.some((w) => /^(ste|niste|jeste|ćete|nećete|hoćete|biste|nemojte|vam|vas|vama|vaš\p{L}*|vi)$/u.test(w) || isVi(w));
  let changed = false;
  const swap = (w: string, i: number, clause: string[]): string => {
    const you = clause.some((x) => /^(si|nisi|jesi|ste|niste|jeste|bi|biste|budeš|budete|postaneš|postanete)$/.test(x));
    if (!formal) {
      // "Ti znaš" and "šta ti misliš", but "šta ti treba": there it is "to you".
      if (w === 'ti' && (i === 0 || clause.some((x) => /[aei]š$/.test(x) && !NOT_YOU.has(x)))) return 'vi';
      if (YOU_TO_VI[w]) return YOU_TO_VI[w];
      if (/[aei]š$/.test(w) && !NOT_YOU.has(w)) return `${w.slice(0, -1)}te`;
      // "Vrati!", but not "mora da vrati", "neka vrati".
      if (orders.has(w) && !clause.includes('da') && !clause.includes('neka')) return `${w}te`;
      const more = otherNumber(w, 'pl', ctx);
      if (more) return more;
      if (you && ctx.pos(w) !== 'noun') {
        const f = toF.get(w) ?? (toM.has(w) ? w : (participleToF(w) ?? (participleToM(w) ? w : null)));
        if (f && !(ctx.pos(clause[i + 1] ?? '') === 'noun' && toF.has(w))) return `${f.slice(0, -1)}i`;
      }
      return w;
    }
    if (w === 'vi') return 'ti';
    if (w === 'vas' && PREPOSITIONS.has(clause[i - 1])) return 'tebe';
    if (VI_TO_YOU[w]) return VI_TO_YOU[w];
    if (isVi(w)) return orders.has(w.slice(0, -2)) ? w.slice(0, -2) : (otherNumber(w, 'sg', ctx) ?? `${w.slice(0, -2)}š`);
    if (you && /li$/.test(w) && w.length > 3) return participleToM(`${w.slice(0, -1)}a`) ?? w;
    if (you && w.endsWith('i')) return toM.get(`${w.slice(0, -1)}a`) ?? w;
    return w;
  };
  const out = clauses.map((clause) =>
    clause.map((w, i) => {
      const to = swap(w, i, clause);
      if (to !== w) changed = true;
      return to;
    }),
  );
  return changed ? out : null;
}

// ---------- Clauses ----------

/** Splits the course's sentence at its punctuation and before "da", "kad", "ali"… */
function clausesOf(sentence: string): string[][] {
  const out: string[][] = [];
  for (const part of sentence.split(/[.,!?;:…–—()„“”"]+/)) {
    const words = normalize(part).split(' ').filter(Boolean);
    let clause: string[] = [];
    words.forEach((w, i) => {
      const opens = SUBORDINATORS.has(w === 'kada' ? 'kad' : w) || (JOINERS.has(w) && w !== 'i' && w !== 'ili');
      // "Da li", "kad god", "zato što", "bez obzira na": one opening.
      if (i > 0 && opens && clause.length && !JOINERS.has(clause.at(-1)!) && !(w === 'što' && clause.at(-1) === 'zato')) {
        out.push(clause);
        clause = [];
      }
      clause.push(w);
    });
    if (clause.length) out.push(clause);
  }
  return out;
}

interface Read {
  words: string[];
  question: boolean;
  /** Little words may open the sentence: something before them was taken out. */
  hosted: boolean;
  /** "Je l' radiš?": the "je" is no verb. */
  loose?: boolean;
  /** "Radiš li": the word asked about. */
  asks?: string;
}

const TO_CLITIC: Record<string, string> = { jesi: 'si', jesam: 'sam', jeste: 'ste', jesu: 'su', jesmo: 'smo' };

/** "Da li radiš", "radiš li" and "je l' radiš" are one question: takes the asking words out. */
function readQuestion(clause: string[]): Read {
  const lead = JOINERS.has(clause[0]) ? 1 : 0;
  const c = clause.slice(lead);
  const put = (words: string[], more: Partial<Read>): Read => ({ words: [...clause.slice(0, lead), ...words], question: true, hosted: true, ...more });
  if (c[0] === 'da' && c[1] === 'li') return put(c.slice(2), {});
  if (c[0] === 'jel') return put(c.slice(1), { loose: true });
  if (c[0] === 'je' && (c[1] === 'l' || c[1] === 'li')) return put(c.slice(2), { loose: true });
  if (TO_CLITIC[c[0]]) return put([TO_CLITIC[c[0]], ...c.slice(c[1] === 'li' ? 2 : 1)], {});
  if (c[1] === 'li') return { words: [...clause.slice(0, lead), c[0], ...c.slice(2)], question: true, hosted: false, asks: c[0] };
  return { words: clause, question: false, hosted: false };
}

const sameWords = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join(' ') === [...b].sort().join(' ');

/** Drops the subject pronoun: always understood from the verb. */
function withoutSubject(words: string[]): { words: string[]; subject?: string; at: number } {
  // "Mi" and "ti" are also "to me" and "to you", but never at the start of a clause.
  const first = JOINERS.has(words[0]) ? 1 : 0;
  // "Ko je ona?": there she is what is asked about.
  const at = words[0] === 'ko' ? -1 : words.findIndex((w, i) => SUBJECTS.has(w) && w !== 'ono' && (!(w in CLITICS) || i === first));
  if (at < 0) return { words, at };
  return { words: words.filter((_, i) => i !== at), subject: words[at], at };
}

interface ClauseMatch {
  ok: Verdict;
}

/** Verbs the word list has no part of speech for. */
const VERBS = /^(ne)?(ima(m|š|mo|te|ju|o|la|li|lo)?|mo(gu|že|žeš|žemo|žete|gao|gla)|mora(m|š|mo|te|ju|o|la)?|treba(ju|lo)?|sviđa(ju)?|dolazi(m|š|mo|te)?|stiže(m|š|mo|te)?|fali|stoji|bi(o|la|lo|li|ti)|bude(m|š|mo|te)?|hoću|hoćeš|hoće|hoćemo|hoćete|zove(m|š)?|živi(m|š|mo)?)$/;

/** The first words of a clause that cannot move. */
const fixedStart = (w: string) => JOINERS.has(w) || SUBORDINATORS.has(w) || QUESTIONS.has(w);

/** Same words: is the order one that Serbian allows? */
function judgeOrder(given: string[], model: string[], hosted: boolean, ctx: SerbianContext): Verdict {
  // Conjunctions and question words stay in front.
  let start = 0;
  while (start < model.length && fixedStart(model[start]) && (start === 0 || JOINERS.has(model[start - 1]))) {
    if (given[start] !== model[start]) return 'unsure';
    start++;
  }
  const lead = start > 0 && JOINERS.has(model[0]) ? 1 : 0;

  // The little words: together, in line, right behind the first word or phrase.
  const at = cliticsAt(given);
  if (at.length) {
    const first = at[0];
    const cluster = given.slice(first, at.at(-1)! + 1);
    if (!cluster.every(isClitic)) return 'order';
    // "Zvala me je": "je" comes last.
    if (cluster.lastIndexOf('je') !== cluster.length - 1 && cluster.includes('je')) return 'order';
    const rank = (w: string) => (w === 'je' ? 9 : CLITICS[w]);
    if (cluster.some((w, i) => i > 0 && rank(cluster[i - 1]) > rank(w))) return 'order';
    const before = given.slice(lead, first);
    const modelFirst = (cliticsAt(model)[0] ?? -1);
    const likeModel = modelFirst > 0 && first > 0 && given[first - 1] === model[modelFirst - 1] && first === modelFirst;
    if (!before.length ? !hosted : before.length > 1 && !likeModel && !onePhrase(before, model, ctx)) return 'order';
    if (hosted && before.length) return 'order';
    // "Moj je brat visok" is fine, "Visok moj je brat" isn't; "u je gradu" never is.
    if (before.length && !likeModel) {
      const [last, next] = [given[first - 1], given[at.at(-1)! + 1]];
      if (PREPOSITIONS.has(last) || last === 'ne' || last === 'ni') return 'order';
      const rest = withoutClitics(model);
      const k = rest.findIndex((w, i) => w === last && rest[i + 1] === next);
      if (k > lead && next && glued(last, next, ctx)) return 'unsure';
    }
  }

  // Phrases stay in one piece: "u gradu", "lepa kuća", "čaša vode", "ne znam".
  // And only one of them has moved: two moves make sentences nobody says.
  const g = withoutClitics(given);
  const m = withoutClitics(model);
  if (!oneMove(g, m, ctx) && !(start === 0 && mirrored(g, m, ctx))) return 'unsure';
  // "Nisam probao", never "probao nisam"; "neću moći", never "moći neću".
  const no = g.findIndex((w) => /^(ni(sam|si|je|smo|ste|su)|neć\p{L}+|nemoj|nemojte)$/u.test(w));
  if (g.slice(0, Math.max(no, 0)).some((w) => /(ao|eo|io|uo|la|li|lo|ti|ći)$/.test(w) && !/noun|adjective|adverb/.test(ctx.pos(w) ?? ''))) return 'unsure';
  return 'right';
}

/** Is `given` the model with one phrase moved, no phrase cut in two? */
function oneMove(given: string[], model: string[], ctx: SerbianContext): boolean {
  const n = model.length;
  if (given.join(' ') === model.join(' ')) return true;
  const cut = (i: number) => i === 0 || i === n || !glued(model[i - 1], model[i], ctx);
  for (let i = 0; i < n; i++) {
    if (!cut(i)) continue;
    for (let j = i + 1; j < n; j++) {
      if (!cut(j)) continue;
      for (let k = j + 1; k <= n; k++) {
        if (cut(k) && given.join(' ') === [...model.slice(0, i), ...model.slice(j, k), ...model.slice(i, j), ...model.slice(k)].join(' ')) return true;
      }
    }
  }
  return false;
}

const TIME = set('danas sutra večeras juče sinoć jutros noćas prekjuče prekosutra letos ujutru uveče popodne sad uvek često ponekad obično');

/**
 * "Večeras idem u bioskop" and "U bioskop idem večeras": when something happens and one other
 * phrase change places around the verb. What comes last is then what matters most, and both are said.
 */
function mirrored(given: string[], model: string[], ctx: SerbianContext): boolean {
  const n = model.length;
  if (given.length !== n) return false;
  const time = (p: string[]) => p.length === 1 && TIME.has(p[0]);
  const phrase = (p: string[]) => onePhrase(p, model, ctx) && (PREPOSITIONS.has(p[0]) || DETERMINERS.has(p[0]) || /^(noun|adjective)$/.test(ctx.pos(p[0]) ?? ''));
  const verb = (p: string[]) => p.length === (p[0] === 'ne' ? 2 : 1) && (ctx.pos(p.at(-1)!) === 'verb' || VERBS.test(p.at(-1)!));
  for (let i = 1; i < n - 1; i++) {
    for (let j = i + 1; j < n; j++) {
      const [a, v, b] = [model.slice(0, i), model.slice(i, j), model.slice(j)];
      if (given.join(' ') === [...b, ...v, ...a].join(' ') && verb(v) && ((time(a) && phrase(b)) || (time(b) && phrase(a)))) return true;
    }
  }
  return false;
}

/** Do these words form one phrase in the course's sentence ("moj najbolji drug")? */
function onePhrase(words: string[], model: string[], ctx: SerbianContext): boolean {
  if (!words.every((w, i) => i + 1 >= words.length || glued(w, words[i + 1], ctx))) return false;
  // "Ovo je jakna": there "ovo" and "jakna" are no phrase, the verb stands between them.
  return (FOCUS.has(words[0]) ? withoutClitics(model) : model).join(' ').includes(words.join(' '));
}

function glued(a: string, b: string, ctx: SerbianContext): boolean {
  if (PREPOSITIONS.has(a) || a === 'ne' || a === 'ni') return true;
  const [pa, pb] = [ctx.pos(a), ctx.pos(b)];
  const nominal = pb === 'noun' || pb === 'adjective' || DETERMINERS.has(b);
  if (FOCUS.has(a)) return true;
  if (MEASURE.has(a)) return nominal || pb === 'numeral' || pb === 'adverb' || (pb === undefined && !VERBS.test(b) && !/(ao|eo|io|uo|la|li|lo|ti|ći|m|š|mo|te)$/.test(b));
  if (DETERMINERS.has(a)) return pb === 'noun' || (pb === 'adjective' && !/^(to|ovo|ono)$/.test(a));
  if (pa === 'adjective') return pb === 'noun' || pb === undefined;
  // A word the list doesn't know may well describe the next one: "kiselu vodu".
  const plain = (w: string) => ctx.pos(w) === undefined && !VERBS.test(w) && !fixedStart(w) && !SUBJECTS.has(w) && !/^(ni(sam|si|je|smo|ste|su)|ne\p{L}+)$/u.test(w);
  if (plain(a) && (pb === 'noun' || (plain(b) && !PREPOSITIONS.has(b)))) return true;
  if (pa === 'numeral') return nominal;
  return pa === 'noun' && pb === 'noun';
}

const WORST: Verdict[] = ['right', 'unsure', 'order', 'wrong'];
const worse = (a: Verdict, b: Verdict) => (WORST.indexOf(a) >= WORST.indexOf(b) ? a : b);

/** One clause of the answer against one of the course's. */
function matchClause(given: string[], model: string[], opts: MatchOptions, ctx: SerbianContext): ClauseMatch {
  if (given.join(' ') === model.join(' ')) return { ok: 'right' };
  const m = readQuestion(model);
  const g = readQuestion(given);
  if (g.question && !m.question && !opts.question) return { ok: 'wrong' };
  // "Li" follows a verb: "Imate li sobu", not "sobu li imate".
  if (g.asks && g.asks !== m.asks && (/(ti|ći)$/.test(g.asks) || !(ctx.pos(g.asks) === 'verb' || VERBS.test(g.asks) || !ctx.pos(g.asks)))) return { ok: 'order' };
  let best: Verdict = 'wrong';
  const forms = (r: Read): string[][] => (r.loose ? [r.words, ['je', ...r.words]] : [r.words]);
  for (const mw of forms(m)) {
    for (const gw of forms(g)) {
      const mc = canonical(mw, ctx.answers);
      const gc = canonical(gw, ctx.answers);
      const tries: [string[], string[], boolean][] = [[gc, mc, g.hosted]];
      const gs = withoutSubject(gc);
      const ms = withoutSubject(mc);
      // Little words may open what is left only because the pronoun stood there.
      const hosted = g.hosted || (!!gs.subject && gs.at === (JOINERS.has(gc[0]) ? 1 : 0));
      // Left out by the learner; not when it makes a contrast ("ti pereš, ja usisavam").
      if (ms.subject && !gs.subject && !opts.contrast) tries.push([gc, ms.words, g.hosted]);
      // Added by the learner: it has to be the subject of the English.
      if (gs.subject && !ms.subject && opts.subjects.has(gs.subject)) tries.push([gs.words, mc, hosted]);
      if (gs.subject && gs.subject === ms.subject) tries.push([gs.words, ms.words, hosted]);
      for (const [a, b, open] of tries) {
        if (!sameWords(a, b)) continue;
        // An added or moved pronoun opens the clause or follows the little words: "Umoran sam ja".
        const loosePronoun = gs.subject && a === gs.words && gs.at !== ms.at && gs.at > (fixedStart(gc[0]) ? 1 : 0) && !isClitic(gc[gs.at - 1]);
        const v = loosePronoun ? worse('unsure', judgeOrder(a, b, open, ctx)) : judgeOrder(a, b, open, ctx);
        if (WORST.indexOf(v) < WORST.indexOf(best)) best = v;
      }
    }
  }
  return { ok: best };
}

interface MatchOptions {
  /** The course's sentence is a question. */
  question: boolean;
  /** Two subjects set against each other: the pronouns are needed. */
  contrast: boolean;
  /** Pronouns the English subject allows. */
  subjects: Set<string>;
}

const memoKey = (i: number, j: number) => i * 100 + j;

/** Lines the learner's words up with the course's clauses, in order. */
function matchClauses(words: string[], clauses: string[][], opts: MatchOptions, ctx: SerbianContext): Verdict {
  const memo = new Map<number, Verdict>();
  const go = (from: number, c: number): Verdict => {
    if (c === clauses.length) return from === words.length ? 'right' : 'wrong';
    const key = memoKey(from, c);
    const known = memo.get(key);
    if (known) return known;
    let best: Verdict = 'wrong';
    const last = c === clauses.length - 1;
    for (let size = Math.max(1, clauses[c].length - 3); size <= clauses[c].length + 3 && from + size <= words.length; size++) {
      if (last && from + size !== words.length) continue;
      const here = matchClause(words.slice(from, from + size), clauses[c], opts, ctx).ok;
      if (here === 'wrong') continue;
      const all = worse(here, go(from + size, c + 1));
      if (WORST.indexOf(all) < WORST.indexOf(best)) best = all;
    }
    memo.set(key, best);
    return best;
  };
  return go(0, 0);
}

/** Orders the clauses can come in: "Zovi me kad stigneš" and "Kad stigneš, zovi me". */
function clauseOrders(clauses: string[][], ctx: SerbianContext): string[][][] {
  const orders = [clauses];
  if (clauses.length === 2) {
    const [a, b] = clauses;
    const movable = (c: string[]) => MOVABLE.has(c[0] === 'kada' ? 'kad' : c[0]) && c.length > 1;
    const polite = (c: string[]) => c.some((w) => POLITE_WORDS.has(w)) && c.length <= 2;
    // "Dan kad sam stigao": there "kad" describes the day.
    const alone = (c: string[]) => c.length === 1 && ctx.pos(c[0]) === 'noun';
    if ((movable(a) !== movable(b) && !alone(a) && !alone(b)) || polite(a) || polite(b)) orders.push([b, a]);
  }
  return orders;
}

// ---------- Diacritics ----------

const ALWAYS = [...SUBJECTS, ...Object.keys(CLITICS), ...QUESTIONS, ...SUBORDINATORS, 'nisam', 'nije', 'nećeš', 'neću', 'hoćeš', 'hoću'];

/** Puts č ć š ž đ back where the sentence shows which word was meant. */
function restore(words: string[], models: string[][], answers: Answers): { words: string[]; changed: boolean } {
  const known = new Map<string, string>();
  const loose = (w: string) => foldDiacritics(w).replaceAll('dj', 'd');
  const wanted = new Set(models.flat());
  for (const w of [...groupWords(answers), ...ALWAYS, ...wanted]) known.set(loose(w), w);
  const everything = new Set([...wanted, ...groupWords(answers), ...ALWAYS]);
  let changed = false;
  const out = words.map((w) => {
    const to = everything.has(w) ? undefined : known.get(loose(w));
    if (!to || to === w) return w;
    changed = true;
    return to;
  });
  return { words: out, changed };
}

// ---------- The whole sentence ----------

const SUBJECT_OF: [RegExp, string][] = [
  [/\bi\b/, 'ja'],
  [/\byou\b/, 'ti vi'],
  [/\bhe\b/, 'on'],
  [/\bshe\b/, 'ona'],
  [/\bwe\b|\blet's\b/, 'mi'],
  [/\bthey\b/, 'oni one'],
];

const ONE_SEX = /\((?:[^)]*\b)?(?:wo)?man\b[^)]*\)/i;
const ONE_YOU = /\((?:[^)]*\b)?(?:polite|formal|informal|friend|several)\b[^)]*\)|\bkids\b|\bsir\b|\bmadam\b|\baunt(ie)?\b|\buncle\b|, \w+ and \w+|\byou all\b|\byou\b.*\btogether\b|\byourselves\b/i;

/** "Did you hear, Una?": the one spoken to is a woman, or a man, whatever the speaker is. */
const ADDRESSED = /(?:^|, )(?:una|ana|jelena|vesna|tara|sara|lidija|marko|luka|nenad|miloš|stefan|alberto)[?!.,]/i;

const variantCache = new WeakMap<Answers, Map<string, string[][][]>>();

/** The course's sentence in every version that depends on who speaks to whom. */
function versions(model: string, prompt: string, ctx: SerbianContext): string[][][] {
  let known = variantCache.get(ctx.answers);
  if (!known) variantCache.set(ctx.answers, (known = new Map()));
  const key = `${prompt}|${model}`;
  let out = known.get(key);
  if (!out) {
    const clauses = clausesOf(model);
    out = [clauses];
    const add = (v: string[][] | null) => v && out!.push(v);
    if (!ONE_YOU.test(prompt)) add(otherYou(clauses, ctx));
    const toSomebody = ADDRESSED.test(prompt) && clauses.flat().some((w) => /^(si|nisi|jesi|budeš|ste|niste|jeste)$/.test(w));
    if (!ONE_SEX.test(prompt) && !toSomebody) for (const v of [...out]) add(otherSex(v, ctx));
    known.set(key, out);
  }
  return out;
}

/** The course's sentence, written out in every version that says the same: ti or Vi, a man or a woman. */
export function sayings(model: string, prompt: string, ctx: SerbianContext): string[] {
  const words = [...model.matchAll(/[\p{L}\d]+(?:['’]\p{L}+)*/gu)];
  return versions(model, prompt, ctx).flatMap((clauses, n) => {
    const flat = clauses.flat();
    if (!n) return [model];
    if (flat.length !== words.length) return [];
    let out = '';
    let end = 0;
    words.forEach((m, i) => {
      const same = normalize(m[0]) === flat[i];
      const capital = /^\p{Lu}/u.test(m[0]);
      out += model.slice(end, m.index) + (same ? m[0] : capital ? flat[i][0].toUpperCase() + flat[i].slice(1) : flat[i]);
      end = m.index + m[0].length;
    });
    return [out + model.slice(end)];
  });
}

export function matchSerbian(input: string, accepted: readonly string[], prompt: string, ctx: SerbianContext): Match {
  const raw = normalize(input).split(' ').filter(Boolean);
  if (!raw.length) return { verdict: 'wrong', accentsOff: false };
  const english = prompt.toLowerCase().replace(/’/g, "'");
  const subjects = new Set(SUBJECT_OF.flatMap(([re, sr]) => (re.test(english) ? sr.split(' ') : [])));
  let best: Match = { verdict: 'wrong', accentsOff: false };
  for (const model of accepted) {
    for (const clauses of versions(model, prompt, ctx)) {
      const { words, changed } = restore(raw, clauses, ctx.answers);
      const spoken = clauses.filter((c) => withoutSubject(canonical(c, ctx.answers)).subject);
      const opts: MatchOptions = { question: /\?/.test(model) || /\?/.test(prompt), contrast: spoken.length > 1, subjects };
      for (const order of clauseOrders(clauses, ctx)) {
        const verdict = matchClauses(words, order, opts, ctx);
        if (WORST.indexOf(verdict) < WORST.indexOf(best.verdict) || (verdict === best.verdict && verdict === 'right' && best.accentsOff && !changed)) best = { verdict, accentsOff: changed };
      }
      if (best.verdict === 'wrong') {
        const flat = clauses.flat();
        const [g, m] = [canonical(words, ctx.answers), canonical(flat, ctx.answers)];
        // All the right words, moved across the sentence; or one swapped for a word that means the same.
        if (sameWords(g, m) && g.length > 1) best = { verdict: 'unsure', accentsOff: changed };
        else if (oneSynonym(g, m, ctx) || newOrTheNew(g, m, english, ctx)) best = { verdict: 'unsure', accentsOff: changed };
      }
    }
  }
  // "Dajte mi hleb, molim te": a friend and a stranger in one breath.
  if (best.verdict === 'right' && mixesYou(input, ctx.answers) && !accepted.some((m) => mixesYou(m, ctx.answers))) best = { ...best, verdict: 'wrong' };
  // "Ona voli ne kafu": *ne* belongs to its verb.
  if (best.verdict === 'unsure' && raw.some((w, i) => w === 'ne' && raw[i + 1] && !accepted.some((m) => ` ${foldDiacritics(normalize(m))} `.includes(` ne ${foldDiacritics(raw[i + 1])} `)) && accepted.some((m) => ` ${normalize(m)} `.includes(' ne ')))) best = { ...best, verdict: 'order' };
  // "Si kako, Ana?": whatever follows, no sentence opens with one of these.
  if (best.verdict === 'unsure' && NEVER_FIRST.has(raw[0]) && !/^l[i'’]?$/.test(raw[1] ?? '') && !accepted.some((m) => normalize(m).split(' ')[0] === raw[0])) best = { ...best, verdict: 'order' };
  // "Noć laku": the adjective stands before its noun.
  if ((best.verdict === 'unsure' || best.verdict === 'right') && accepted.some((m) => turnedRound(raw, m, accepted, ctx))) best = { ...best, verdict: 'order' };
  return best;
}

/** Adjectives heard after their noun as well: "dan ceo", "nedelje prošle". */
const EITHER_SIDE = set('ceo sledeći prošli dragi mili');
const MONTH = /^(januar|februar|mart|april|maj|jun|jul|avgust|septemb|oktob|novemb|decemb)/;
const BE = /^(je|su|sam|si|smo|ste|nije|nisu|nisam|nisi|nismo|niste|bi\p{L}*)$/u;

/** The same words, but an adjective of the course's sentence comes right after the noun it belongs to. */
function turnedRound(given: string[], accepted: string, all: readonly string[], ctx: SerbianContext): boolean {
  const model = normalize(accepted).split(' ');
  if (!sameWords(given.map(foldDiacritics), model.map(foldDiacritics))) return false;
  // "Da li je gotova večera?" can be turned round: there the adjective says something about the noun.
  const past = model.some((w) => readings(w, ctx).some((r) => r.cell.tense === 'past' && r.lemma !== 'biti'));
  const is = past || /^(to|ovo|ono|ja|ti|on|ona|mi|vi|oni|one)$/.test(model[0]) ? -1 : model.findIndex((w) => BE.test(w));
  // "Taj pas je pravi đavo": who it is about comes before the verb, so what follows is one phrase.
  const known = is > 0 && given.slice(0, is + 1).join(' ') === model.slice(0, is + 1).join(' ') && model.slice(0, is).some((w, i) => !PREPOSITIONS.has(model[i - 1]) && readings(w, ctx).some((r) => r.cell.kind === 'noun' && r.cell.case === 'nom'));
  if (is >= 0 && !known) return false;
  const has = (sentence: string, pair: string) => ` ${foldDiacritics(sentence)} `.includes(` ${foldDiacritics(pair)} `);
  return model.some((a, i) => {
    const noun = model[i + 1];
    // "Januara sedmog" is said of dates.
    if (!noun || i < is || MONTH.test(noun) || DETERMINERS.has(a) || !has(given.join(' '), `${noun} ${a}`) || all.some((m) => has(normalize(m), `${noun} ${a}`))) return false;
    const nouns = readings(noun, ctx).filter((r) => r.cell.kind === 'noun');
    return readings(a, ctx).some((r) => r.cell.kind === 'adj' && !EITHER_SIDE.has(r.lemma) && nouns.some((n) => n.cell.case === r.cell.case && n.cell.num === r.cell.num && n.cell.gender === r.cell.gender));
  });
}

/** "Je li" and "bi li" are the exception. */
const NEVER_FIRST = set('sam si je smo ste su bih bi bismo biste ću ćeš će ćemo ćete me te ga mu joj nam vam im ih se li');

/** "Idi pravo, molim Vas": a friend and a stranger in one breath. */
export function mixesYou(sentence: string, answers: Answers): boolean {
  const words = normalize(sentence).split(' ');
  const orders = imperatives(answers);
  // "Da vas vidi" is no order.
  const opener = (i: number): string => (i > 0 && isClitic(words[i - 1]) ? opener(i - 1) : (words[i - 1] ?? ''));
  const order = (w: string, i: number) => orders.has(w) && opener(i) !== 'da' && opener(i) !== 'neka';
  const friend = words.some((w, i) => /^(si|nisi|jesi|ćeš|nećeš|hoćeš|budeš|nemoj|te|tebe|tebi|tobom|tvoj\p{L}*)$/u.test(w) || (/[aei]š$/.test(w) && !NOT_YOU.has(w)) || order(w, i));
  const stranger = words.some((w) => /^(ste|niste|jeste|ćete|nećete|hoćete|budete|nemojte|vas|vam|vama|vaš\p{L}*)$/u.test(w) || (w.endsWith('te') && orders.has(w.slice(0, -2))));
  return friend && stranger;
}

function oneSynonym(given: string[], model: string[], ctx: SerbianContext): boolean {
  if (!ctx.synonyms || given.length !== model.length || model.length < 2) return false;
  const different = given.flatMap((w, i) => (w === model[i] ? [] : [i]));
  if (different.length !== 1) return false;
  const [a, b] = [given[different[0]], model[different[0]]];
  // Two forms of one word are a mistake of grammar, not a synonym; nor is "dva" for "dve" or "ovaj" for "ovu".
  const lemmas = new Set(readings(a, ctx).map((r) => r.lemma));
  if (![a, b].every((w) => /^(noun|verb|adjective|adverb)$/.test(ctx.pos(w) ?? '')) || readings(b, ctx).some((r) => lemmas.has(r.lemma))) return false;
  return !isClitic(a) && !isClitic(b) && a.slice(0, 3) !== b.slice(0, 3) && ctx.synonyms(a, b);
}

/**
 * "Kupila je nov telefon" or "novi telefon": the textbook keeps "novi" for "the new", people say both.
 * Not after "je" ("To je dobar film"), not in greetings, and "moj novi telefon" has only the long form.
 */
function newOrTheNew(given: string[], model: string[], english: string, ctx: SerbianContext): boolean {
  if (given.length !== model.length || !/\b(a|an|the|one)\b/.test(english)) return false;
  const different = given.flatMap((w, i) => (w === model[i] ? [] : [i]));
  if (different.length !== 1) return false;
  const i = different[0];
  const masculine = (w: string) => readings(w, ctx).filter((r) => r.cell.kind === 'adj' && !r.cell.degree && r.cell.case === 'nom' && r.cell.num === 'sg' && r.cell.gender === 'm');
  const [a, b] = [masculine(given[i]), masculine(model[i])];
  const before = model.slice(0, i);
  const is = before.some((w) => /^(je|sam|si|smo|ste|su)$/.test(w)) && !model.some((w) => readings(w, ctx).some((r) => r.cell.tense === 'past'));
  return a.some((r) => b.some((x) => x.lemma === r.lemma)) && !is && !DETERMINERS.has(before.at(-1) ?? '') && readings(model[i + 1] ?? '', ctx).some((r) => r.cell.kind === 'noun' && r.cell.gender === 'm') && model[i + 1] !== 'dan';
}
