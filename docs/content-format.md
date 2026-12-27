# Writing units: the source format

Each unit is one plain-text file, `content/source/a1-02.txt`. It is written to be easy to
read and correct: Serbian on the left, English after ` = `.
`npm run content` compiles every source into `content/units/*.json` (what the app reads)
and `content/vocab.json`; `npm run check` also validates them and plays every exercise
automatically. Never edit the JSON by hand.

## Header

```
# a1-02 | Kako si? | How are you?
section: 1
situation: Ana asks how you are; then her mother arrives and you switch to Vi.
reviewed: yes
```

`reviewed: yes`: the whole course is signed off; new units are written with it too.

## Words

```
## words
kako = how [adv]
kako si = how are you? (informal)
umoran = tired (m; f: umorna) [adj]
majka = mother [n f]
```

Every Serbian word used anywhere in the unit needs a line here (or in an earlier unit):
it is what the learner sees when tapping a word. Multi-word chunks are fine and count as
one item. `[pos gender]` adds the word to the master vocabulary: pos is one of n, v, adj,
adv, pron, num, prep, conj, part, interj, phr; then m / f / n for nouns, impf / pf for
verbs. Each new word must appear in at least 3 exercises of its unit.

`šumu ~ šuma = forest (object)` declares another form of a word that has a `[pos]` line here
or in an earlier unit. Forms are counted together with their word: the unit that teaches the
word needs 3 exercises for all its forms, and a new form of an older word needs at least 1.

```
## english
how are you = kako si
```

Hints for English prompts (English → Serbian).

## Grammar cards

```
## grammar ti-vi | Ti or Vi? | Informal and polite "you"
A paragraph of text. Serbian in *asterisks* shows in blue.
| | Casual | Polite
| Hello | *Zdravo!* | *Dobar dan!*
- Kako si? = How are you? (informal)
- Kako ste? = How are you? (polite)
! A tip, shown in a yellow box.
```

Lines starting with `|` make a table (first one is the header), `- ` spoken examples,
`! ` a tip; anything else is a paragraph.

## Forms

```
## forms
pije ~ piti = (he, she) drinks
```

Optional, before the grammar: other forms of words already taught that only a question or a sentence uses. They get a hint
when tapped, but never turn up as extra tiles.

## Lessons and exercises

```
## lesson Fine, not bad, so-so [parts]
```

Kinds: `[conversation]` (lesson 1), `[parts]`, `[your-turn]` (last lesson).

**At most 10 new words and phrases in a lesson** (`MAX_NEW` in `src/engine/pacing.ts`), counted for somebody who takes the
course in order; forms of a word count once. `npm run validate` refuses more. Two ways out: leave a word that the
conversation does not use to a later lesson (often it stands only in `match:`), or tell the conversation in two
sittings. `## more Title`, right after the conversation's exercises, starts the second one, with its own `talk:` and at least five
exercises. It becomes lesson `…-l1b` (then `…-l1c`), so no other lesson changes its number.

**Nobody only repeats what they were told.** A reply equal to the line before it (*Dobar dan! / Dobar dan!*) is refused by
`npm run validate`. Give the greeting back with something to go on with: *Dobar dan! Kako ste?*

**Every question needs Serbian.** A question whose text and options are all English, or names only, can be answered without
knowing a word, so `npm run validate` refuses it (`scripts/serbian-first.ts`). About a conversation, ask in Serbian with `qs:`.

**One dialogue in a lesson at most**: the `talk:`, one `say`/`build` or the `roleplay:`. A second one is refused by
`npm run validate`. Write the other replies as sentences to build, type, hear or complete. A checkpoint tells one story too;
only a roleplay may follow it. The app keeps to the same limit in every session it puts together (`isTalk` in `src/engine/session.ts`).

