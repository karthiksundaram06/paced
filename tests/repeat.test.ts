// Repeating tasks and steps.
// Run with: TZ=Europe/Amsterdam npx tsx tests/repeat.test.ts
import assert from 'node:assert/strict';
import { decodeSnapshot, encodeSnapshot, makeSnapshot, mergeSnapshot } from '../src/backup';
import { finishTask, nextDeadline, nextStep, stepsDone } from '../src/repeat';
import { addDays, buildPlan, HOUR, MIN, startOfDay } from '../src/scheduler';
import { DEFAULT_SETTINGS, type Task } from '../src/types';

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
const local = (y: number, m: number, d: number, h = 17) => new Date(y, m - 1, d, h).getTime();
const homework = (over: Partial<Task> = {}): Task => ({
  id: 'hw', title: 'Dutch homework', estimateMin: 45, loggedSec: 0, priority: 2, done: false, createdAt: 1, updatedAt: 1, deadline: at(2, 12), repeat: 'week', ...over,
});
const byId = (xs: Task[], id: string) => xs.find((x) => x.id === id)!;

test('next deadline keeps the clock time', () => {
  assert.equal(nextDeadline(at(2, 12), 'day', at(2, 10)), at(3, 12));
  assert.equal(nextDeadline(at(2, 12), 'week', at(2, 10)), at(9, 12));
  assert.equal(nextDeadline(at(2, 12), '2weeks', at(2, 10)), at(16, 12));
  assert.equal(nextDeadline(at(4, 12), 'weekday', at(4, 10)), at(7, 12)); // Friday → Monday
  assert.equal(nextDeadline(local(2027, 3, 25), 'week', local(2027, 3, 25, 9)), local(2027, 4, 1)); // clocks change on 28 March
});
test('monthly: the 31st becomes the last day of a short month, then the 31st again', () => {
  const feb = nextDeadline(local(2027, 1, 31), 'month', local(2027, 1, 30), 31);
  assert.equal(feb, local(2027, 2, 28));
  assert.equal(nextDeadline(feb, 'month', local(2027, 2, 27), 31), local(2027, 3, 31));
});
test('done late: missed rounds are skipped, the next one is ahead of now', () => {
  assert.equal(nextDeadline(at(2, 12), 'week', at(25, 9)), at(30, 12));
});
test('ticking it off brings the next one, fresh', () => {
  const x = homework({ loggedSec: 1800, today: { day: '2027-01-13', sec: 1800 }, estimateMin: 60, guessMin: 45, steps: [{ id: 's', title: 'Words', done: true }], notes: 'ch. 4', projectId: 'p' });
  const r = finishTask([x], 'hw', true, at(2, 10));
  assert.equal(r.tasks.length, 2);
  const [old, next] = r.tasks;
  assert.equal(old.done, true);
  assert.equal(old.doneAt, at(2, 10));
  assert.equal(next.done, false);
  assert.equal(next.deadline, at(9, 12));
  assert.equal(next.estimateMin, 60); // what it turned out to need
  assert.equal(next.guessMin, undefined);
  assert.equal(next.loggedSec, 0);
  assert.equal(next.today, undefined);
  assert.equal(next.repeat, 'week');
  assert.deepEqual([next.notes, next.projectId, next.steps![0].done], ['ch. 4', 'p', false]);
});
test('the next weekly one is planned after this one was due, a daily one on its own day', () => {
  const week = finishTask([homework()], 'hw', true, at(0, 10)).tasks[1];
  assert.equal(week.notBefore, at(2, 12));
  const day = finishTask([homework({ repeat: 'day', deadline: at(0, 17) })], 'hw', true, at(0, 10)).tasks[1];
  assert.equal(day.notBefore, startOfDay(at(1, 1)));
  const p = buildPlan({ tasks: [day], projects: [], busy: [], settings: DEFAULT_SETTINGS, timer: null, now: at(0, 10) });
  assert.equal(p.tasks[day.id].blocks[0].start, at(1, 9));
  assert.equal(p.tasks[day.id].status, 'ok');
});
test('two devices ticking the same one off end up with one next task, not two', () => {
  const x = homework();
  const a = finishTask([x], 'hw', true, at(2, 9)).tasks;
  const b = finishTask([x], 'hw', true, at(2, 11)).tasks;
  assert.equal(a[1].id, b[1].id);
  const third = finishTask(a, a[1].id, true, at(8, 9)).tasks[2];
  assert.notEqual(third.id, a[1].id);
  assert.equal(third.deadline, at(16, 12));
});
test('un-ticking takes the untouched next one away again', () => {
  const r = finishTask([homework()], 'hw', true, at(2, 9));
  const back = finishTask(r.tasks, 'hw', false, at(2, 9, 1));
  assert.deepEqual(back.tasks.map((x) => x.id), ['hw']);
  assert.deepEqual(back.removed, [r.tasks[1].id]);
  assert.equal(back.tasks[0].done, false);
  assert.equal(finishTask(back.tasks, 'hw', true, at(2, 10)).tasks.length, 2); // and it comes back on a new tick
});
test('un-ticking leaves a next one you already worked on, and never makes a second', () => {
  const r = finishTask([homework()], 'hw', true, at(2, 9)).tasks;
  const worked = r.map((x) => (x.id === 'hw' ? x : { ...x, loggedSec: 600 }));
  const back = finishTask(worked, 'hw', false, at(3, 9));
  assert.equal(back.tasks.length, 2);
  assert.equal(finishTask(back.tasks, 'hw', true, at(3, 10)).tasks.length, 2);
});
test('the next one that comes back after an un-tick is not buried by the first removal', () => {
  const r = finishTask([homework()], 'hw', true, at(2, 9));
  const id = r.tasks[1].id;
  const again = finishTask(finishTask(r.tasks, 'hw', false, at(2, 9, 1)).tasks, 'hw', true, at(2, 9, 5)).tasks;
  const snap = makeSnapshot({ tasks: again, projects: [], settings: DEFAULT_SETTINGS, tombstones: { [id]: at(2, 9, 1) } }, at(2, 9, 6));
  const other = mergeSnapshot({ tasks: [], projects: [], settings: DEFAULT_SETTINGS, tombstones: {} }, snap);
  assert.ok(other.tasks.some((x) => x.id === id));
});
test('tasks that do not repeat just finish', () => {
  const r = finishTask([homework({ repeat: undefined })], 'hw', true, at(2, 9));
  assert.equal(r.tasks.length, 1);
  assert.deepEqual(r.removed, []);
});
test('steps: the next one, and how far along', () => {
  const x = homework({ steps: [{ id: 'a', title: 'Read', done: true }, { id: 'b', title: 'Write', done: false }, { id: 'c', title: 'Check', done: false }] });
  assert.equal(nextStep(x)!.title, 'Write');
  assert.deepEqual(stepsDone(x), [1, 3]);
  assert.equal(nextStep(homework()), undefined);
  assert.equal(stepsDone(homework()), null);
});
test('steps and repeats travel between devices', () => {
  const x = homework({ steps: [{ id: 'a', title: 'Lezen – hoofdstuk 4 ✓', done: true }], repeatDay: 13 });
  const snap = decodeSnapshot('x\n' + encodeSnapshot(makeSnapshot({ tasks: [x], projects: [], settings: DEFAULT_SETTINGS, tombstones: {} }, 5)))!;
  assert.deepEqual(byId(snap.tasks, 'hw'), x);
});
console.log(`${n} repeat tests passed`);
