// Your real pace, learned from finished tasks.
// Run with: TZ=Europe/Amsterdam npx tsx tests/learn.test.ts
import assert from 'node:assert/strict';
import { adjustedEstimate, editTask, realPace } from '../src/pace';
import type { Task } from '../src/types';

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
let c = 0;
const done = (guess: number, took: number, over: Partial<Task> = {}): Task => ({
  id: `d${++c}`, title: 'x', estimateMin: guess, loggedSec: took * 60, priority: 2, done: true, doneAt: 1000 + c, createdAt: c, ...over,
});

test('needs four finished, tracked tasks before it says anything', () => {
  assert.equal(realPace([done(60, 90), done(60, 90), done(60, 90)]), null);
  assert.deepEqual(realPace([done(60, 90), done(60, 90), done(60, 90), done(60, 90)]), { ratio: 1.5, count: 4, projectOnly: false });
});
test('one odd task does not skew it', () => {
  assert.equal(realPace([done(60, 84), done(100, 140), done(60, 84), done(30, 42), done(60, 280)])!.ratio, 1.4);
});
test('untracked and barely tracked tasks say nothing about your pace', () => {
  const few = [done(60, 0), done(180, 10), done(60, 4), done(60, 90), done(60, 90), done(60, 90)];
  assert.equal(realPace(few), null);
});
test('open and deleted tasks are left out', () => {
  const xs = [done(60, 90), done(60, 90), done(60, 90), done(60, 90, { done: false }), done(60, 90, { deletedAt: 5 })];
  assert.equal(realPace(xs), null);
});
test('a project with enough of its own history uses that', () => {
  const xs = [...Array.from({ length: 6 }, () => done(60, 60)), ...Array.from({ length: 4 }, () => done(60, 120, { projectId: 'p' }))];
  assert.deepEqual(realPace(xs, 'p'), { ratio: 2, count: 4, projectOnly: true });
  assert.equal(realPace(xs, 'other')!.projectOnly, false);
});
test('only the latest 12 count, so it follows you as you get better', () => {
  const old = Array.from({ length: 20 }, () => done(60, 120));
  const recent = Array.from({ length: 12 }, () => done(60, 60));
  assert.equal(realPace([...old, ...recent])!.ratio, 1);
});
test('it compares with your first guess, not the estimate after "1 h more"', () => {
  let x: Task = { id: 'a', title: 'x', estimateMin: 60, loggedSec: 60 * 60, priority: 2, done: false, createdAt: 1 };
  x = editTask(x, { estimateMin: 120 }, 5000);
  assert.equal(x.guessMin, 60);
  x = editTask({ ...x, loggedSec: 110 * 60 }, { estimateMin: 150 }, 6000);
  assert.equal(x.guessMin, 60); // still the first one
  const xs = Array.from({ length: 4 }, () => done(150, 120, { guessMin: 60 }));
  assert.equal(realPace(xs)!.ratio, 2);
});
test('changing your mind before any work replaces the guess', () => {
  const x: Task = { id: 'a', title: 'x', estimateMin: 60, loggedSec: 0, priority: 2, done: false, createdAt: 1 };
  assert.equal(editTask(x, { estimateMin: 120 }, 5000).guessMin, undefined);
  assert.equal(editTask({ ...x, guessMin: 60, estimateMin: 90 }, { estimateMin: 180, guessMin: 120 }, 5000).guessMin, 120);
});
test('once work has started, no edit loses the first guess', () => {
  const x: Task = { id: 'a', title: 'x', estimateMin: 120, guessMin: 60, loggedSec: 3000, priority: 2, done: false, createdAt: 1 };
  assert.equal(editTask(x, { title: 'y', estimateMin: 120, guessMin: undefined }, 5000).guessMin, 60);
  assert.equal(editTask({ ...x, guessMin: undefined }, { title: 'y' }, 5000).guessMin, undefined);
});
test('a suggestion only when it makes a real difference, in steps of 5 or 15 min', () => {
  assert.equal(adjustedEstimate(180, { ratio: 1.4, count: 8, projectOnly: false }), 255);
  assert.equal(adjustedEstimate(30, { ratio: 1.5, count: 8, projectOnly: false }), 45);
  assert.equal(adjustedEstimate(60, { ratio: 1.1, count: 8, projectOnly: false }), null);
  assert.equal(adjustedEstimate(120, { ratio: 0.6, count: 8, projectOnly: false }), 75);
  assert.equal(adjustedEstimate(120, null), null);
});
console.log(`${n} learning tests passed`);