A lesson longer than 12 exercises is split by the compiler: it keeps 10, and the rest
become *Extra practice* lessons of about 10 (before *Your turn*). Write as many practice
lines as you like at the end of a unit; they are spread into short lessons automatically.
Every practice line is one natural thing a person would say, and its English says all of
it. A question with its answer is fine (*Ko plaća? Ja plaćam. = Who's paying? I am.*);
a question followed by a correction, or English that covers only half the line, is not.
`scripts/source-lines.test.ts` enforces this: a Serbian line with more sentence breaks than
its English fails the tests.
One exercise per line. In option lists the **first option is the right one** (the app
shuffles them); `+` marks another right option. The app adds its own near misses to tiles, listening, gaps and replies,
so write wrong options that are plausible: a whole sentence rather than a single word, about as long as the right one,
and never something that could be said there.

| Line | Exercise |
| --- | --- |
| `s: Dobro sam, hvala. = I'm fine, thanks.` | A sentence. Becomes, in rotation: tiles, listening (type), tiles into English, typing, listening (pick), typing into English. Alternatives: `sr1 \|\| sr2 = en1 / en2`. Force a type with `s tiles:`, `s tiles-en:`, `s type:`, `s type-en:`, `s listen:`, `s pick:`. |
| `say ana: Kako si? = How are you? -> Dobro sam. \| Laku noć. \| +Odlično!` | Dialogue reply (pick). |
| `build ana: Kako si? = How are you? -> Dobro sam, hvala.` | Dialogue reply built from tiles. |
| `q: Which is polite? -> Kako ste? \| Kako si?` | Question, Serbian options. |
| `qs: Gde je Una? -> U parku \| Na poslu \| Kod kuće @4` | Question in Serbian about the conversation above, Serbian options. `@4`: its fourth line proves the answer and is shown afterwards. |
| `qe: *Onako* What does it mean? -> so-so \| great \| bad` | Question with English options: it starts with the Serbian it is about, between asterisks, which is also read aloud. |
| `fill: ___ sam. = I'm fine. -> Dobro \| Dobar` | Fill the gap, pick. |
| `fill type: Kako ___? = How are you? -> si` | Fill the gap, type (`/` separates accepted answers). |
| `aspect: Juče sam ___ pismo. = I wrote a letter yesterday. -> pisao \| *napisao :: why` | Aspect choice: imperfective first, perfective second, `*` on the right one. |
| `match: kako = how; dobro = well; loše = badly` | Match pairs (3–6), or `match: auto`. |

After any exercise: `note: …` (shown after answering), `grammar: card-id` (opens the card
the first time, links the pattern to review), `hint: …` (fill only; text for the learner, never a card name), `do: …` (custom
instruction).

Conversation (read and listen, line by line):

```
talk: One day in Belgrade
vesna: Dobro jutro! = Good morning!
you: Dobro jutro! = Good morning!
```

Roleplay with branches (first node starts; `+` right reply → next node or `end`;
`-` wrong reply :: why):

```
roleplay: Your turn
@n1 vesna: Dobro jutro! = Good morning!
+ Dobro jutro! -> n2
- Laku noć! :: It's morning: *Dobro jutro*.
@n2 una: Laku noć! = Good night!
+ Laku noć! -> end
```

### Extra word lessons

```
## extra Raw or fried?
sirov = raw [adj] | Ovo meso je sirovo! = This meat is raw! | sirovo = raw (neuter)
jaje = egg [n n] | Hoću dva jaja. = I want two eggs. | jaja = eggs
```

3 to 6 words, one per line: `word = meaning [pos] | sentence = English | other forms in it`. No other lines are
needed: the compiler makes a matching exercise of the words and uses each sentence twice, first to understand and
then to write or build. A form belongs to the word of its line unless `~ word` or its own `[pos]` says otherwise.
These lessons go before the unit's last lesson and take new lesson numbers, so saved progress is untouched.

Names and other words always written with a capital go in `content/names.json`; the app and the compiler use it
wherever a word stands by itself.

A blank line ends a conversation or roleplay. Lines starting with `//` are comments.
Speakers are the ids in `content/characters.json`.

## Other right answers: `content/answers.txt`

One file for the whole course: what counts as right besides the model answer. Synonyms, man/woman pairs, imperatives and
whole sentences. The top of the file explains the format and lists what the app works out by itself (dropped pronouns, word
order, ti/Vi…), which must not be repeated there. `npm run content` compiles it and stops on a line no exercise uses.

Only certainly right answers belong there: what the rules cannot judge counts neither for nor against the learner.

## Word forms and grammar rules: `content/forms.txt`, `content/grammar-rules.txt`

`npm run content` makes three more files from these two; none of them is edited by hand:

- `content/forms.json`: how each word changes. Regular words need no line; `forms.txt` lists the exceptions (its top explains the format).
- `content/tags.json`: which grammar cards each exercise uses. For scripts and tests only, not part of the app.
- `content/returns.json`: words that no later unit uses again, not even in a `back:` sentence, and the sentence of their own unit that brings them back a few units later
  (whole when it is short, otherwise with that word to write).
- `content/spiral.json`: when each card comes back in later units, in which sentence, and which word is left out.

**A new grammar card needs one line in `grammar-rules.txt`:** `card = pattern | pattern`, with `!` after the word to leave out, for example
`locative = u/na {noun dat sg}!`. The test `scripts/spiral.test.ts` fails when a card does not come back often enough.

## New sentences for older words: `content/practice/<unit>.txt`

One file per unit from A1-04 on. They bring words and grammar of earlier units back in sentences the course has nowhere
else, and are always answered by writing. No lesson lists them: `npm run content` gives each one to a word lesson of the unit in
which all its words are known (`content/practice.json`), and the app uses them in second and gold rounds, unit reviews,
checkpoints and daily reviews. First rounds and jump tests never have them.

```
# a1-20
Serbian. || Another right way. = English.
tell: A situation, in English. -> Serbian. || Other. = What it means.
ask una: A question in Serbian? = Its English? -> What to answer, in English. -> Serbian. || Other. = English.
change [card-id]: Serbian. = English. -> What to change, in English. -> Serbian. || Other. = English.
```

- `back: Serbian. = English.` brings back words that no later unit uses, in another tense, person, negative or company than the sentence they
  were learned in. It has a sure place: in the second round of its lesson (at most two for each word lesson of the unit) or in the unit review. A word
  brought back like this leaves `content/returns.json` by itself.
- A plain line is a sentence to translate. It must be new and hold at least one word of an earlier unit.
- `ask` takes a speaker id from `content/characters.json`; the card in `change` is optional (shown when the answer is wrong).
- Every Serbian word must have been taught by that unit, in this or another form; at most 9 words in the first answer.
  The compiler stops on anything else and says in which unit a word would be fine.
- Answers to `tell` and `ask` are open: a different answer made of real words is *Maybe right* and doesn't count. In a `change`,
  the word that had to change may not stay as it was.
- The hint shows the dictionary words the answer needs and the screen doesn't. Where a form belongs to two words ("operi":
  *oprati*, *opera*), the table `MEANT` in `scripts/known-words.ts` says which one is meant; if both occur, there is no hint.

