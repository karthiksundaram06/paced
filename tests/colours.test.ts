// The colours in Settings → Appearance.
// Run with: npx tsx tests/colours.test.ts
import assert from 'node:assert/strict';
import { accentOf, ACCENTS } from '../src/colours';
import { themeNote } from '../src/widgetTheme';

let n = 0;
const test = (name: string, fn: () => void) => {
  try {
    fn();
    n++;
  } catch (e) {
    console.error('✗', name);
    throw e;
  }
};

const light = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('Red is gone, Graphite is there', () => {
  const keys = ACCENTS.map((a) => a.key as string);
  assert.ok(!keys.includes('red') && keys.includes('graphite'));
  assert.equal(new Set(keys).size, 8);
});
test('whoever had Red gets Graphite, everywhere', () => {
  assert.equal(accentOf('red')?.key, 'graphite');
  assert.equal(themeNote({ accent: 'red', font: 'serif' }), 'Paced theme: graphite/serif');
});
test('other choices stay what they were, and an unknown one is none', () => {
  for (const a of ACCENTS) assert.equal(accentOf(a.key), a);
  assert.equal(accentOf('nope'), undefined);
});
test('Graphite reads well, with its button text too', () => {
  const g = accentOf('graphite')!;
  assert.ok(contrast(g.light, '#FFFFFF') > 7 && contrast(g.dark, '#1C1C1E') > 7);
});
console.log(`${n} colour tests passed`);
