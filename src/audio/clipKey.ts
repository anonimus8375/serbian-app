// Key under which a phrase's recorded audio is stored. Shared by the app and by
// scripts/make-audio.ts, so both agree on which text a clip belongs to.
// Case and punctuation are kept: "Kako si?" and "kako si" are read differently.

export function clipKey(text: string): string {
  return text.normalize('NFC').replace(/’/g, "'").replace(/\s+/g, ' ').trim();
}

/** The two recorded voices. */
export type NeuralVoice = 'sophie' | 'nicholas';
