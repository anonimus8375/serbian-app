export function ProgressBar({ value, color = 'var(--green-bright)' }: { value: number; color?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <div className="progress-fill" style={{ width: `${pct}%`, background: color }}>
        {pct > 0 && <span key={pct} className="progress-gleam" />}
      </div>
    </div>
  );
}
