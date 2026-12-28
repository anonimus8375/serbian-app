# Decisions log

Newest first. Each entry: what was decided, why, and whether it is open.

## 2026-12-22: Lessons stay short
- Extra practice lines had made some units' last lesson 25 to 97 exercises long. The
  compiler now splits any lesson over 12 exercises: it keeps the first 10, and the rest
  become *Extra practice* lessons of about 10, placed before *Your turn*. Existing lesson
  ids are unchanged (new lessons take the next numbers), so saved progress stays valid.
- The playthrough test fails if any lesson has more than 15 exercises.
- Aspect exercises: the `*` marks the correct option. Eight had it on the wrong one (one
  live in A2-07). Fixed, and the playthrough test now checks that each aspect
  exercise's explanation names the option marked correct.
- Listening picks: when a unit repeats a sentence, the compiler skips the repeat so the
  three options always differ (existing units compile unchanged).
- Family: granny Duda is Nenad's mother; Nenad grew up in her village (B1-06).

## 2026-12-21: Safety nets for content quality
- `docs/story.md` lists every fact the course states about the characters (ages, jobs,
  where they've been, what they've eaten). New units are checked against it.
- The validator rejects common Croatian and ijekavian words (*jučer, tjedan, kruh,
  lijepo, tko…*), which can slip into Serbian text.

## 2026-12-21: Story continuity in A1 section 6
- **A1-43 is the first visit to Una's aunt and uncle** (*tetka Mira* and *teča Zoran*,
  Lidija's sister and her husband) instead of to Lidija and Nenad: the story had
  already taken Alberto to dinner at Una's parents' in section 4. Same grammar (*Vi*
  and plural commands, guest phrases); A1-44 is lunch at their table, A1-45 the goodbye.
  The A1 final story *Nedeljni ručak* is the whole family at Lidija and Nenad's.
