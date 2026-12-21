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
- `content/vocab.json`: master vocabulary list.
- Every item has `reviewed: false` until the native reviewer approves it.
- `npm run validate` fails on malformed content, duplicate ids or any Cyrillic text.

## Deploy

Every push to `main` builds and deploys to GitHub Pages via
`.github/workflows/deploy.yml` (repo Settings → Pages → Source: GitHub Actions).

## Install on iPhone

Open the site in Safari → Share → Add to Home Screen. The installed app works offline
and keeps its progress storage.
