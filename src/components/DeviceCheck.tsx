import { useEffect, useState } from 'react';
import { loadVoices, pickSerbianVoice, speak } from '../audio/voices.ts';

const SAMPLE = 'Zdravo! Kako si? Ja sam dobro, hvala.';

/**
 * Phase 1 diagnostics: confirms on the real device that a usable voice exists
 * and that local storage is persistent.
 */
export function DeviceCheck() {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | undefined>();
  const [voiceCount, setVoiceCount] = useState<number | null>(null);
  const [persisted, setPersisted] = useState<string>('checking…');
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  useEffect(() => {
    loadVoices().then((voices) => {
      setVoiceCount(voices.length);
      setVoice(pickSerbianVoice(voices));
    });
    if (navigator.storage?.persist) {
      navigator.storage
        .persist()
        .then((ok) => setPersisted(ok ? 'yes' : 'not granted (install to Home Screen)'))
        .catch(() => setPersisted('unknown'));
    } else {
      setPersisted('not supported');
    }
  }, []);

  return (
    <section className="card">
      <h2>Device check</h2>
      <dl className="facts">
        <dt>Voice</dt>
        <dd>
          {voiceCount === null
            ? 'checking…'
            : voice
              ? `${voice.name} (${voice.lang})`
              : `none found among ${voiceCount} voices`}
        </dd>
        <dt>Installed</dt>
        <dd>{standalone ? 'yes (Home Screen)' : 'no (running in browser)'}</dd>
        <dt>Persistent storage</dt>
        <dd>{persisted}</dd>
        <dt>Version</dt>
        <dd>{__APP_VERSION__}</dd>
      </dl>
      <button className="btn" onClick={() => speak(SAMPLE, voice)}>
        🔊 Play “{SAMPLE}”
      </button>
    </section>
  );
}
