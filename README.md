# Srpski

A mobile-first web app (PWA) for learning conversational Serbian, from beginner to B2.
Project brief: [CLAUDE.md](CLAUDE.md). Design decisions: [docs/decisions.md](docs/decisions.md).

## Develop

Requires Node 24 or newer.

```
npm install
npm run dev          # local dev server
npm run check        # content validator + typecheck + tests (run before every commit)
npm run build        # production build into dist/
npm run preview      # serve the production build locally
npm run unreviewed   # list content not yet checked by the native reviewer
```

## Content

- `content/units/<id>.json`: one file per unit (for example `a1-01.json`).
- `content/source/<id>.txt`: what is actually written; `npm run content` compiles it into the unit files
  and the vocabulary list.
- `content/practice/<unit>.txt`: new sentences that bring older words back, compiled to `content/practice.json`.
- `content/passages/<unit>.txt`: longer texts to hear and read (Stories), compiled to `content/passages.json`.
- `content/cyrillic.json`: the optional *Ćirilica* reading module (stored in Latin script, shown in Cyrillic).
- `content/vocab.json`: master vocabulary list.
- Every item has a `reviewed` flag; all content was signed off on 26 December 2026 (see `docs/decisions.md`).
- `npm run validate` fails on malformed content, duplicate ids or any Cyrillic text.

## Audio

Every Serbian phrase is pre-recorded with a natural Serbian neural voice, Sophie (Stories can also be
heard with Nicholas for the narrator and the men), and committed under `public/audio/`; the device's text-to-speech is only a fallback.
After adding or changing content:

```sh
python -m venv .venv && .venv/Scripts/python -m pip install edge-tts   # once
npm run audio            # records missing clips, updates public/audio/index.json
npm run audio -- --prune # also deletes clips no longer used
```

`npm run check` fails if a spoken phrase has no clip. A recording by the native speaker
can replace any clip: same file name, same folder (or a new voice folder).

## Deploy

Every push to `main` builds and deploys to GitHub Pages via
`.github/workflows/deploy.yml` (repo Settings → Pages → Source: GitHub Actions).

## Install on iPhone

Open the site in Safari → Share → Add to Home Screen. The installed app works offline
and keeps its progress storage.
