// Keeps progress in localStorage (persistent when the app is installed to the Home
// Screen) and lets React components follow it. Backup: export and import as JSON.
import { useSyncExternalStore } from 'react';
import { cleanSettings, getSettings, saveSettings, type Settings } from '../settings.ts';
import { dayKey } from './dates.ts';
import { emptyProgress, ProgressSchema, upgrade, type Progress } from './progress.ts';

const KEY = 'srpski.progress';

/** Saved progress, brought up to date, or null when it is damaged. */
export function parseProgress(raw: string): Progress | null {
  try {
    const found = ProgressSchema.safeParse(JSON.parse(raw)).data;
    return found ? upgrade(found) : null;
  } catch {
    return null; // cut short: not even JSON
  }
}

/** The upgrade that touched every card. Later ones only add, and storage is small: no second copy. */
const COPIED_BEFORE = 2;

/** The first time newer code reads progress older than that, the file as it was is put aside. */
function keepOriginal(raw: string): void {
  const { upgraded = 1 } = JSON.parse(raw) as Progress;
  const copy = `${KEY}.before-${COPIED_BEFORE}`;
  try {
    if (upgraded < COPIED_BEFORE && !localStorage.getItem(copy)) localStorage.setItem(copy, raw);
  } catch {
    // No room for a copy: the upgrade only adds fields, so it is safe without one.
  }
}

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const found = parseProgress(raw);
      if (found) {
        keepOriginal(raw);
        return found;
      }
      // Never silently throw progress away: keep the unreadable copy aside.
      localStorage.setItem(`${KEY}.unreadable.${Date.now()}`, raw);
    }
  } catch {
    // No storage (private mode): start fresh in memory.
  }
  return emptyProgress(dayKey());
}

let state: Progress = load();
const listeners = new Set<() => void>();
let saveProblem: (() => void) | undefined;

/** Gets told when progress could not be saved, so the UI can say so. */
export function onSaveProblem(listener: () => void): void {
  saveProblem = listener;
}

function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable: the in-memory state still works this session.
    saveProblem?.();
  }
}

export function getProgress(): Progress {
  return state;
}

/** Applies a change, saves it and re-renders whoever is listening. */
export function updateProgress(change: (p: Progress, today: string) => Progress): void {
  state = change(state, dayKey());
  save();
  listeners.forEach((l) => l());
}

/** Follows changes made in another tab, so this one does not write over them with older progress. */
export function followOtherTabs(): void {
  window.addEventListener('storage', (e) => {
    const next = e.key === KEY && e.newValue ? parseProgress(e.newValue) : null;
    if (!next) return;
    state = next;
    listeners.forEach((l) => l());
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, () => state);
}

/** Asks the browser not to evict our storage (granted automatically to installed apps). */
export function requestPersistence(): void {
  navigator.storage?.persist?.().catch(() => {});
}

// ---------- Backup ----------

export interface Backup {
  app: 'srpski';
  exportedAt: string;
  progress: Progress;
  settings: Settings;
}

export function makeBackup(): Backup {
  return { app: 'srpski', exportedAt: new Date().toISOString(), progress: state, settings: getSettings() };
}

/** Parses a backup file. Throws a readable error when it is not one. */
export function readBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a Srpski backup (not JSON).');
  }
  const obj = data as Partial<Backup>;
  if (!obj || obj.app !== 'srpski') throw new Error('This file is not a Srpski backup.');
  const progress = ProgressSchema.safeParse(obj.progress);
  if (!progress.success) throw new Error('The backup is damaged or from an incompatible version.');
  return { app: 'srpski', exportedAt: String(obj.exportedAt ?? ''), progress: upgrade(progress.data), settings: { ...getSettings(), ...cleanSettings(obj.settings) } };
}

export function restoreBackup(backup: Backup): void {
  saveSettings(backup.settings);
  updateProgress(() => backup.progress);
}

/** Replaces progress entirely (used by "start over"). */
export function resetProgress(): void {
  updateProgress((_, today) => emptyProgress(today));
}
