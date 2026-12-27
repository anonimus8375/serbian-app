import { useEffect, useState } from 'react';
import { clipsKept, hasClips, loadClips } from '../audio/clips.ts';
import { VOICE_SAMPLE } from '../audio/texts.ts';
import {
  chooseVoice,
  currentVoice,
  isNaturalVoice,
  loadVoices,
  RECORDED,
  serbianVoices,
} from '../audio/voices.ts';
import { say } from '../exercises/SpeakButton.tsx';
import { getSettings } from '../settings.ts';
import { Button } from '../ui/Button.tsx';
import { Icon } from '../ui/Icon.tsx';

interface VoiceOption {
  id: string;
  label: string;
  note: string;
  natural: boolean;
}

/**
 * Diagnostics and voice choice: the recorded natural voices first, then every
 * Serbian, Croatian and Bosnian voice on the device. Also checks that local storage
 * is persistent, and lists all device voices so a missing one is easy to spot.
 */
export function DeviceCheck() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[] | null>(null);
  const [clipsLoaded, setClipsLoaded] = useState(false);
  const [chosen, setChosen] = useState(() => getSettings().voiceURI ?? RECORDED);
  const [showAll, setShowAll] = useState(false);
  const [persisted, setPersisted] = useState<string>('checking…');
  const [kept, setKept] = useState<number | null>(null);
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  useEffect(() => {
    loadVoices().then(setVoices);
    loadClips().then(() => setClipsLoaded(true));
    void clipsKept().then(setKept);
    if (navigator.storage?.persist) {
      navigator.storage
        .persist()
        .then((ok) => setPersisted(ok ? 'Yes' : 'Not yet (install to Home Screen)'))
        .catch(() => setPersisted('Unknown'));
    } else {
      setPersisted('Not supported');
    }
  }, []);

  const recorded: VoiceOption[] = clipsLoaded && hasClips() ? [{ id: RECORDED, label: 'Sophie', note: 'recorded, Serbian', natural: true }] : [];
  const device: VoiceOption[] = (voices ? serbianVoices(voices) : []).map((v) => ({
    id: v.voiceURI,
    label: v.name,
    note: `this device, ${v.lang}`,
    natural: isNaturalVoice(v),
  }));
  const options = [...recorded, ...device];
  const selected = options.find((o) => o.id === chosen) ?? options[0];
  const fallback = currentVoice();
  const noVoice = voices !== null && clipsLoaded && options.length === 0;

  // Selecting a voice plays the sample at once (inside the tap, as iOS requires).
  const pick = (o: VoiceOption) => {
    chooseVoice(o.id);
    setChosen(o.id);
    say(VOICE_SAMPLE);
  };

  return (
    <div className="card device-check">
      <dl className="facts">
        <dt>Voice</dt>
        <dd className={noVoice ? 'bad' : selected ? 'good' : undefined}>
          {voices === null || !clipsLoaded
            ? 'checking…'
            : selected
              ? `${selected.label} (${selected.note})`
              : 'No Serbian or Croatian voice'}
        </dd>
        <dt>Installed</dt>
        <dd>{standalone ? 'Yes (Home Screen)' : 'No (browser tab)'}</dd>
        <dt>Saved progress</dt>
        <dd>{persisted}</dd>
        <dt>Works offline</dt>
        <dd>{navigator.serviceWorker?.controller ? 'Yes' : 'Not yet (open it again online)'}</dd>
        <dt>Recordings kept</dt>
        <dd>{kept === null ? 'checking…' : `${kept.toLocaleString('en-GB')} (lessons you have opened)`}</dd>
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
              <strong>Windows:</strong> open the app in Microsoft Edge, or add a Croatian voice in
              Settings → Time &amp; language → Speech.
            </li>
          </ul>
        </div>
      )}

      {options.length > 0 && (
        <div className="voice-choice">
          <p className="small faint">Tap a voice to hear it and use it:</p>
          {options.map((o) => (
            <button
              key={o.id}
              className={`voice-option${o.id === selected?.id ? ' is-on' : ''}`}
              onClick={() => pick(o)}
            >
              <Icon name="speaker" size={20} />
              <span>
                {o.label} <span className="faint">({o.note})</span>
              </span>
              {o.natural && <span className="voice-tag">natural</span>}
            </button>
          ))}
          {recorded.length > 0 && (
            <p className="small faint">
              Sophie reads the whole course: her č and ć, đ and dž are easy to tell apart. In Stories,
              Nicholas can take the men and the narrator. A phrase without a recording uses
              {fallback ? ` ${fallback.name}` : ' the device voice'}.
            </p>
          )}
        </div>
      )}

      <Button block disabled={options.length === 0} onClick={() => say(VOICE_SAMPLE)}>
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
                <li key={v.voiceURI} className={v.voiceURI === fallback?.voiceURI ? 'good' : undefined}>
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
