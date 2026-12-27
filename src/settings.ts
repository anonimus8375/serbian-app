// Small user settings kept in localStorage.
/** Speeds of the recordings; the snail button is slower than all of them. */
export const SPEEDS = [0.85, 1, 1.15] as const;
export type Speed = (typeof SPEEDS)[number];

export interface Settings {
  sound: boolean;
  /** Voice chosen in Device check; undefined = pick the best one automatically. */
  voiceURI?: string;
  speed: Speed;
}

const KEY = 'srpski.settings';
const DEFAULTS: Settings = { sound: true, speed: 1 };

/** Settings read from storage or a backup file: anything that is not what it should be is left out. */
export function cleanSettings(data: unknown): Partial<Settings> {
  const { sound, voiceURI, speed } = (data ?? {}) as Record<string, unknown>;
  return {
    ...(typeof sound === 'boolean' && { sound }),
    ...(typeof voiceURI === 'string' && { voiceURI }),
    ...(SPEEDS.includes(speed as Speed) && { speed: speed as Speed }),
  };
}

export function getSettings(): Settings {
  try {
    return { ...DEFAULTS, ...cleanSettings(JSON.parse(localStorage.getItem(KEY) ?? '{}')) };
  } catch {
    return DEFAULTS;
  }
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = { ...getSettings(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // No storage: the setting cannot be kept.
  }
  return next;
}
