// The colours in Settings → Appearance.
// Run with: npx tsx tests/colours.test.ts
import assert from 'node:assert/strict';
import { accentOf, ACCENTS, colourKey, shadesOf, TINTED, type Shades } from '../src/colours';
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

const clock = Array.from({ length: 144 }, (_, i) => i * 10); // every 10 minutes of a day
const whole = (key: string, dark: boolean, minute = 0) => shadesOf(key, dark, minute) as Shades;

test('a plain colour changes only the accent', () => {
  assert.deepEqual(shadesOf('green', false, 0), { accent: '#16A34A' });
  assert.deepEqual(shadesOf('red', true, 0), { accent: '#E4E4E7' });
  assert.equal(shadesOf('nope', false, 0), undefined);
});
test('the themes he picked, and no others', () => {
  assert.deepEqual(TINTED.map((x) => x.name), ['Paper', 'Forest', 'Midnight', 'Lagoon', 'Lavender', 'Daylight']);
});
test('every theme reads well, light and dark, at any hour', () => {
  for (const { key } of TINTED)
    for (const dark of [false, true])
      for (const minute of key === 'daylight' ? clock : [0]) {
        const s = whole(key, dark, minute);
        const at = `${key} ${dark ? 'dark' : 'light'} ${minute / 60}h`;
        for (const c of Object.values(s)) assert.match(c, /^#[0-9A-F]{6}$/, at);
        assert.equal(Object.keys(s).length, 9, at);
        for (const on of [s.card, s.bg, s.cardAlt]) {
          assert.ok(contrast(s.text, on) > 11, `${at} text`);
          assert.ok(contrast(s.sub, on) > 4.5, `${at} small text`);
          assert.ok(contrast(s.accent, on) > 4.5, `${at} accent`);
        }
        assert.ok(contrast(s.accent, dark ? '#0B0B12' : '#FFFFFF') > 4.5, `${at} button`);
      }
});
test('Daylight is blue at midday, plum in the evening and indigo at night', () => {
  assert.equal(whole('daylight', false, 13 * 60).accent, '#1A68A3');
  assert.equal(whole('daylight', false, 20 * 60).accent, '#8A3F98');
  assert.equal(whole('daylight', false, 0).accent, '#4048A9');
  assert.equal(whole('daylight', true, 23 * 60 + 50).bg, whole('daylight', true, 0).bg);
});
test('and it moves too slowly to notice', () => {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (const dark of [false, true])
    clock.forEach((minute, i) => {
      const [a, b] = [whole('daylight', dark, minute), whole('daylight', dark, clock[(i + 1) % clock.length])];
      for (const k of Object.keys(a) as (keyof Shades)[]) rgb(a[k]).forEach((v, c) => assert.ok(Math.abs(v - rgb(b[k])[c]) <= 9, `${k} jumps at ${minute / 60}h`));
    });
});
test('a saved choice always leads to a colour that exists', () => {
  assert.deepEqual(['green', 'red', 'paper', 'daylight', 'nope', undefined].map((k) => colourKey(k)), ['green', 'graphite', 'paper', 'daylight', 'indigo', 'indigo']);
  assert.equal(themeNote({ accent: 'forest', font: 'system' }), 'Paced theme: forest/system');
});
console.log(`${n} colour tests passed`);
