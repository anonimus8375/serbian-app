// DESIGN PREVIEW ONLY: remembers which sample words have been met, so new ones can
// be highlighted. Phase 3 replaces this with the real progress store and reviews.
const KEY = 'srpski.preview.seenWords';

export function getSeen(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

export function markSeen(keys: Iterable<string>): void {
  const seen = getSeen();
  for (const k of keys) seen.add(k);
  localStorage.setItem(KEY, JSON.stringify([...seen]));
}

export function resetSeen(): void {
  localStorage.removeItem(KEY);
}
