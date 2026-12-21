# Serbian Learning App: Project Brief

## Goal
A Duolingo-style web app that takes me from beginner (a few words) to B2 conversational Serbian.
Focus: speaking and understanding real conversation. Every word and structure taught must be useful in everyday talk. No filler vocabulary.

## Learner profile
- Native Italian speaker, fluent in English and Spanish (C1). Explanations in English.
- Level: absolute beginner. Structure everything from zero.
- Practice: about 15 minutes a day on average, but no limits. Unlimited lessons and reviews.
- Wants real grammar explanations (cases, aspect, verb classes), not only pattern recognition.
- Topics: anything. Goal is to hold any everyday conversation by B2.
- Native speaker available for review (girlfriend). Content must be easy for her to check.

## Language decisions
- Latin alphabet only (latinica). Never show Cyrillic, except in the optional Cyrillic reading module, which unlocks at B2 (decided December 2026).
- Standard Serbian, ekavian (mleko, lepo, dete). Confirm with native reviewer before mass content production.
- Teach the spoken register: common contractions, natural word order, everyday phrasing. Flag formal vs informal (ti/Vi).
- Answer checking: accept answers typed without diacritics (c for č/ć, s for š, z for ž, dj for đ) but show the correct spelling and gently flag it.

## Platform and constraints
- Web app (PWA) used on iPhone via Safari, installed to the Home Screen. Mobile-first design.
- Zero cost: no paid services, no paid APIs, no backend. Host on GitHub Pages (or Vercel free tier).
- Progress stored locally (IndexedDB or localStorage). Home Screen install keeps storage persistent on iOS.
- Include export/import of progress as a JSON file, as a backup.
- No notifications or reminders of any kind.
- Audio: Web Speech API text-to-speech. iOS has no Serbian voice, so prefer sr-RS if available, otherwise fall back to the Croatian voice (hr-HR), which pronounces Latin-script Serbian correctly in almost all cases. Design the audio layer so recorded MP3s by the native speaker can replace TTS for any phrase later.

## Suggested stack
- Vite + React + TypeScript, PWA plugin for offline use.
- Content as JSON files, one per unit, validated against a schema (zod or JSON Schema) with a script that fails on malformed content.
- Unit tests for answer checking, spaced repetition scheduling and streak logic.
- Keep dependencies minimal. Simplicity over cleverness.

## Architecture: engine separate from content
- `docs/curriculum.md`: full A1 to B2 map (units, grammar, vocabulary, conversation goals). Source of truth for content.
- `docs/decisions.md`: log of design and language decisions.
- `content/units/a1-01.json` etc.: lesson data only. Adding or fixing a lesson never requires touching code.
- `content/vocab.json`: master vocabulary list with frequency rank, part of speech, gender, key forms and the unit where it is introduced.
- `src/`: app engine.

Each content item has a `reviewed` field (false by default) and the native reviewer's corrections are logged in git history.

## Features
### Learning path
- Levels A1, A2, B1, B2, each split into units; each unit into short lessons (3 to 5 minutes).
- Every unit opens with a short dialogue that shows the target language in a real conversation, then teaches its parts, then ends with the learner taking part in that conversation.
- Grammar notes: short, clear explanation cards with tables (case endings, conjugations) and examples. Reachable anytime from a Grammar section.
- Units unlock in order, with an option to test out.

### Exercise types
- Dialogue reply: pick or build the right response in a conversation (core exercise, used heavily)
- Word tiles: build a sentence from tiles (Serbian to English and English to Serbian)
- Typing translation
- Listening: hear a phrase, type it or pick it
- Matching pairs
- Fill the ending: choose or type the correct case ending or verb form, with a hint pointing to the grammar note
- Aspect choice: pick perfective or imperfective in context
- Branching roleplay: a short scripted conversation with several valid paths

### Review and memory
- Spaced repetition (FSRS or SM-2) on words, phrases and grammar patterns.
- Unlimited review sessions; a "practice weak items" mode.
- Mistakes feed back into review.

### Motivation (light)
- Streak counter and XP. No hearts, no energy, no limits, no reminders.
- Simple stats: words learned, units completed, review accuracy.

### Quality tools
- "Report a problem" button on every exercise that stores the item and my note locally, with an export list so the native reviewer can go through it.
- Dev script that lists all unreviewed content.

## Curriculum guidance
Vocabulary chosen by spoken frequency and conversational usefulness (target: about 1,650 words by A2, about 4,500 by B2; course size about 200 units, see `docs/curriculum.md`).
Suggested grammar order (refine in `docs/curriculum.md`):
- **A1:** pronunciation and alphabet, greetings, biti (present), gender of nouns, nominative, present tense verb groups (-am, -im, -em), questions and negation, numbers, accusative, locative (where), possessives, likes and wants (voleti, hteti, želeti), time and days
- **A2:** genitive (quantities, from, there isn't), past tense (perfekat), future tense, dative, instrumental, vocative, reflexive verbs, modal verbs, imperative, plural of all cases (intro), adjective agreement, comparatives
- **B1:** verbal aspect in depth, verbs of motion with prefixes, conditional, relative clauses (koji), da + present constructions, full plural declensions, pronoun clitics and word order, expressing opinions and stories
- **B2:** complex sentences, conditional in the past, passive and impersonal constructions, recognition of aorist, idioms and colloquial speech, register shifts, longer listening and conversation tasks

Each unit pairs grammar with a conversation situation (ordering food, meeting family, plans for the weekend, telling what happened, giving opinions, arguing politely, and so on).

## Reference material
`reference/` holds the course book Colloquial Serbian (Hawkesworth with Ćalić, Routledge 2006): 20 units plus a grammar summary, ekavian, searchable OCR text (OCR errors possible). Some reading passages are in Cyrillic: transliterate when consulting. The book covers roughly A1 to A2/B1, so B1 and B2 content must come from your own knowledge, checked by the native reviewer. Some situations are dated (post office, cassettes): keep the grammar, modernise the contexts. Use it to check grammar and sequencing only. Do not copy its text, dialogues or exercises into the app. All app content must be original. Keep `reference/` out of git (add to .gitignore).

## Build phases
1. **Setup:** repo, stack, PWA shell, deploy to GitHub Pages.
2. **Curriculum:** write `docs/curriculum.md` for all four levels. Stop for my review before building content.
3. **Core engine + A1 Unit 1:** all exercise types, grammar cards, spaced repetition, streak, local storage, export/import.
4. **Test week:** I use it daily on my iPhone and report what to change.
5. **Content production:** unit by unit, each one reviewed by the native speaker before moving on.
6. **Later (optional):** recorded audio, speaking exercises via speech recognition if reliable on iOS Safari.

## Working rules for Claude Code
- Work in small, testable steps and commit after each one.
- Update `docs/decisions.md` when a decision is made.
- Run the content validator and tests before every commit.
- Ask before changing the curriculum order or the content schema.
