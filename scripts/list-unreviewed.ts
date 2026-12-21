// Lists all content not yet checked by the native reviewer (reviewed: false).
// Run: npm run unreviewed
import { findUnreviewed } from '../src/content/validate.ts';
import { loadContent } from './content-files.ts';

const { vocab, characters, units } = loadContent();
let total = 0;

for (const file of [...units, vocab, characters]) {
  const items = findUnreviewed(file);
  if (items.length === 0) continue;
  total += items.length;
  console.log(`\n${file.path} (${items.length})`);
  for (const item of items) console.log(`  ${item.id.padEnd(32)} ${item.location}`);
}

console.log(total === 0 ? 'All content is reviewed.' : `\n${total} unreviewed item(s).`);
