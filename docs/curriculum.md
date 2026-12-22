# Curriculum: A1 to B2

**Status: approved (21 December 2026)** by the owner, and checked by the native reviewer
(Una). This is the source of truth for content production. The first draft (47 units) was
judged too thin; this version is about four times bigger, closer to the size of
Duolingo's largest courses, with more and more detailed lessons per topic. Changes to the
unit order still need the owner's approval.

The plan is split into one file per level:

| Level | File | Sections | Units | Lessons | New words (total) |
| --- | --- | --- | --- | --- | --- |
| A1 | [curriculum/a1.md](curriculum/a1.md) | 6 | 45 | 423 | ~750 (~750) |
| A2 | [curriculum/a2.md](curriculum/a2.md) | 8 | 51 | 608 | ~980 (~1,730) |
| B1 | [curriculum/b1.md](curriculum/b1.md) | 9 | 54 | 721 | ~1,370 (~3,090) |
| B2 | [curriculum/b2.md](curriculum/b2.md) | 10 | 48 | 625 | ~1,560 (~4,650) |
| **Total** | | **33** | **198** | **2,377** | **~4,650 words + ~1,500 chunks and idioms** |

On top of the lessons: 198 unit reviews, 33 section checkpoints (each with a longer
story), unlimited review sessions, and the optional Cyrillic module at B2.

**For the native reviewer.** Serbian is in *italics*. Please check that every phrase is
natural, everyday, ekavian Serbian, and that register labels (informal / formal) are right.
Lines marked **Check:** are questions for you. Corrections go straight into these files
(git keeps the history).

---

## 1. The fastest route to real conversation

The goal is to hold everyday conversations as soon as possible, and to learn them well.
Every unit follows these rules:

1. **Conversation first.** Each unit starts from a real situation you will meet in Serbia
   or with Una's family, and ends with you taking part in that conversation.
2. **Chunks before rules.** High-value phrases are taught whole long before their grammar
   is explained: *Kako se zoveš?*, *Sviđa mi se*, *Treba mi*, *Može jedna kafa?*,
   *Nedostaješ mi*. You can say them in the first weeks; the grammar unit later explains
   why they work.
3. **Spoken frequency decides.** Words are chosen by how often they are said and how
   useful they are in conversation. No zoo animals or stationery.
4. **One topic, taught in depth.** Each unit has eight lessons on a single situation, so
   you practise it from every angle (listening, reading, building sentences, typing,
   speaking in the dialogue) before moving on.
5. **Recognise first, produce second.** Hard forms (rare plural cases, the aorist,
   verbal adverbs) are taught for understanding before, or instead of, producing them.
6. **Use what you already know.** Notes compare Serbian with Italian and Spanish wherever
   it helps (see section 3).
7. **Spaced repetition does the memorising.** Every new word, chunk and grammar pattern
   enters the review queue; mistakes come back sooner. Reviews are unlimited.
8. **Use it the same day.** Many units end with a *mission*: something to say for real,
   to Una or her family, that day.

### Pace

A lesson takes 3–5 minutes and brings 3–8 new words or chunks. Word lessons are taken twice (see *Rounds*
in [decisions.md](decisions.md)), so the course is about 4,350 sessions: roughly three years at 15 minutes a
day, or a year and a half at 30. Honest note: the app can take
you to confident everyday conversation on its own; real B2 also needs lots of listening and
talking with people. The missions start that from the first week.

---

## 2. How every unit works

Each unit has these lessons and a unit review (the trophy on the path). Larger parts are split into short
lessons, and extra word lessons before *Your turn* widen the topic, so a unit has 8 to 19:

| Lesson | What happens |
| --- | --- |
| 1. The conversation | A short dialogue in the unit's situation. You listen, read, tap words for hints, answer comprehension questions. New words are highlighted. |
| 2–7. The parts | Six lessons on the dialogue's words, chunks and grammar, one piece at a time: word tiles, matching, listening, typing, fill-the-ending, aspect choice and dialogue replies. A grammar card opens the first time a new pattern appears. |
| 8. Your turn | The same conversation again, now with you speaking (dialogue reply and branching roleplay with several valid paths). |
| Unit review | Everything in the unit, mixed, plus items from earlier units. Passing it unlocks the next unit. You can also test out of a unit from here. |

Units are grouped into **sections** of 5–7 units. Each section ends with a **checkpoint**:
a longer story to listen to and answer questions on, then a mixed test. Passing a
checkpoint lets you jump ahead to the next section.

