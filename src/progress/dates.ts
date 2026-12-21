// Calendar days in the learner's local time zone. Day numbers make interval maths
// simple; day keys ("2026-12-21") are readable in the backup file.

const MS_PER_DAY = 86_400_000;

/** Local calendar day as "YYYY-MM-DD". */
export function dayKey(date: Date = new Date()): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Days since 1970-01-01 for a local calendar day (immune to DST shifts). */
export function dayNumber(key: string = dayKey()): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / MS_PER_DAY);
}

export function keyOfDay(n: number): string {
  return new Date(n * MS_PER_DAY).toISOString().slice(0, 10);
}