## Longer texts: `content/passages/<unit>.txt`

Stories, letters, adverts, radio, messages: heard first, then read. At most one per unit, compiled by `npm run content` to
`content/passages.json`. It opens when its unit is done, stands after the unit on the path and in Review → Stories, and nothing
waits for it.

```
# Srpski naslov | English title
kind: Voice message
about: Who, where, when, in English: all the learner knows before listening.
cast: sluzbenica = Maja; vozac = Kurir
questions: sr

una: Serbian. = English.
text: Serbian. = English.

new: vetar, vetra = wind; sela! = sat down
names: Mina, Goran

q ear gist: Question? -> Right | Wrong | Wrong | Wrong :: Why, in English, quoting the text.
q inference: Question? -> Right | Wrong | Wrong | Wrong :: Why. @ Words of the text / More words of it
dictate: A sentence of the text.
```

- Each line is one paragraph, read by a speaker of `content/characters.json` or, with `text:`, by a narrator. Sophie
  reads everything; the narrator and the men are recorded with Nicholas as well, for who switches that on. At most 70 words in one. `cast:` gives a voice another name in this text only.
- `questions: sr` puts questions and answers in Serbian (from B1-36 on); without it they are in English. The right answer comes first, the app
  mixes them. Kinds: `gist`, `detail`, `inference`, `tone`, `intent`. Four to six, at least one by ear (`ear`, these come first) and at
  least two of the last three kinds. Always four options; the right answer should not stand out by its length.
- Every question names the one to three sentences that prove its answer: the Serbian quoted in the explanation or, where it quotes none, what
  follows ` @ ` (parts separated by ` / `; not shown). The compiler stops if the text doesn't say it. The app uses them for the
  clue before answering and for the proof after it.
- `npm run audio` also notes when each sentence of a clip starts and ends (`content/passage-times.json`), so that one sentence can be shown
  and played alone. The clip itself is not touched.
- Every Serbian word must have been taught by that unit, in this or another form, or stand in `new:` (forms with a comma, meanings
  with a semicolon) or `names:`. With `!` a known spelling gets another meaning: *sela* "sat down", not "of the village".

| Level | Words | New words | Dictation, in words |
|---|---|---|---|
| A1 | 80 to 120 | 6 | 5 to 13 |
| A2 | 150 to 240 | 10 | 7 to 14 |
| B1 | 180 to 320 | 16 | 8 to 16 |
| B2 | 200 to 400 | 22 | 9 to 18 |