- **New friend Jelena** (Una's friend from Novi Sad) for A1-40, because Vesna is
  already the neighbour Alberto knows.
- **Fixed facts** so they stay the same everywhere: Alberto works in an office, from home
  on Fridays; Una is short with blonde hair; Lidija says *ti* to Alberto, he says *Vi*.

## 2026-12-21: Repetition inside lessons, full course now, text sources
- **Repetition.** The owner wants words to come back across lessons and units, not only
  in reviews. Each lesson now mixes in 3 exercises from lessons already done, chosen for
  words that are due, weak or least practised (marked "Practice" in the lesson). The
  validator requires every new word to appear in at least 3 exercises of its unit, and
  unit sentences deliberately reuse earlier words.
- **No test week.** The owner asked for the full A1–B2 course now, tested by us while
  building it, instead of phase 4's test week and phase 5's unit-by-unit review.
- **Units are written as plain text** (`content/source/*.txt`, see
  `docs/content-format.md`) and compiled to `content/units/*.json` and
  `content/vocab.json`. Easier to write and far easier for the reviewer to read. The
  compiler turns plain sentences into a rotation of exercise types with distractors from
  the course's own words.
- **Automatic playthrough test** answers every exercise of every unit, checks tiles can
  build the answer and that roleplays can finish.
- **Audio: one voice per phrase.** Recording 198 units in both voices would be ~600 MB.
  Each phrase is now recorded in the voice that says it (women's lines Sophie, the rest
  Nicholas, the owner's choice); the app uses the other recorded voice when needed.

## 2026-12-21: Phase 3, core engine and A1 Unit 1
- **Content schema.** Ten exercise types (conversation, dialogue reply with pick or
  build, tiles, typing, listening, matching, fill the gap, aspect choice, multiple
  choice, branching roleplay), grammar cards with text, tables, spoken examples and
  tips, and `content/characters.json` (name, gender for the voice, avatar). Exercise ids
  are unique within their lesson (`e1`, `e2`…). The validator now requires a hint for
  every Serbian word (from this unit's glossary or an earlier one), so tap-for-meaning
  always works.
- **Spaced repetition: simplified SM-2**, not FSRS: answers are right or wrong (no
  self-rating), which SM-2 handles well, and it is easy to test and explain. Every word,
  chunk and grammar card is a card. A first-try mistake in a lesson makes the item due
  the same day; extra practice before the due date never pushes the date further.
- **Progress in localStorage**, one JSON object (small: well under 1 MB even at B2).
  An unreadable save is kept aside, never thrown away. Export and import as a JSON file
  through the share sheet ("Save to Files" on iPhone).
- **XP:** lesson 10 (+5 perfect), repeated lesson 5, unit review 15 (+5), review 10 (+5),
  test-out 20. **Streak:** local calendar days with a lesson or review; yesterday's streak
  stands until today ends.
- **Unit review and test-out pass at 80%** right at the first try. Testing out completes
  every unit up to the chosen one; its items start with a 4-day interval.
- **Voices by speaker:** women's lines use Sophie, men's Nicholas; everything else uses
  the voice chosen in Device check (Nicholas for the owner).
- A1 Unit 1 uses every exercise type except aspect choice, which first makes sense in
  A2 (the engine and tests already cover it).
- Content is bundled into the app (Vite glob). Fine for now; when there are dozens of
  units, load units on demand.

## 2026-12-21: Pre-recorded natural voices
The owner wanted the voice as close to human as possible, tool left to us. Every phrase the
app speaks is now recorded ahead of time with Microsoft's neural Serbian voices
(sr-RS Sophie, female, default; Nicholas, male), via the free `edge-tts` tool, and shipped
as MP3s (`npm run audio`, `scripts/make-audio.ts`). Why: far more natural than any device
voice, real Serbian (not Croatian), same on every device, works offline, no cost.
- The text is sent to the service in Cyrillic, the voices' native script; the app never
  shows it.
- `edge-tts` uses Edge's read-aloud service without an official licence for this use; the
  owner was told this and left the choice to us. If it stops working or becomes a problem,
  the same script can switch to Azure's official free tier (same voices).
- The app looks phrases up in `public/audio/index.json` (synchronously, so playback starts
  inside the tap on iOS) and falls back to the device voice for anything not recorded.
  Clips are not precached; a lesson prefetches its clips, which the service worker caches
  (with byte-range support for Safari).
- Later: male characters will speak with Nicholas, and Una's recordings can replace any
  clip.

## 2026-12-21: Curriculum approved
The owner approved the second draft; the native reviewer (Una) checked it and confirmed.
Family names stay as written, Una is from Belgrade. Build phase 2 is complete.

## 2026-12-21: Curriculum second draft, four times bigger
The owner found 47 units too few and asked for a Duolingo-sized course with more detailed
lessons per topic ("no need to rush, I want to learn well"). The curriculum is now 198
units in 33 sections (A1 45, A2 51, B1 54, B2 48), eight lessons per unit (1,584 lessons),
plus unit reviews and section checkpoints with longer stories. Vocabulary targets rise to
about 1,650 words by A2 and 4,550 by B2 (CLAUDE.md updated). The plan is split into
`docs/curriculum.md` (overview) and one file per level in `docs/curriculum/`.
Unit ids keep the `a1-01` format (two digits are enough for 54 units).

## 2026-12-21: Answers to the first curriculum review
- The learner's own lines use masculine forms (*bio sam*); feminine forms are taught for
  understanding. So the gendered `accepted` answers proposed for the schema are dropped:
  one answer list per exercise is enough.
- The partner in the dialogues is called Una.
- Swear words are included, with strength labels (B2-24).
- Cyrillic: an optional reading module unlocks at B2, outside the main path. CLAUDE.md
  updated. When it is built, the content validator's no-Cyrillic rule needs an exception
  for that module only.
- The order changes and the per-unit glossary schema addition are approved.

## 2026-12-21: More natural voice
The owner found the voice robotic. Within the free Web Speech API the app now prefers the
best-sounding voice: iOS "Enhanced" / "Premium" downloads and Edge "Natural" voices beat
compact ones; speech runs at normal speed (slowed synthetic speech sounds more robotic);
and Device check lists every Serbian, Croatian and Bosnian voice so the owner can hear and
pick one (stored in settings). Open: pre-recorded neural audio or Una's recordings would
sound far more human; awaiting the owner's choice.

## 2026-12-21: Curriculum first draft (superseded)
`docs/curriculum.md` maps A1 to B2: 47 units, conversation-first, chunks before rules,
spoken frequency, a real-life mission per unit. Proposed changes to the suggested order,
open questions and two content-schema additions are listed there. Content production
waits for the owner's approval (build phase 2).

## 2026-12-21: New words are marked; every word has a tap hint
Asked by the owner (like Duolingo):
- A word or chunk met for the first time gets a gold highlighter and a dotted underline
  for the whole lesson, plus a "New words" tag on the exercise.
- Tapping an underlined word shows its meaning (and speaks it). English prompts have
  hints too (English → Serbian).
- Chunks such as "kako se zoveš" or "drago mi je" count as one item: longest match wins,
  never across punctuation (`src/engine/gloss.ts`).
- The results screen lists the lesson's new words with meanings; they then count as seen
  (and, in phase 3, enter spaced repetition).
- In the preview, the glossary and the seen list are sample data (`src/demo/`). The real
  version needs per-unit glossaries in the content: see "Schema additions" in
  `docs/curriculum.md` (needs approval).

## 2026-12-21: iOS-safe speech
The listen button was silent on the owner's device. Changes, following iOS Safari's rules:
speech starts synchronously inside the tap (no await first), cancel() only when something
is playing (Safari can swallow the next utterance otherwise), automatic playback only
after a tap has unlocked audio, the playing utterance is kept referenced, and the audio
session is set to "playback" where supported so the silent switch does not mute it.
Speech errors now show on screen. Tests cover the calling pattern with a fake engine.

## 2026-12-21: Visual design direction
The owner asked for a playful, smooth, Duolingo-like feel. The app uses the genre's
conventions with its own identity (no Duolingo assets, colours, font or mascot):
- Nunito (rounded, OFL licence), self-hosted, Latin + Latin Extended only (č ć š ž đ).
- Own palette: blue for actions, gold for XP, orange for the streak, green/red for
  feedback, a colour per unit. Tokens live in `src/styles/tokens.css`; dark mode supported.
- Chunky "3D" buttons, cards and path nodes that press down on tap.
- Learning path: a winding column of lesson nodes under sticky unit banners.
- Lessons: full-screen, progress bar, feedback panel that slides up (green/red) with a
  synthesized sound (Web Audio, no files), wrong answers re-queued at the end of the
  lesson, a "N in a row" combo, and a celebration screen with confetti.
- Serbian praise words in feedback (Odlično!, Bravo!, Tačno!) so it teaches as it cheers.
- Typing exercises have accent keys (č ć š ž đ dž): no long-press needed on iPhone.
- Respects "reduce motion". Sound effects can be turned off in Me → Settings.
- `src/demo/` holds sample data for this preview; it goes once real content arrives.

## 2026-12-21: Never speak Serbian with a non-Serbian voice
On a laptop with only English and Italian voices, the browser read Serbian with an
English voice. The app now uses only sr, hr or bs voices; with none, audio stays off and
the device check explains how to add one (iPhone: Croatian voice in Spoken Content
settings; Windows: Microsoft Edge or a Croatian Windows voice). The device check lists
every voice on the device.

## 2026-12-21: Ekavian confirmed
The owner confirmed standard ekavian Serbian (mleko, lepo, dete) for all content.

## 2026-12-21: Phase 1 setup

### Stack
Vite 8, React 19, TypeScript 7, vite-plugin-pwa 2, Vitest 5, zod 4. No router, no state library:
the app switches screens with React state, which also avoids GitHub Pages' lack of SPA
fallback routing.

### Node 24 LTS for development
The Node 26 LTS Windows installer failed on the development machine (MSI custom action
error 1723). Node 24 LTS installs fine and supports running TypeScript natively, so scripts
in `scripts/` run with plain `node` and need no `tsx`. CI uses Node 24 too.

### Hosting on GitHub Pages under /<repo>/
The build reads `BASE_PATH` (set by the deploy workflow to `/<repo-name>/`); locally the
base is `/`. Manifest `start_url` and `scope` follow the base.

### App updates wait for the learner
The service worker uses `registerType: 'prompt'`: a new version shows a "Reload" banner
instead of reloading on its own, so an update never interrupts a lesson.

### Offline content
The service worker precaches all built assets, including content JSON and any future MP3s.

### Content validation
- Content files are validated with zod schemas in `src/content/schema.ts`, run by
  `npm run validate` and by every build (a malformed file fails the build).
- Objects are strict: unknown fields (typos like `lemmma`) are errors.
- Any Cyrillic character in content is an error (Latin script only).
- Ids are lowercase with dashes and must be unique across all content; progress will be
  keyed by them, so they must never change once published.
- Unit files are named after their id (`a1-01.json`) and the id must match the level.
- JSON files saved with a UTF-8 BOM (some Windows editors do this) are accepted.
- The schema is a skeleton: exercise payloads get typed in phase 3. Schema changes need
  the owner's approval.

### Text-to-speech voice
Voice order: `sr-*`, then `hr-*`, then `bs-*`; within a language an on-device voice is
preferred (works offline). The "Me" screen has a device check showing the chosen voice,
install state and persistent-storage status, to confirm these on the iPhone.

### Icons
Generated by `scripts/make-icons.py` (Python standard library only): a white speech
bubble on Serbian red, full bleed so iOS can round it, content inside the maskable safe
zone.

### Dependency audit
`npm audit` reports moderate advisories in `glob`/`minimatch`, pulled in by
`workbox-build`, which runs only at build time over our own files. Production code
has none. The suggested fix downgrades vite-plugin-pwa, so the advisories are accepted
until workbox updates.

### Speed as the course grows
Lessons with recycled words, reviews and tests need the words of every earlier exercise.
Finding them took about 250 ms on a PC each time and grew with every unit, so the result is
now kept per unit (`unitPool` in `src/engine/session.ts`) and units not started are skipped.
Clips are recorded by one Python process (`scripts/record-clips.py`) instead of one per phrase.

## Open questions
None at the moment.

## Confirmed by Una
December 2026:
- Housewarming: *useljenje*, *žurka za useljenje* and *Srećno useljenje!* (B1-10) are what people say.
- *Pola kile* and *dva kila* (A2-08) are the normal everyday forms.
- *Brate!* (A2-26) is natural between male friends (later answer: for women too).

## B1 complete (December 2026)

- All 54 B1 units are written, with nine section stories (150 units in total).
- **Lessons are bundled per level** (`lessons-a1`, `lessons-a2`, `lessons-b1`), apart from the app
  itself. One bundle had grown past the 2 MB offline limit and the production build failed. A
  corrected lesson now makes the phone download one level again, not everything.
- **Punctuation stays with its word**: a line can no longer start with "?" or a comma.

## Vocabulary count and word forms (December 2026)

- **Where we are:** at the end of B1 the course has about 1,800 dictionary words and 900 phrases; the
  curriculum aimed at about 3,050 words by then. Each unit spent many of its new-word places on case
  and verb forms of words already taught (*šuma*, then *šumu*, *šume*).
- **What changes from B2 on:** `šumu ~ šuma = forest (object)` in the source links a form to its
  word. A word still needs three exercises in the unit that teaches it, counted over all its forms;
  a new form of an older word needs one. That frees places for new words. The JSON schema is the
  same (it uses the existing `vocab` link).
- The rest of the gap was closed later with extra word lessons (see the last section).

## B2 complete, and the Ćirilica module (22 December 2026)

- **All four levels are written:** 198 units, 1,944 lessons, about 17,850 exercises, 430 grammar cards,
  33 section stories.
- **Vocabulary is below the plan:** 2,584 dictionary words and about 1,190 set phrases; the plan was about
  4,550 and 1,500. Open: how to close the gap (extra vocabulary lessons, or a smaller target).
- **Swear words** (B2-24) carry a strength label and are taught to be understood first.
- **Register:** Nenad and Lidija move to *ti* with Alberto in B2-37, and Duda, Mira and Zoran with them. Vesna and
  the manager stay on *Vi*, so both forms keep being practised.
- **No proposal scene:** Alberto and Una are real people, so B2-47 talks about the future and leaves it open.
- **New speakers:** the downstairs neighbour (Goran), Deda Sveta, a TV reporter.
- **Apostrophes don't matter** in typed answers: "dont" is accepted for "don't".
- **Ćirilica is its own file and format** (`content/cyrillic.json`), so the unit format is unchanged. Its texts
  are stored in Latin script and the app turns them into Cyrillic: letters can't be mistyped, and the rule
  "no Cyrillic in content" needs no exception after all. The validator checks that every word is taught in the
  course and that no letter appears before its lesson.
- It has nine lessons instead of the eight planned: seventeen new shapes in one lesson were too many.
- Reading only: it gives XP but adds nothing to the reviews. It sits before B2-01 on the path and on top of
  the Grammar tab.
- **Handwriting** shows the Serbian shapes of *g, d, p, t*, built from look-alike characters, because phone fonts
  only have the Russian ones.
- **Stories had no recorded audio** until now: the recorder read the lessons only and skipped the 33 section
  stories. Fixed, and a test now walks the raw unit files, so nothing spoken can be left out again.

## Una's review (22 December 2026)

Una read the conversations and answered the open language questions. Applied everywhere, exercises included:

- **New family names:** Gordana → Lidija, Dragan → Nenad, Desa → Duda. Brother Nikola is now a **sister, Tara**
  (22). Mount Tara became Mount Zlatar, so the name means one thing only. Una says *baba* for her grandmother;
  Alberto keeps *baka* for his own.
- ***Vi* to the grandmother**, the aunt and the uncle until B2-37. Vesna and Alberto say *Vi* both ways.
- **Words:** *veš mašina* (not *mašina za veš*), *prodavnica* (not *market*), *baksuz* (not *peh*), *na lotou*,
  *dva uha*, *dva soma*, *nemam love* (not *kintu*), *drugarica* for an everyday friend.
- **Fast speech** is spelled without apostrophes: *oćeš, ajmo, štaš, neš, moš*.
- **Texting shortcuts** (*nzm, msm, vrv*…) are gone: B2-26 teaches short messages in whole words.
- **Idioms:** out went *prodaje maglu*, *mlati praznu slamu*, *ispeci pa reci*, *prvo skoči pa reci hop*, *svaka
  ptica svome jatu leti* and the wedding shout *Gorko!*. In came *samo priča*, *lupa gluposti*, *bolje sprečiti
  nego lečiti*, *bolje ikad nego nikad*, *ko pita ne skita* and the bouquet, *bidermajer*. The proverb is *strpljen, spašen*.
- **Mild swear words** are marked as fine among friends, not in front of parents or grandparents; *keva, ćale* as a
  bit rude; *matori* only among friends of the same age; *bre* never to older people.
- She accepted the list of 2,073 extra words with six changes (*trafika, minđuša, soliter* preferred; *đus,
  marmelada* dropped).
- To confirm with her: the replacements above that she hasn't seen, and *Vi* to Duda in the early units.

## Rounds: every word lesson is taken more than once (22 December 2026)

Asked for by Alberto, after Duolingo's lessons within lessons: a word seen once is a word forgotten.

- A word lesson now has **two rounds** before the path moves on, and a third, optional one that turns it gold.
  Round 1 teaches, as before. Round 2 asks each of the lesson's words from memory (pick, type, say what it means,
  pairs) and brings its sentences back in a harder form: typing instead of picking, listening instead of reading.
  Gold is all typing. Conversations and "your turn" lessons keep one round, plus gold.
- **Built by the app** from the existing lessons (`src/engine/rounds.ts`): the content format is unchanged and new
  lessons get rounds for free. Every word a unit teaches belongs to one of its word lessons, so none is left out.
- Rounds are counted from the times a lesson was done, so saved progress stays valid and finished units stay finished.
- New answers are single words or gaps, never whole new sentences: Serbian word order is too free to mark those fairly.
- **Whole sentences in every round**, not only words (asked for by Alberto): at least three to translate, with one or
  two into Serbian where the lesson has them. Round 2 no longer turns those into gaps. A lesson that only listened gets some
  of its sentences as translations too: Serbian to read and hear, English tiles, always the course's own translation.
  Only the handful of lessons on greetings, yes and no, and the tens have fewer. A test keeps it so.
- **Only real practice counts.** Ruling out a word as a wrong option no longer counts as having practised it.
- The unit review goes for the words least known instead of a random pick, and a lesson ends with an offer to refresh
  older words when twelve or more are due.
- Measured on a learner doing four sessions a day, 85% right, never opening Review: each word comes back on 10
  different days (median), and never on fewer than 3. A test keeps it so.
- Round 2 also asks the two words from earlier lessons that are longest overdue, so nothing slips away even if
  Review is never opened (`OVERDUE_WORDS` in `src/engine/session.ts`).

## The vocabulary gap is closed: extra word lessons (22 December 2026)

- **About 2,070 words added to the existing units**, from the list Una checked. Each went to the unit whose topic
  it belongs to, in short lessons of 3 to 6 words placed before *Your turn*. The course now teaches about 4,650
  dictionary words (A1 750, A2 1,730, B1 3,090, B2 4,650, counted together) and 1,500 phrases.
- Each word has its own example sentence, a line somebody would say, made only of words already known. It is met
  in a matching exercise and in two sentence exercises, then again in the second round and in the reviews.
- `## extra` in the sources writes such a lesson in one line per word. The JSON schema is unchanged, and new lessons
  take new numbers, so existing lesson ids and saved progress stay valid.
- **To check with Una:** she approved the words, not yet the example sentences.
- **Names keep their capitals** wherever a word stands by itself (recall questions, pairs, tiles, word lists):
  `content/names.json` lists them, because glossary keys are lowercase.

## Visual overhaul (22 December 2026)

- **One set of rules** in `src/styles/tokens.css`: 4 corner sizes, 3 button depths, 6 spacing steps, 7 text sizes,
  4 icon sizes and shared animation timings. The other style sheets only use these. Everything you can press shares
  one press effect, defined once in `base.css`.
- **Colour with a contrast floor:** all text reaches 4.5:1 in light and dark mode (white on the old green was 2.6:1).
  Accents come in three forms: the fill, a soft tint, and an ink for text. Gold always carries dark text.
  `scripts/design.test.ts` checks this, so a later colour change cannot make text hard to read.
- White cards on a cool grey page; the current lesson has a thick ring with one arc per round, gold when done.
- **Motion says something:** a right answer hops and its tick draws itself, a wrong one shakes, word tiles travel
  to their place, the progress bar gleams when it grows. All of it is off when the iPhone's Reduce Motion is on.
- **The path draws only the units near the screen.** Drawing all 2,600 circles at once made opening Learn slow and
  scrolling hitch. Each unit has its height set in advance (`PATH` in `LearnScreen.tsx`), so nothing moves.
- **Tappable words are inline text**, not buttons, so a long phrase wraps like normal text on a small phone.
- Lessons, answer checking, reviews, saved progress and audio are unchanged.

## Harder, fairer exercises and gentler new words (22 December 2026)

Asked for by Alberto. Scoring, unlocking, saved progress and the JSON schema are unchanged.

- **Near misses are made by the app** (`src/engine/nearmiss.ts`, `challenge.ts`), from words already taught: other
  forms of the same word, look-alikes, related words. They reach tiles, listening, gaps, replies and pairs.
- **A near miss must be wrong.** No extra tile may complete another sentence the course accepts, and no wrong option may
  be accepted. Never used: a formal, casual or slang twin, a form right for the other gender when the sentence
  does not say, or a word that differs only by an accent. `scripts/challenge.test.ts` checks the whole course.
- **Extra tiles:** 3 in A1, 4 in A2, 5 from B1; one more in gold rounds, one fewer when a sentence has new words, never
  under 2. The first tile no longer gives itself away with a capital. Listening has 3 options in A1, 4 later.
- **New words come at most 4 at a time** (`src/engine/pacing.ts`), on a "Meet the new words" card that is not scored,
  right before the exercises that use them. Long opening dialogues are split into parts within the lesson. A
  sentence to understand has at most one new word that was not shown first.
- **New words are marked only when they really are new**, and after answering where marking them would give the answer away.
- **Wrong replies are whole sentences.** 917 one-word ones ("Pasoš.") became real replies to a different question,
  all lines from the course that Una approved and that are recorded. Each was read to be sure it does not fit.
- **Story questions:** the right answer is no longer the longest one (246 rewritten).
- Left as they are: the first A1 units, where the only words known are greetings, and a few long B2 openings (up to 24
  steps), because splitting them over two lessons would change the path.

## Final check before calling it done (24 December 2026)

Scoring, unlocking, the content and its schema, and the format of saved progress are unchanged.

- **Reviews leave out what can no longer come up:** words since taken out of the course and patterns no finished lesson has
  an exercise for (`reviewable` in `session.ts`). Enough of them would have left a review empty while the badge
  still showed items due.
- **If a screen breaks,** the app says so and offers Reload and Save a backup, instead of a blank page.
- **Saved progress:** damaged text is kept aside and the app still starts; two open tabs no longer overwrite each other;
  a failed save is shown; clearing the reports asks first.
- **The day changes without reloading** (`useToday`): streak and reviews are right when the app is reopened next morning.
- **A double tap never skips a screen:** Check, Continue and the results ignore a second tap within 0.3 seconds.
- **All panels are one component** (`Sheet`): Escape closes them, and screen readers treat them as dialogs.
- **Updates** are also looked for when the app comes back to the front, and the banner waits until a lesson is over.
- **Lesson data is prepared in short bursts after opening** (`prepareNext`). Late in the course the first lesson used to
  hold up a slow phone for over two seconds.
- **The content is checked at build time only,** not again on every start.

## Fair answer checking (26 December 2026)

Asked for by Alberto, after an audit of how well the app teaches. Goal: every area at its best **except speaking**, which he
practises with a native speaker, so the app does not evaluate pronunciation.

- **An answer is right if a Serb could say it.** `src/engine/serbian.ts` knows which words can be dropped, moved or swapped;
  `content/answers.txt` holds the language data (synonyms, forms, over 1,000 alternative sentences). Lessons are unchanged.
- **Four verdicts:** right (with "Another way" when it differs from the course), wrong, wrong only because the little words
  (*sam, se, je*) are out of place, and **unsure**. Unsure answers don't count either way and go to Reports by themselves.
- **"My answer is right too"** under a wrong typed answer files a report with one tap. The grade stays.
- **Strict where it teaches:** wrong case, person, gender or clitic order is never accepted; `scripts/answers.test.ts` checks the
  whole course. Dictation stays word for word. Typed Cyrillic is read as Latin, except in the Ćirilica module.
- The alternatives in `answers.txt` were signed off with everything else (see below).

## Honest reviews (26 December 2026)

Second half of the same request. Lesson content, unit order and the content schema are unchanged.

- **Saved progress keeps everything.** Cards get one optional number, `made` (how often the word was produced). Old progress and old
  backups are brought up to date when read; the original is kept once as `srpski.progress.before-2`. The version stays 1, so an
  older copy of the app can still read it.
- **How it was answered decides the wait** (`src/progress/srs.ts`): picking or matching never earns more than 7 days,
  building with tiles 21, writing or typing from memory is unlimited. A word looked up comes back the next day.
- **One mistake marks one word** (`src/engine/evidence.ts`), two at most, instead of the whole sentence. A one-letter slip is not a
  forgotten word. Writing one form of a word keeps its other forms waiting, but earns them nothing.
- **Weak words can recover:** written from memory on two different days, they leave the list.
- **A daily budget of 24 questions.** A few weak words first, then every second one the longest overdue and the rest those still likely
  to be remembered. Each question brings back as many due words as it can. More is always allowed. With 60 or more
  waiting, the app suggests a review before the next lesson, once a day, and never insists.
- **Jumping ahead:** 12 units at most, at least 3 questions on each, no hints. A failed test changes no words or units; the words of a passed one
  come back spread over a month.
- **Checkpoints:** the 67 throwaway wrong replies ("Lift.") are now real lines from the same unit, 17 of them newly recorded
  in the learner's voice.
- **What a simulation says** (two rounds per lesson, two reviews a day, to the end of A2): about 1,800 items are still waiting, but
  84% of everything met is likely remembered on any day; with one review a day it is 75%. The pile does not go away at this
  pace, because the course teaches about 4,200 words, forms and phrases by then. It is ordered, not hidden.

## Everything is signed off (26 December 2026)

- **Alberto reports that Una has approved everything:** the course, the alternative answers in `answers.txt`, the 14 that were
  switched off, and the plans for what is written next. The reviewer is no longer available, so there are no more review rounds.
- **All content is `reviewed: yes`.** What is added after this date falls under the same approval, given in advance, and is held
  to the checks below.
- **The app no longer has a review queue.** "Report a problem" stays, as Alberto's own list of notes (Me → Your reports).
- **Unclear Serbian is settled by rule, always the careful way:** an answer the rules can't judge counts neither for nor against; a word form
  that could be two things is never explained as one of them; a variant is accepted only if it is listed or follows from a rule in
  `src/engine/serbian.ts`; new sentences use only words and patterns the course already has.

## Grammar comes back, words are counted honestly (26 December 2026)

- **Every exercise is tagged** with the grammar cards its Serbian uses (`content/tags.json`, 19,860 exercises). The tags are worked out
  when the content is compiled, from a table of word forms (`content/forms.txt`) and one line of rules per card
  (`content/grammar-rules.txt`). Unit order, lesson ids and the lessons themselves are unchanged.
- **Every card comes back in at least three later units**, about 2, 6, 16 and 40 units after its own (`content/spiral.json`; it was 4 cards
  of 429). It is one word to write from memory in round two of a lesson, and two of them stand in each unit review. The sentence comes
  from the later units where one has the pattern, otherwise from the card's own unit. When a card is due in Review, these sentences are used too.
- **Exceptions, because the course ends:** cards of the last two units come back in the units that are left (0, 1 or 2 times). *A2 in one
  page* is a summary with no pattern of its own and never comes back by itself.
- **Careful rules for the gaps:** a word is left out only when the rules read it one way; the dictionary form is shown when the word can belong
  to one entry only. A form that could be two cases ("vidim kuće") is never used.
- **A typed gap now takes every form the English allows** ("Kako ste?" for "Kako si?", *umorna* for *umoran*), as whole sentences already
  did. Not when the rest of the sentence decides: "Idi pravo, molim Vas" and "Jesi li čuo, Una?" are wrong. Three slips in the
  sentence rules came to light and are fixed ("mora da vratite", "šta vam mislite", "za te").
- **Seen, Learning, Mastered** replace the single count of "words and phrases". Seen: met. Learning: used or remembered at least once.
  Mastered: written from memory on two different days since it was last forgotten, once after 21 days or more without it. All forms of a word are one
  word. Old progress keeps its schedule; written days are counted from now on, so Mastered starts at 0 for everybody.
- **A failed jump-ahead test gives no XP** (it gave 20, even for 0%). Other tests are unchanged.

## Mistakes are explained (26 December 2026)

- **A wrong answer now shows which words were wrong**, up to two reasons ("*Where something is or happens: u with the locative*")
  and a button to the grammar card. The same in lessons, reviews, unit reviews, checkpoints and tests: `src/engine/explain.ts`.
  Grading, scoring and progress are unchanged, and opening the card after an answer does not count as help.
- **The comparison is with the closest right answer**, so a woman's sentence stays a woman's. Words in another place and a
  dropped *ja* are not marked.
- **Say nothing rather than something false.** A reason needs a form that can be read one way in that sentence: the preposition before
  it, the noun it belongs to, the English. Otherwise the word is only marked. With more than four wrong words no reason is given.
- **Only cards already met are linked:** up to this unit in a lesson, up to the furthest unit begun in a review.
- **How it was checked:** every sentence of the course with one word put in another of its forms (about 19,000 wrong answers per run,
  several runs), reading samples of each kind of reason. The false ones found that way are tests in `scripts/explain.test.ts`.
  About half of such mistakes get a reason, and 57% of those where the dictionary form was used.
- **84 exercises had the name of a card as their hint** ("more-less"). They now link to the card, and the compiler refuses
  such a hint. Bold text in grammar cards is shown as bold, no longer with asterisks.

## More writing from memory, older words in new sentences (26 December 2026)

- **From the second round on, the learner writes.** Exercises that ask for Serbian from its meaning, dictation not counted: 5% in first rounds
  (as before), 59% in second rounds, 33% in unit reviews, 76% in daily reviews. Over all of them together about 34%, against about 15%
  before. First rounds stay easy on purpose: new words are recognised and built before they are written.
- **2,390 new sentences** in `content/practice/` (format in `docs/content-format.md`), from A1-04 on: 1,808 to translate, 196 situations
  ("Tell her you'll be late"), 195 questions to answer and 191 sentences to change. They reuse words of earlier units: of 4,468
  words, 1,971 now never come back in a later unit, down from 3,057. Most of these are late B2 words, which have few units left.
- **They are not lessons of their own.** Unit files, lesson ids and the unit schema are unchanged, so saved progress stays valid. A second round has
  up to two and a daily review can bring any of them. First rounds and jump tests never do.
- **Open answers are not punished.** Situations and questions have many good answers. A different one made of real Serbian words is
  *Maybe right*: it counts neither way and the model is shown. The model's own words in a wrong form are a mistake.
- **In "Change the sentence" the change has to be made.** Elsewhere *umoran/umorna* and *dođi/dođite* are both accepted; here the word that had to
  change may not stay. Typing the question back is not an answer either.
- **Forms of two words.** *Seo* is "sat down", not a form of *selo*: a taught word counts only as a form of itself. For the few forms
  where both are possible, a small table says which is meant, and where the sentences use both the word gets no credit and no hint.
- **Sentences only a woman would say** ("Izgubila sam…") are read by the woman's voice, all others by the man's.
- **How they were checked:** every sentence and every accepted answer was reread in full
  after writing (about 60 were rewritten), and the compiler refuses words not taught yet, repeats and long sentences.
- **Audio:** 2,539 new clips, 44 MB; 569 MB in all, of the 1,000 MB GitHub Pages allows.

## Stories to hear and read, similar sounds, longer dictation (26 December 2026)

- **84 original texts** (18 at A1, 20 at A2, 22 at B1, 24 at B2; format in `docs/content-format.md`), about 14,300 words: letters, radio, notices,
  adverts, diaries, messages, tales. The longest text before had 139 words. A new exercise type, `passage`, in a file of its own:
  unit files and their schema are unchanged.
- **Listen first.** The text shows only after it has been heard to the end, or by choice ("I can't listen now"). Then questions by ear, the
  text with word hints, questions between the lines, and a sentence or two to write from dictation.
- **481 questions**, two thirds on inference, tone or intent. In Serbian from B1-36 on.
- **Two speeds, pause, one line back.** People keep their own voice; where a narrator reads, the learner chooses the voice.
- **Extra, never in the way.** A text opens after its unit, and nothing on the path waits for it. It gives XP like a lesson, is saved as
  `<unit>-text`, and leaves the plan of the reviews alone.
- **Lengths:** A1 80 to 120 words, so that A1 words are enough; A2 from 150, B1 from 180, B2 from 200, none over 400.
- **Similar sounds** (Review): š/s, ž/z, č/c, č/ć, đ/dž, lj/l and nj/n. The recordings were measured: š/s, ž/z and č/c are far apart in both voices;
  č/ć and đ/dž only in Sophie's, so only she says those. *Kuče/kuće* came out nearly the same and was replaced; đ/dž has two pairs only, and
  *đon/Džon* are close. lj/l and nj/n cannot be measured this way. The voices are synthetic.
- **Listening** has longer sentences to write, as far as the finished lessons have them. Dictation is strict (one wrong word is a
  mistake), accents are forgiven.
- **How they were checked:** the compiler refuses words not taught, wrong lengths and questions without enough inference; every text
  was reread in full after writing.

## Final check of the grading (26 December 2026)

Every sentence to write (5,540) was graded again with right and wrong versions of itself. What changed:

- **Two verbs together** can be joined in more than one way, and the course teaches them all, so all are right wherever they fit:
  *Moram da idem / Moram ići*, *Neću doći / Neću da dođem*, *Kupiću / Ja ću da kupim*, *Želim / Hoću* for "want", *Mana je što / Mana je to što*
  (`src/engine/rephrase.ts`). Not for guesses (*Mora da spava* is not *Mora spavati*), nor where the person or the place of a little word is in doubt.
- **ti and Vi may be swapped but not mixed:** *Možeš li da mi pomognete?* and *Dajte mi hleb, molim te* are mistakes.
- **Wrong is wrong, not "Maybe right":** another form of the same word (*ovaj kuću*, *dva sestre*), a sentence that opens with a little word (*Si kako?*,
  *Je gde Una?*), *ne* away from its verb, an adjective after its noun (*noć laku*, *ima kosu dugu*). The last three are reported as word order.
- **An adjective after its noun stays "Maybe right"** for *ceo, prošli, sledeći, dragi, mili*, for possessives (*mama moja*) and in most sentences with *je*,
  where it may be said about the noun (*Da li je večera gotova?*).
- ***Nov telefon* or *novi telefon*:** both are said. The one the course doesn't have is "Maybe right", but after *je* only *nov* is right.
- **Still strict on purpose** (changed the same day, see below): two phrases moved at once (*U bioskop idem večeras*) are "Maybe right"; *Imam nov auto* for *Imam nova kola* is wrong.
- **Result:** the course's sentences are right in all 5,540 cases, also without accents and in Cyrillic. Of about 25,000 answers with one grammar mistake
  the ones accepted are good Serbian as well (*idete* for *ideš*, *imate hleb?* without *li*).
- **Old progress:** a 60-day save made with the version before the overhaul was opened with this one. Every card, date, lesson and report was
  the same, and the copy of the original was identical byte for byte.
- **A failed unit review or checkpoint gives no XP** (they gave 15 and 20, even for 0%), like a failed jump-ahead test. XP already earned
  stays, the day still counts for the streak, and the answers still count for the reviews. Daily reviews and lessons are unchanged.

## Last polish: time, one voice, reasons, words left behind (26 December 2026)

- **A short second round for a first round without mistakes.** 95% or more, with no hint and no word looked up before answering: round two then has
  about 9 exercises, all written, instead of 15. It still counts as the second round. The mark `aced` is an optional field of the lesson's
  record, so old saves are read as they are; lessons done before this change keep the full round.
- **Second rounds are written.** Picking and matching went from about a quarter of the exercises to about 2%; what is typed from 64% to 87%. Words
  are typed instead of picked; a dialogue becomes a reply with one word to write. Names and little words are never the gap.
- **One voice: Sophie says everything.** In Nicholas's voice č/ć and đ/dž come out nearly the same, in hers they are clearly apart. No exercise
  chooses a voice any more, and an old setting for Nicholas is read as Sophie. The price: men's lines are in a woman's voice too. Stories
  show who is speaking and have a switch for Nicholas (narrator and men), off by default. His other clips are deleted, together with 546
  clips nothing used; they are still in the git history.
- **Grading, three cases left strict before:** *U bioskop idem večeras* is right (time and place may change places around the verb); *Imam nov auto*
  is right for *Imam nova kola*, with everything that agrees with it, unless the sentence has a second verb or a pronoun for the car; an
  adjective after its noun is wrong word order also with *je* when another noun is what the sentence is about (*taj pas je đavo pravi*).
- **More mistakes explained:** two in three wrong forms get a reason, before about half. New are reasons that say what the learner's own form is for (the future,
  another person, "with", "to", who it is about) where nothing in the sentence asks for it. Silence stays the rule where the
  other form could be meant: *Kupujem hleba* ("some bread") has no reason. Found on the way: *vestama, stvarama, grudama*
  (right: *vestima, stvarima, grudima*) and 15 nouns with a fleeting *a* (*članka, orkestra, komunizma*) were wrong in the forms table.
- **Words no later unit used again** (1,622 with the count used here) come back a few units later in a sentence they already have
  (`content/returns.json`, `scripts/returns-source.ts`): one in each second round, in the place of a random older sentence, and three in the unit
  review. 87 new sentences, most in the last units, put two or three of them together. Left over are about 60, nearly
  half of them words of the very last unit, which has nothing after it but the daily reviews.
- **Rounds are no longer than before:** 15.4 exercises on average (15.9).
- **How the new sentences were checked:** by the compiler and by rereading. The Serbian is kept plain.

## Stories that can be followed, checked and slowed down (27 December 2026)

- **All 84 texts and 481 questions were read again.** Every question now has four options (most had three), about as long as each other, and
  names the sentences that prove its answer; the compiler checks that the text says them. Prompts that two options could answer were rewritten.
- **A clue before answering, a proof after.** *Clue* plays the sentences that matter in a question by ear and shows them in one to read. After the
  answer the same sentences are shown with sound and words to tap. A clue changes nothing in points or in what counts as passed.
- **Sentence by sentence.** The sentence being said is highlighted, and one tap goes one sentence back. The times come from the voice service's own
  word marks and were compared with the sound of 4,173 sentences (99% start within 0.18 s). No clip was recorded again: the times are one 64 KB file.
- **Speed 0.85x, 1.0x, 1.15x** in Stories, in listening exercises and under Me; the same setting everywhere, kept in backups. The voice keeps its
  pitch. The slow button stays what it was (0.75x). Listening questions are not graded differently at another speed.

## Words come back in other sentences (27 December 2026)

- **1,310 words that came back only in the sentence they were learned in now have a new one** (735 sentences, `back:` in `content/practice`), mostly in
  another tense, person, number or in the negative. About 180 such words are left, most of them in the last units, and return as before.
- **100 more "change it" exercises** (291 now) on the most frequent verbs, A2 to B2: yesterday, tomorrow, not, to someone you call Vi, "if I had", "he says that".
- **A daily review avoids the sentence a word had last time.** Each card remembers a four-letter mark of it (`said`, optional: old saves are read
  as they are). In 60 simulated days the same sentence came twice running in 13.5% of the reviews of a word, before in 53.9%.
- **A word with one sentence only is then met in another of its forms** (*idem* in *Nismo išli*). That counts as writing a sister form always did: the word
  waits as long as before, but earns nothing. Points, pass marks and intervals are unchanged. Weak words are always asked themselves.
- **Rounds have the same length:** new sentences take the places of the old ones.
- **The native review is complete and closed** by the owner. New sentences are checked by the compiler, by grading each accepted answer and by a full reread.
- **Repository:** 966 MB on GitHub, of which about 300 MB are recordings no longer used. Rewriting the history would save that third once and break
  every existing copy and link, so it stays. `git clone --depth 1` gives the same saving without a risk (README). The site itself is about 670 MB of the
  1,000 MB GitHub Pages allows: room for some 20,000 more sentences.

## First lessons: real exchanges, fewer new words, yellow only once (27 December 2026)

Asked for by the owner after taking Lesson 1.

- **No echoes.** Unit 1 was mostly *Zdravo / Zdravo*. It is now one day in Belgrade in which every greeting leads somewhere: *Dobro jutro! Kako si? /
  Dobro, hvala. A ti?* For that, *kako si*, *a ti* and *kafa* come one unit earlier, as whole phrases; A1-02 still explains them. A reply or line that only
  repeats the one before is refused by the validator (`scripts/echoes.ts`). Kept on purpose: corrections (*Ovo je moj telefon? / Nije, to je moj telefon*) and
  the plain answer where there is another one to choose (*Drago mi je!*).
- **At most 10 new words and phrases in a lesson** (`MAX_NEW`), enforced by the validator. 71 opening conversations had more, up to 24. In 34 of them the
  extra words stood only in the matching exercise and are now left to the later lessons that teach them. 37 are told in two sittings, one of them in three
  (`## more`, lessons `…-l1b` and `…-l1c`): 38 more short lessons, 2,415 in all. Nothing taught was dropped.
- **Saved progress:** whoever finished one of those conversations has both halves marked as done (upgrade 3). Points, streak and cards do not change.
- **Yellow marks a word once, ever:** where it is first shown, usually its *Meet the new words* card, and nowhere after that. Other forms (*kafu* after *kafa*, *tvoji*
  after *tvoj*) and the words of a phrase already seen (*jutro* after *dobro jutro*) stay plain; such a word is marked once more only if it gets a card to itself. The mark is remembered at once, so a lesson left halfway does not
  light up again (`src/engine/firstseen.ts`, `seen` in the saved progress). The safe rule for doubtful pairs: same beginning, short endings, same English and not a
  noun beside a verb count as one word; *Italijan* and *Italijanka* stay two.
- **Wrong answers use words already met** when there are enough: listening options and extra tiles no longer bring words from later lessons.
  What is left are wrong replies written on purpose, mostly a wrong form.

## Every exercise asks for Serbian, one dialogue a lesson (27 December 2026)

Asked for by the owner, who met *What do you order in the café? Pizza / Coffee / Nothing, you leave*: a question in English with English answers.

- **English-only questions.** All 800 multiple-choice questions were read. 623 had English options and a question in English. 573 are now asked and answered in
  Serbian (*Šta hoće Una? Burek sa sirom / Burek sa mesom / Pljeskavicu*), and the line that proves the answer is shown afterwards. 30 start from a Serbian
  sentence to read and hear (*Pola osam*: what time is it?), 16 have Serbian options, and 4, the café one among them, gave way to other exercises. One more
  had Serbian options that were only names; it is asked in Serbian now.
- **A Serbian question uses words already taught.** Where a form was missing the question was reworded, or the form got a hint (`## forms`), without
  joining the extra tiles. The question itself cannot be tapped for its meaning when it is one single phrase of the glossary: that would be the answer.
- **One dialogue a lesson.** 371 lessons had more than one, 551 too many; the stories had 72 more. All 627, with 4 that added nothing, are now
  sentences: replies to put together, type, write down by ear or complete with the right form. Every lesson keeps its number and at least 6 exercises.
- **The app too.** An opening conversation was cut in up to three pieces when it had many new words. Now the words come first, a card at a time, with a
  sentence to put together between two cards, and the conversation is told once, whole. Nothing that returns from other lessons is a dialogue, and neither
  are the questions of jump-ahead tests and checkpoints. A daily review has one at most, a unit review only its closing roleplay.
- **Exception, on purpose:** the last checkpoint of the course (B2-48) tells its story and ends with a roleplay, its final test.
- **The validator refuses both** (`scripts/serbian-first.ts`): a question without a taught Serbian word in it or in its options (names do not count), and a
  lesson with two dialogues, as written or as given in the app.
- **Left as they are:** questions about the longer texts. They are in English until B1-36, but stand under a Serbian text to read and hear, and each
  answer is tied to its sentence.
- **Saved progress** is by lesson and by word, and neither changed: nothing to convert.

## The card of a circle stays on its own unit (28 December 2026)

Reported by the owner from the iPhone: the card of the last circle of a unit opened behind the banner of the next one, which hid its *Start* button.

- **Cause.** The card always opened downwards, 34 px under its circle, but only 56 px of path follow the last one. The banners must stay above the path
  (they stick to the top while it scrolls), so the next unit's banner was drawn over the card. It touched the last two or three circles of every unit.
- **Rule.** A card opens downwards if it fits before the end of its unit's path, and upwards if not (`cardSide` in `src/ui/pathLayout.ts`). The layers did not
  change: a higher card would have covered the banner that sticks to the top.
- **Banner height.** A card scrolls clear of its own unit's banner by that banner's real height, which reaches 172 px on a 320 px screen, instead of a fixed one.
- **Closing.** *Jump here?* and the unit guide close the open card, like a tap anywhere else.
- **Test.** `scripts/path-layout.test.ts` tries every circle of every unit in every state with cards up to 300 px tall, and checks that the card and the layers in
  the stylesheets are the ones it counts with; `scripts/design.test.ts` does so for the sizes of the path.
