import { Icon } from '../ui/Icon.tsx';

/** Top bar with level, streak and XP. Numbers pop when they change. */
export function StatsBar({ level, streak, xp, practisedToday }: { level: string; streak: number; xp: number; practisedToday: boolean }) {
  return (
    <header className="statsbar">
      <span className="level-chip">{level.toUpperCase()}</span>
      <span
        className={`chip chip-flame${practisedToday ? '' : ' off'}`}
        aria-label={`${streak} day streak${practisedToday ? '' : ', not yet extended today'}`}
      >
        <Icon name="flame" size={26} />
        <span key={streak} className="bump">
          {streak}
        </span>
      </span>
      <span className="chip chip-bolt" aria-label={`${xp} XP`}>
        <Icon name="bolt" size={26} />
        <span key={xp} className="bump">
          {xp}
        </span>
      </span>
    </header>
  );
}
