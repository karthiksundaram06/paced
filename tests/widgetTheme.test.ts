// Run with: npx tsx tests/widgetTheme.test.ts
import assert from 'node:assert/strict';
import { shortcutUrl } from '../src/shortcutBridge';
import { themeNote, withThemeNote } from '../src/widgetTheme';

let n = 0;
const test = (name: string, fn: () => void) => {
  fn();
  n++;
};

const events = [
  { t: '▶ ADM report', s: '2026-12-15 10:00', e: '2026-12-15 11:00' },
  { t: '⚑ Due: ADM report', s: '2026-12-15 17:00', e: '2026-12-15 17:10' },
  { t: '⏰ ADM report is due in 1 h', s: '2026-12-15 16:00', e: '2026-12-15 16:05' },
  { t: '⚑ Project due: Thesis', s: '2027-01-08 12:00', e: '2027-01-08 12:10' },
];

test('the line names the accent and the font', () => {
  assert.equal(themeNote({ accent: 'green', font: 'serif' }), 'Paced theme: green/serif');
  assert.equal(themeNote({ accent: '', font: undefined as never }), 'Paced theme: indigo/system');
});
test('only deadlines get it, nothing else changes', () => {
  const out = withThemeNote(events, { accent: 'pink', font: 'mono' });
  assert.deepEqual(out.map((e) => e.n), [undefined, 'Paced theme: pink/mono', undefined, 'Paced theme: pink/mono']);
  assert.deepEqual(out.map(({ t, s, e }) => ({ t, s, e })), events);
  assert.ok(!('n' in out[0]) && !('n' in out[2]));
});
test('it travels in the shortcut input as key n', () => {
  const url = shortcutUrl(withThemeNote(events, { accent: 'teal', font: 'system' }));
  const input = JSON.parse(decodeURIComponent(url.split('&text=')[1]));
  assert.equal(input.events[1].n, 'Paced theme: teal/system');
  assert.equal(input.events[0].n, undefined);
});
console.log(`${n} widget theme tests passed`);
