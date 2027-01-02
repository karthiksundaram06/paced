// "Just 5 minutes", for a task you keep putting off.
// Run with: TZ=Europe/Amsterdam npx tsx tests/five.test.ts
import assert from 'node:assert/strict';
import { circleLeft, comeBack, doneWords, fiveStage, isStuck, minutesLeft, putOff } from '../src/fiveMinutes';
import { addDays, HOUR, MIN } from '../src/scheduler';
import { DEFAULT_SETTINGS, type RunningTimer, type Task } from '../src/types';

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
const MON = new Date(2027, 0, 11).getTime(); // Monday 11 Jan 2027
const at = (d: number, h: number, m = 0) => addDays(MON, d) + h * HOUR + m * MIN;
const now = at(0, 11, 5);
const task = (over: Partial<Task> = {}): Task => ({ id: 'a', title: 'SNACS review', estimateMin: 240, loggedSec: 0, priority: 2, done: false, createdAt: 1, ...over });

test('a task counts as stuck after two times "Not now"', () => {
  let x = task();
  assert.equal(isStuck(x), false);
  x = { ...x, ...putOff(x, at(0, 14)) };
  assert.deepEqual([x.notBefore, isStuck(x)], [at(0, 14), false]);
  x = { ...x, ...putOff(x, at(1, 9)) };
  assert.deepEqual([x.notBefore, isStuck(x)], [at(1, 9), true]);
  assert.equal(isStuck({ ...x, ...putOff(x, at(2, 9)) }), true);
});

const timer: RunningTimer = { taskId: 'a', startedAt: now, goalMin: 5 };
const after = (min: number, sec = 0) => now + min * MIN + sec * 1000;
test('going, reached, and a question when it ran on for long', () => {
  assert.deepEqual([after(0), after(4, 59), after(5), after(10), after(10, 1), after(300)].map((t) => fiveStage(timer, t)), ['going', 'going', 'reached', 'reached', 'ask', 'ask']);
});
test('a normal timer has none of this', () => {
  assert.equal(fiveStage({ taskId: 'a', startedAt: now }, after(6)), null);
  assert.equal(fiveStage(null, now), null);
});
test('whole minutes left, and a circle that empties', () => {
  assert.deepEqual([after(0), after(0, 1), after(1), after(4, 30), after(5), after(9)].map((t) => minutesLeft(timer, t)), [5, 5, 4, 1, 0, 0]);
  assert.deepEqual([after(0), after(2, 30), after(5), after(9)].map((t) => circleLeft(timer, t)), [1, 0.5, 0, 0]);
});
test('enough for now: the rest comes back tomorrow, or sooner if it is due', () => {
  assert.equal(comeBack(now, DEFAULT_SETTINGS, at(8, 17)), at(1, 9));
  assert.equal(comeBack(now, DEFAULT_SETTINGS), at(1, 9));
  assert.equal(comeBack(now, DEFAULT_SETTINGS, at(0, 21)), at(0, 19)); // this evening
  assert.equal(comeBack(now, DEFAULT_SETTINGS, at(0, 12)), undefined); // no time to lose: it stays
});
test('what you hear at the end', () => {
  assert.equal(doneWords(0, 'SNACS review'), 'You started SNACS review.');
  assert.equal(doneWords(4, 'SNACS review'), 'You started SNACS review.');
  assert.equal(doneWords(5, 'SNACS review'), '5 minutes on SNACS review.');
  assert.equal(doneWords(75, 'SNACS review'), '1h 15m on SNACS review.');
});
console.log(`${n} five minutes tests passed`);
