// Turns saved problem reports into a plain-text list the native reviewer can read
// on a phone, plus the raw JSON for fixing the content.
import { spokenLines } from '../content/texts.ts';
import type { Exercise } from '../content/schema.ts';
import type { Report } from './progress.ts';

export function reportsAsText(reports: Report[]): string {
  const lines = [`Srpski: ${reports.length} problem ${reports.length === 1 ? 'report' : 'reports'}`, ''];
  reports.forEach((r, i) => {
    const ex = r.exercise as Exercise;
    lines.push(`${i + 1}. ${r.where}  (${r.at.slice(0, 10)})`);
    try {
      for (const l of spokenLines(ex).slice(0, 6)) lines.push(`   ${l.speaker ? `${l.speaker}: ` : ''}${l.text}`);
    } catch {
      // A report from an older content version: the note still says enough.
    }
    if (r.answer) lines.push(`   My answer: ${r.answer}`);
    lines.push(`   Note: ${r.note}`, '');
  });
  lines.push('---', 'Raw data for fixing the content:', JSON.stringify(reports, null, 1));
  return lines.join('\n');
}
