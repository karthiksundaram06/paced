// Which device this is, and when to warn that tasks could be lost.
// Run with: npx tsx tests/start.test.ts
import assert from 'node:assert/strict';
import { hasShortcuts, isSafari, shouldWarnUnsaved } from '../src/platform';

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
const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1',
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Safari/605.1.15',
  macChrome: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  iosChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0 Mobile/15E148 Safari/604.1',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
  android: 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
};
test('the Shortcuts app is on iPhone, iPad and Mac only', () => {
  for (const k of ['iphone', 'ipad', 'macChrome', 'iosChrome'] as const) assert.equal(hasShortcuts(UA[k]), true, k);
  for (const k of ['windows', 'edge', 'android'] as const) assert.equal(hasShortcuts(UA[k]), false, k);
});
test('Safari, and not a browser that only says so', () => {
  assert.deepEqual(Object.entries(UA).filter(([, ua]) => isSafari(ua)).map(([k]) => k), ['iphone', 'ipad']);
});
const DAY = 24 * 3600_000;
const base = { tasks: 3, backedUp: false, safari: true, homeScreenApp: false, now: 100 * DAY };
test('warns in Safari once there is something to lose and no backup', () => {
  assert.equal(shouldWarnUnsaved(base), true);
  assert.equal(shouldWarnUnsaved({ ...base, tasks: 2 }), false);
  assert.equal(shouldWarnUnsaved({ ...base, backedUp: true }), false);
  assert.equal(shouldWarnUnsaved({ ...base, safari: false }), false);
  assert.equal(shouldWarnUnsaved({ ...base, homeScreenApp: true }), false);
});
test('stays away for two weeks after you save a copy or close it', () => {
  assert.equal(shouldWarnUnsaved({ ...base, quietSince: 90 * DAY }), false);
  assert.equal(shouldWarnUnsaved({ ...base, quietSince: 85 * DAY }), true);
});
console.log(`${n} start tests passed`);
