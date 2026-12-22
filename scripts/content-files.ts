// Loads content JSON from disk for the CLI scripts.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { ContentFile, ContentFiles } from '../src/content/validate.ts';

export const ROOT = join(import.meta.dirname, '..');
const CONTENT = join(ROOT, 'content');

export class JsonError extends Error {}

function load(path: string): ContentFile {
  const rel = relative(ROOT, path).replaceAll('\\', '/');
  try {
    // Strip a UTF-8 byte-order mark: some Windows editors add one.
    const text = readFileSync(path, 'utf8').replace(/^﻿/, '');
    return { path: rel, data: JSON.parse(text) };
  } catch (e) {
    throw new JsonError(`${rel}: invalid JSON (${(e as Error).message})`);
  }
}

export function loadContent(): ContentFiles {
  const unitDir = join(CONTENT, 'units');
  const unitNames = readdirSync(unitDir)
    .filter((n) => n.endsWith('.json'))
    .sort();
  return {
    vocab: load(join(CONTENT, 'vocab.json')),
    characters: load(join(CONTENT, 'characters.json')),
    units: unitNames.map((n) => load(join(unitDir, n))),
  };
}

/** The optional Ćirilica module, stored in Latin script. */
export const loadCyrillic = (): ContentFile => load(join(CONTENT, 'cyrillic.json'));
