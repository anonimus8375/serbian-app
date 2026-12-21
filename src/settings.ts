// Small user settings kept in localStorage.
export interface Settings {
  sound: boolean;
  /** Voice chosen in Device check; undefined = pick the best one automatically. */
  voiceURI?: string;
}

const KEY = 'srpski.settings';
const DEFAULTS: Settings = { sound: true };

export function getSettings(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return DEFAULTS;
  }
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = { ...getSettings(), ...patch };
  localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}
