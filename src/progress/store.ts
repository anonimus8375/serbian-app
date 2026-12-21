// Keeps progress in localStorage (persistent when the app is installed to the Home
// Screen) and lets React components follow it. Backup: export and import as JSON.
import { useSyncExternalStore } from 'react';
import { getSettings, saveSettings, type Settings } from '../settings.ts';
import { dayKey } from './dates.ts';
import { emptyProgress, ProgressSchema, type Progress } from './progress.ts';

const KEY = 'srpski.progress';

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = ProgressSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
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

function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable: the in-memory state still works this session.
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
  return { app: 'srpski', exportedAt: String(obj.exportedAt ?? ''), progress: progress.data, settings: { ...getSettings(), ...obj.settings } };
}

export function restoreBackup(backup: Backup): void {
  saveSettings(backup.settings);
  updateProgress(() => backup.progress);
}

/** Replaces progress entirely (used by "start over"). */
export function resetProgress(): void {
  updateProgress((_, today) => emptyProgress(today));
}
