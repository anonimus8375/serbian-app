import { useState } from 'react';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { Button } from '../ui/Button.tsx';
import { toast } from '../ui/toast.tsx';
import { getSettings, saveSettings } from '../settings.ts';
import { DeviceCheck } from '../components/DeviceCheck.tsx';
import { getSeen, resetSeen } from '../demo/seen.ts';

interface Props {
  streak: number;
  xp: number;
  lessonsDone: number;
}

export function MeScreen({ streak, xp, lessonsDone }: Props) {
  const [sound, setSound] = useState(getSettings().sound);
  const [wordsSeen, setWordsSeen] = useState(() => getSeen().size);

  const stats: { icon: IconName; color: string; value: string; label: string }[] = [
    { icon: 'flame', color: 'var(--orange)', value: String(streak), label: 'Day streak' },
    { icon: 'bolt', color: 'var(--gold-edge)', value: String(xp), label: 'Total XP' },
    { icon: 'book', color: 'var(--purple)', value: String(wordsSeen), label: 'Words learned' },
    { icon: 'check', color: 'var(--green)', value: String(lessonsDone), label: 'Lessons done' },
  ];

  return (
    <div className="screen">
      <header className="profile">
        <div className="profile-avatar">
          <Icon name="user" size={44} />
        </div>
        <div>
          <h1>Learner</h1>
          <p className="muted">Learning Serbian · A1</p>
        </div>
      </header>

      <h3 className="section-label">Statistics</h3>
      <div className="stat-grid">
        {stats.map((s) => (
          <div key={s.label} className="stat-tile">
            <span style={{ color: s.color }}>
              <Icon name={s.icon} size={26} />
            </span>
            <div>
              <strong>{s.value}</strong>
              <span className="muted">{s.label}</span>
            </div>
          </div>
        ))}
      </div>

      <h3 className="section-label">Settings</h3>
      <div className="card setting-row">
        <span>Sound effects</span>
        <button
          className="switch"
          role="switch"
          aria-checked={sound}
          aria-label="Sound effects"
          onClick={() => setSound(saveSettings({ sound: !sound }).sound)}
        />
      </div>

      <div className="card setting-row">
        <span>
          Design preview
          <br />
          <span className="muted small">Show the sample words as new again</span>
        </span>
        <Button
          size="s"
          variant="outline"
          onClick={() => {
            resetSeen();
            setWordsSeen(0);
            toast('Sample words are new again.');
          }}
        >
          Reset
        </Button>
      </div>

      <h3 className="section-label">Backup</h3>
      <div className="card backup">
        <p className="muted">Save your progress to a file, or restore it on a new phone.</p>
        <div className="backup-buttons">
          <Button variant="outline" onClick={() => toast('Backup arrives in phase 3.')}>
            <Icon name="download" size={20} /> Export
          </Button>
          <Button variant="outline" onClick={() => toast('Backup arrives in phase 3.')}>
            <Icon name="upload" size={20} /> Import
          </Button>
        </div>
      </div>

      <h3 className="section-label">Device check</h3>
      <DeviceCheck />
    </div>
  );
}