Every unit lists:

- **Situation**: the conversation the unit builds towards (when it isn't obvious).
- **Grammar**: what is explained, with a grammar card.
- **Lessons 2–7**: the six teaching lessons.
- **Chunks**: phrases taught whole, often before their grammar.
- **Words**: the most important new vocabulary. A1 and A2 list it in full; B1 and B2 show
  a sample, and the full list is drafted unit by unit during content production (into
  `content/vocab.json`, with frequency rank and forms).
- **Mission** (some units): something to say for real.

### Recurring characters

The dialogues follow the same people, so the story builds up:

- **You**, Italian, living between Italy and Serbia. Your lines use masculine forms
  (*bio sam, umoran sam*). You also learn the feminine forms, because everyone around you
  uses them (*bila sam, umorna sam*).
- **Una**, your girlfriend.
- **Lidija and Nenad**, her parents: you use *Vi* with them.
- **Tara**, her younger sister; **baba Duda**, her grandmother, in the village.
- **Marko and Ana**, friends; **Stefan**, a colleague; **Vesna**, the neighbour.

### New words

A word or chunk met for the first time is highlighted in gold for the whole lesson; any
underlined word shows its meaning on tap; the lesson's results list the new words, which
then enter review. (This already works in the design preview.)

---

## 3. Pronunciation and alphabet

Taught a little at a time in section 1 of A1 (one or two sounds per unit), with a reference
card in the Grammar section. Serbian is spelled exactly as it is spoken: 30 letters, one
sound each, every letter pronounced. For an Italian speaker most sounds are familiar:

| Letter | Sounds like | Example |
| --- | --- | --- |
| c | Italian *z* in *pizza* (ts) | *cena* (price) |
| č | Italian *ci* in *ciao*, hard | *čaj* (tea) |
| ć | a softer *ci*, tongue flat | *ćao*, *kuća* |
| dž | Italian *gi* in *giorno*, hard | *džem* (jam) |
| đ | a softer *gi* | *đak* (pupil), *Đorđe* |
| š | Italian *sc* in *scena* | *šta* (what) |
| ž | French *j* in *jour* | *žena* (woman) |
| j | Italian *i* in *ieri* | *ja* (I) |
| lj | Italian *gli* in *famiglia* | *ljubav* (love) |
| nj | Italian *gn* in *gnocchi* | *njen* (her) |
| h | a light Spanish *j* (*jamón*) | *hvala* |
| r | rolled; can be a vowel | *prst* (finger), *Srbija* |

- **č vs ć, dž vs đ**: the app accepts typing without diacritics but flags it; listening
  exercises train the difference.
- **Stress** is not written. Rule of thumb: in words of two or more syllables the stress
  is almost never on the last syllable. Stress and pitch are learned by ear.

---

## 4. Grammar map

Where each topic is taught. *P* = you produce it; *R* = you recognise it.

| Topic | First as chunks | Explained | Mastery |
| --- | --- | --- | --- |
| Alphabet, pronunciation | | A1-01 to A1-06 | P |
| *ti* vs *Vi* | | A1-02 | P |
| Noun gender | | A1-06 | P |
| *biti* (to be), present, negative | A1-02 | A1-06, A1-07 | P |
| Questions (*da li*, *li*, *je l'*) | A1-02 | A1-09, A1-12 | P |
| Present tense (-am, -im, -em) | A1-05 | A1-08, A1-10, A1-22 | P |
| Accusative singular | A1-13 | A1-13, A1-16, A1-19 | P |
| Possessives | A1-03 | A1-15 | P |
| Numbers | | A1-14, A1-17, A2-12, B1-42 | P |
| *hteti / želeti / voleti* + *da* + present | A1-16 | A1-27 | P |
| *sviđa mi se, treba mi* | A1-26 | A2-22 | P |
| Locative singular | A1-08 | A1-30 | P |
| Direction vs location | | A1-32 | P |
| Time, days | | A1-23, A1-24 | P |
| Reflexive verbs | A1-03 | A1-37, A2-39 | P |
| Adjective agreement (nom., acc. sg.) | A1-36 | A1-39 | P |
| Past tense (perfekat) | A1-45 | A2-01 to A2-06 | P |
| Genitive singular, prepositions | A1-31 | A2-08 to A2-11 | P |
| Numbers with nouns, genitive plural | A1-14 | A2-12, A2-14 | P |
| Future tense, *ako / bude* | A1-36 | A2-15, A2-16, A2-18 | P |
| Dative | A1-26 | A2-21, A2-22 | P |
| Ordinals, dates | A1-34 | A2-23 | P |
| Instrumental | A1-33 | A2-24, A2-25 | P |
| Vocative | | A2-26 | P |
| Modal verbs | A1-27 | A2-28, A2-29 | P |
| Imperative | A1-21 | A2-30 to A2-32, B1-05 | P |
| Accusative pronouns | A1-15 | A2-38 | P |
| *da*-clauses | A1-27 | A2-40, B1-26 | P |
| Plural nouns and adjectives | A1-13 | A2-41, A2-42 | P |
| Comparatives, superlatives | A1-26 | A2-43, A2-44 | P |
| Verbal aspect | A2-07 | B1-01 to B1-05 | P |
| Prefixed verbs of motion | A1-32 | B1-08, B1-09 | P |
| Conditional | A2-29 | B1-14 to B1-19 | P |
| Relative clauses (*koji*, *što*) | | B1-20 to B1-22 | P |
| Reported speech, indirect questions | | B1-26, B1-27 | P |
| Full plural declensions | | B1-38, B1-41 | P |
| Clitic order | A1-26 | B1-39 | P |
| Collective numbers | | B1-42 | P |
| Diminutives | B1-50 | B1-54 | P |
| Complex sentences | | B2-01 to B2-06 | P |
| Unreal conditionals, *trebalo je da* | B1-16 | B2-07, B2-08 | P |
| Passive and impersonal *se* | A1-05 | B2-11 to B2-14 | P |
| Particles, fillers, slang, swearing | A1-29 | B2-21 to B2-26 | P / R |
| Aorist, verbal adverbs, old tenses | | B2-32 to B2-34 | R |
| Future II (*kad budem došao*) | A2-18 | B2-34 | P |
| Register | A1-02 | B2-36 to B2-39 | P |
| Cyrillic | | optional module at B2 | R |

Left out on purpose: archaic and literary forms beyond recognition.

---

## 5. Changes to the suggested order (approved)

1. **Survival chunks in section 1** (*Ne razumem, Polako, Kako se kaže…*).
2. **High-value dative and conditional chunks in A1** (*sviđa mi se, treba mi, svejedno
   mi je, hladno mi je*), explained in A2/B1.
3. **Past tense as the first section of A2**, with chunks already in A1-45.
4. **Locative before the full case system** (A1-30), with direction vs location (A1-32).
5. **Vocative paired with phone calls** (A2-26).
6. **Reflexive verbs split in two**: routine verbs in A1-37, the full picture in A2-39.

Added in this draft: aspect gets a whole section (B1 section 1), swearing gets its own unit
(B2-24), and the optional Cyrillic module unlocks at B2.

---

## 6. Decisions from the first review (21 December 2026)

1. **Your forms:** masculine (*bio sam*). Feminine forms are taught for understanding.
2. **Partner's name:** Una.
3. **Swear words:** included, with strength labels (B2-24; mild ones earlier).
4. **Cyrillic:** an optional reading module, unlocked at B2, outside the main path.
5. **Order changes:** approved.
6. **Schema additions:** approved. The per-unit glossary goes in as proposed. The
   gendered `accepted` answers turn out not to be needed: with your lines always
   masculine, one answer list is enough.
7. **Size:** about four times the first draft; more, more detailed lessons per topic.

## 7. Settled after the second review

- Una's family keeps the names used here (Lidija, Nenad, Tara, baba Duda: the names Una chose in December 2026).
- Una is from Belgrade.
- Una checked the whole plan, including the **Check:** lines, and confirmed it. Each
  phrase is checked again when its unit's content is written (the `reviewed` flag).

## 8. Content schema additions (approved)

A glossary per unit: a hint for every Serbian word and chunk that appears in the unit,
linked to the vocabulary list where possible. It drives tap-for-meaning and the new-word
highlight:

```json
"glossary": {
  "kako se zoveš": { "en": "what's your name? (informal)", "vocab": "zvati-se" },
  "drago mi je": { "en": "nice to meet you" }
},
"glossaryEn": { "good night": "laku noć" }
```

A word counts as new until you have met it in a lesson; after that it is in review. The
exercise payloads (dialogue reply, tiles, matching, fill the ending, aspect choice,
branching roleplay) are specified in phase 3 together with the engine.
