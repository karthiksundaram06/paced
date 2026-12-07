// Run with: npx tsx tests/changelog.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { changelogMarkdown, CURRENT_VERSION, releaseDate, RELEASES } from '../src/changelog';

let n = 0;
const test = (name: string, fn: () => void) => {
  fn();
  n++;
};

test('versions are whole numbers counting down by one to 1', () => {
  RELEASES.forEach((r, i) => assert.equal(r.version, RELEASES.length - i, `release ${i}`));
  assert.equal(CURRENT_VERSION, RELEASES.length);
});
test('dates are YYYY-MM-DD and go back in time', () => {
  RELEASES.forEach((r) => assert.match(r.date, /^\d{4}-\d{2}-\d{2}$/));
  for (let i = 1; i < RELEASES.length; i++) assert.ok(RELEASES[i - 1].date > RELEASES[i].date, `v${RELEASES[i - 1].version} after v${RELEASES[i].version}`);
});
test('every version has notes', () => RELEASES.forEach((r) => assert.ok(r.notes.length > 0 && r.notes.every((x) => x.trim().length > 0))));
test('date formatting', () => {
  assert.equal(releaseDate('2026-12-07'), '7 Dec 2026');
  assert.equal(releaseDate('2026-11-04'), '4 Nov 2026');
});
test('CHANGELOG.md matches src/changelog.ts (run: npx tsx scripts/changelog.ts)', () => {
  assert.equal(readFileSync(join(__dirname, '..', 'CHANGELOG.md'), 'utf8'), changelogMarkdown());
});
console.log(`${n} changelog tests passed`);
