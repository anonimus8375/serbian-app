// Fails (exit code 1) when any content file is malformed.
// Run: npm run validate
import { validateContent } from '../src/content/validate.ts';
import { JsonError, loadContent } from './content-files.ts';

try {
  const files = loadContent();
  const { vocab, units } = files;
  const errors = validateContent(files);
  if (errors.length > 0) {
    console.error(`Content validation failed with ${errors.length} error(s):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  const words = Array.isArray(vocab.data) ? vocab.data.length : 0;
  console.log(`Content OK: ${units.length} unit file(s), ${words} vocabulary entries.`);
} catch (e) {
  if (e instanceof JsonError) {
    console.error(`Content validation failed:\n  - ${e.message}`);
    process.exit(1);
  }
  throw e;
}
