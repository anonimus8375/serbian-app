import { useEffect, useState } from 'react';
import { currentVoice, loadVoices } from '../audio/voices.ts';
import { say } from '../exercises/SpeakButton.tsx';
import { Button } from '../ui/Button.tsx';
import { Icon } from '../ui/Icon.tsx';

const SAMPLE = 'Zdravo! Kako si? Dobro sam, hvala.';

/**
 * Diagnostics: confirms on the real device that a usable voice exists and that
 * local storage is persistent. Lists all voices so a missing one is easy to spot.
 */
export function DeviceCheck() {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | undefined>();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[] | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [persisted, setPersisted] = useState<string>('checking…');
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  useEffect(() => {
    loadVoices().then((all) => {
      setVoices(all);
      setVoice(currentVoice());
    });
    if (navigator.storage?.persist) {
      navigator.storage
        .persist()
        .then((ok) => setPersisted(ok ? 'Yes' : 'Not yet (install to Home Screen)'))
        .catch(() => setPersisted('Unknown'));
    } else {
      setPersisted('Not supported');
    }
  }, []);

  const noVoice = voices !== null && !voice;

  return (
    <div className="card device-check">
      <dl className="facts">
        <dt>Voice</dt>
        <dd className={noVoice ? 'bad' : voice ? 'good' : undefined}>
          {voices === null ? 'checking…' : voice ? `${voice.name} (${voice.lang})` : 'No Serbian or Croatian voice'}
        </dd>
        <dt>Installed</dt>
        <dd>{standalone ? 'Yes (Home Screen)' : 'No (browser tab)'}</dd>
        <dt>Saved progress</dt>
        <dd>{persisted}</dd>
        <dt>Version</dt>
        <dd>{__APP_VERSION__}</dd>
      </dl>

      {noVoice && (
        <div className="voice-help">
          <p>
            <strong>Audio is off</strong> so you never hear Serbian with a wrong accent. To get a
            voice:
          </p>
          <ul>
            <li>
              <strong>iPhone:</strong> Settings → Accessibility → Read &amp; Speak (Spoken Content) →
              Voices → Croatian → download a voice.
            </li>
            <li>
              <strong>Windows:</strong> open the app in Microsoft Edge, which has online Serbian
              and Croatian voices, or add a Croatian voice in Settings → Time &amp; language →
              Speech.
            </li>
          </ul>
        </div>
      )}

      <Button block disabled={!voice} onClick={() => say(SAMPLE)}>
        <Icon name="speaker" size={20} /> Play a sample
      </Button>

      {voices && voices.length > 0 && (
        <>
          <button className="link-btn" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Hide' : 'Show'} all {voices.length} voices on this device
          </button>
          {showAll && (
            <ul className="voice-list">
              {voices.map((v) => (
                <li key={v.voiceURI} className={v.voiceURI === voice?.voiceURI ? 'good' : undefined}>
                  {v.name} <span className="faint">({v.lang})</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
