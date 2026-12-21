import { Icon } from '../ui/Icon.tsx';

/** Top bar with level, streak and XP. Numbers pop when they change. */
export function StatsBar({ streak, xp }: { streak: number; xp: number }) {
  return (
    <header className="statsbar">
      <span className="level-chip">A1</span>
      <span className={`chip chip-flame${streak === 0 ? ' off' : ''}`} aria-label={`${streak} day streak`}>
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
