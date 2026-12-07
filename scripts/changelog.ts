// Writes CHANGELOG.md from src/changelog.ts. Run with: npx tsx scripts/changelog.ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { changelogMarkdown } from '../src/changelog';

writeFileSync(join(__dirname, '..', 'CHANGELOG.md'), changelogMarkdown());
console.log('CHANGELOG.md written');
