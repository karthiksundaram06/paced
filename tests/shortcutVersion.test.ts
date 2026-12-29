// Run with: npx tsx tests/shortcutVersion.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GUIDE } from '../src/guideSteps';
import { MIN_SHORTCUT, parseBusyText, SHORTCUT_VERSION, shortcutOutdated } from '../src/shortcutBridge';

const event = '2027-01-11T14:15:00+01:00|2027-01-11T16:00:00+01:00|Lecture';
const read = (header: string) => parseBusyText(`PACED-DATA:abc\n${header}\n${event}`);

for (const [header, version] of [['PACED-BUSY', 0], ['PACED-BUSY 1', 1], [' PACED-BUSY  12 ', 12], ['PACED-BUSY1', 1], ['Paced-Busy 1', 1]] as const) {
  assert.equal(read(header)?.version, version, header);
  assert.equal(read(header)?.busy.length, 1, header);
}
assert.equal(read('PACED-BUSY soon'), null);
assert.equal(read('1'), null);
console.log('✓ the number after PACED-BUSY is read, and shortcuts without one still work');

assert.equal(shortcutOutdated(undefined, 2), false, 'never synced: nothing to say');
assert.equal(shortcutOutdated(0, 0), false);
assert.equal(shortcutOutdated(0, 2), true);
assert.equal(shortcutOutdated(1, 2), true);
assert.equal(shortcutOutdated(2, 2), false);
assert.ok(MIN_SHORTCUT <= SHORTCUT_VERSION, 'nobody is asked for a shortcut newer than the one we hand out');
assert.equal(shortcutOutdated(0, MIN_SHORTCUT), false, 'today every existing shortcut is fine');
console.log('✓ only a shortcut that is too old is reported');

const typed = `type PACED-BUSY ${SHORTCUT_VERSION}, press return`;
assert.ok(GUIDE.some((s) => s.steps.some((x) => x.includes(typed))), 'guide');
assert.ok(readFileSync(new URL('../README.md', import.meta.url), 'utf8').includes(typed), 'README');
console.log('✓ the guide and README hand out the current version');
