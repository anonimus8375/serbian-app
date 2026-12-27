import { useMemo, useState } from 'react';
import { DeviceCheck } from '../components/DeviceCheck.tsx';
import { SpeedChoice } from '../exercises/SpeedButton.tsx';
import { wordTally } from '../engine/mastery.ts';
import { useCourse } from '../ui/CourseContext.tsx';
import { WordsKnown } from './WordsKnown.tsx';
import { dayKey } from '../progress/dates.ts';
import { clearReports, stats } from '../progress/progress.ts';
import { reportsAsText } from '../progress/reports.ts';
import { makeBackup, readBackup, resetProgress, restoreBackup, updateProgress, useProgress, type Backup } from '../progress/store.ts';
import { getSettings, saveSettings } from '../settings.ts';
import { Button } from '../ui/Button.tsx';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { pickTextFile, shareFile } from '../ui/share.ts';
import { Sheet } from '../ui/Sheet.tsx';
import { toast } from '../ui/toast.tsx';

/** "2026-12-22" → "December 2026" */
const monthOf = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

export function MeScreen({ level }: { level: string }) {
  const progress = useProgress();
  const s = stats(progress, dayKey());
  const course = useCourse();
  const { words, phrases } = useMemo(() => wordTally(course, progress), [course, progress]);
  const [sound, setSound] = useState(getSettings().sound);
  /** How many backups were restored: their settings must show at once. */
  const [restored, setRestored] = useState(0);
  const [pending, setPending] = useState<Backup | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const tiles: { icon: IconName; color: 'gold' | 'orange' | 'purple' | 'green' | 'blue' | 'red'; value: string; label: string }[] = [
    { icon: 'flame', color: 'orange', value: String(s.streak), label: 'Day streak' },
    { icon: 'bolt', color: 'gold', value: String(s.xp), label: 'Total XP' },
    { icon: 'book', color: 'purple', value: String(words.seen + words.learning + words.mastered), label: 'Words met' },
    { icon: 'trophy', color: 'green', value: String(s.unitsDone), label: 'Units completed' },
    { icon: 'check', color: 'blue', value: String(s.lessonsDone), label: 'Lessons done' },
    { icon: 'target', color: 'red', value: s.reviewAccuracy === null ? '–' : `${s.reviewAccuracy}%`, label: 'Review accuracy' },
  ];

  const exportBackup = () =>
    shareFile(`srpski-backup-${dayKey()}.json`, JSON.stringify(makeBackup(), null, 1), 'application/json');

  const importBackup = async () => {
    const text = await pickTextFile('application/json,.json');
    if (text === null) return;
    try {
      setPending(readBackup(text));
    } catch (e) {
      toast((e as Error).message);
    }
  };

  return (
    <div className="screen">
      <header className="profile">
        <div className="profile-avatar">
          <Icon name="user" size={48} />
        </div>
        <div>
          <h1>Learner</h1>
          <p className="muted">
            Learning Serbian · {level.toUpperCase()} · since {monthOf(progress.started)}
          </p>
        </div>
      </header>

      <h3 className="section-label">Statistics</h3>
      <div className="stat-grid">
        {tiles.map((t) => (
          <div key={t.label} className="stat-tile">
            <span className={`stat-icon c-${t.color}`}>
              <Icon name={t.icon} size={26} />
            </span>
            <div>
              <strong>{t.value}</strong>
              <span className="muted">{t.label}</span>
            </div>
          </div>
        ))}
      </div>

      <h3 className="section-label">Your words</h3>
      <WordsKnown words={words} phrases={phrases} />

      <h3 className="section-label">Your reports</h3>
      <div className="card backup">
        <p className="muted">
          {progress.reports.length === 0
            ? 'Use the flag in any exercise to note a problem. Reports are kept here.'
            : `${progress.reports.length} ${progress.reports.length === 1 ? 'report' : 'reports'} saved. Send them along when you ask for a fix.`}
        </p>
        {progress.reports.length > 0 && (
          <div className="backup-buttons">
            <Button variant="outline" onClick={() => shareFile(`srpski-reports-${dayKey()}.txt`, reportsAsText(progress.reports), 'text/plain')}>
              <Icon name="download" size={20} /> Send
            </Button>
            <Button
              variant="outline"
              onClick={() => setConfirmClear(true)}
            >
              <Icon name="close" size={20} /> Clear
            </Button>
          </div>
        )}
      </div>

      <h3 className="section-label">Backup</h3>
      <div className="card backup">
        <p className="muted">
          Your progress lives on this phone. Save a backup now and then (to Files or iCloud Drive), and restore it on a
          new phone.
        </p>
        <div className="backup-buttons">
          <Button variant="outline" onClick={exportBackup}>
            <Icon name="download" size={20} /> Export
          </Button>
          <Button variant="outline" onClick={importBackup}>
            <Icon name="upload" size={20} /> Import
          </Button>
        </div>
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
        <span>Audio speed</span>
        <SpeedChoice key={restored} />
      </div>

      <h3 className="section-label">Device check</h3>
      <DeviceCheck />

      <button className="link-btn danger-text center-block" onClick={() => setConfirmReset(true)}>
        Start over from zero
      </button>

      {pending && (
        <Sheet label="Restore this backup?" onClose={() => setPending(null)}>
          <h2>Restore this backup?</h2>
          <p className="muted">
            Saved {pending.exportedAt.slice(0, 10)}: {pending.progress.xp} XP,{' '}
            {Object.keys(pending.progress.lessons).length} lessons. It replaces the progress on this phone.
          </p>
          <Button
            block
            onClick={() => {
              restoreBackup(pending);
              setPending(null);
              setSound(getSettings().sound);
              setRestored(restored + 1);
              toast('Backup restored.');
            }}
          >
            Restore
          </Button>
          <Button block variant="ghost" onClick={() => setPending(null)}>
            Cancel
          </Button>
        </Sheet>
      )}

      {confirmReset && (
        <Sheet label="Start over?" onClose={() => setConfirmReset(false)}>
          <h2>Start over?</h2>
          <p className="muted">
            This deletes all progress on this phone: XP, streak, lessons and reviews. Export a backup first if you might
            want it back.
          </p>
          <Button
            block
            variant="danger"
            onClick={() => {
              resetProgress();
              setConfirmReset(false);
              toast('Progress cleared.');
            }}
          >
            Delete my progress
          </Button>
          <Button block variant="ghost" onClick={() => setConfirmReset(false)}>
            Cancel
          </Button>
        </Sheet>
      )}

      {confirmClear && (
        <Sheet label="Clear the reports?" onClose={() => setConfirmClear(false)}>
          <h2>Clear the reports?</h2>
          <p className="muted">Send them first: once cleared, they are gone from this phone.</p>
          <Button
            block
            variant="danger"
            onClick={() => {
              updateProgress(clearReports);
              setConfirmClear(false);
              toast('Reports cleared.');
            }}
          >
            Clear reports
          </Button>
          <Button block variant="ghost" onClick={() => setConfirmClear(false)}>
            Cancel
          </Button>
        </Sheet>
      )}
    </div>
  );
}
