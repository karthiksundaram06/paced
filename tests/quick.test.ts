// Typing a whole task in one line, and "Not now".
// Run with: TZ=Europe/Amsterdam npx tsx tests/quick.test.ts
import assert from 'node:assert/strict';
import { putOffChoices } from '../src/pace';
import { parseQuick } from '../src/quickAdd';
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
const now = at(0, 11, 5);
const q = (s: string, t = now) => {
  const r = parseQuick(s, t);
  return [r.title, r.deadline, r.estimateMin];
};

test('name, day, time and length', () => assert.deepEqual(q('ADM report Fri 17:00 3h'), ['ADM report', at(4, 17), 180]));
test('any order at the end', () => {
  assert.deepEqual(q('ADM report 3h Fri 17:00'), ['ADM report', at(4, 17), 180]);
  assert.deepEqual(q('ADM report 17:00 fri 3h'), ['ADM report', at(4, 17), 180]);
});
test('day without a time means 17:00, like the deadline shortcuts', () => assert.deepEqual(q('Essay friday'), ['Essay', at(4, 17), undefined]));
test('filler words go too', () => {
  assert.deepEqual(q('Essay due on Friday at 9am, 2 hours'), ['Essay', at(4, 9), 120]);
  assert.deepEqual(q('Essay - by tomorrow 23:59'), ['Essay', at(1, 23, 59), undefined]);
  assert.deepEqual(q('Essay next friday'), ['Essay', at(4, 17), undefined]);
});
test('lengths', () => {
  for (const [s, m] of [['45m', 45], ['45 min', 45], ['1.5h', 90], ['1,5h', 90], ['1h30', 90], ['1h 30m', 90], ['2 hrs', 120], ['90 minutes', 90], ['1h30m', 90]] as const) assert.deepEqual(q(`Reading ${s}`), ['Reading', undefined, m], s);
});
test('days', () => {
  assert.equal(q('x today 18:00')[1], at(0, 18));
  assert.equal(q('x tonight')[1], at(0, 23));
  assert.equal(q('x tmr')[1], at(1, 17));
  assert.equal(q('x in 3 days')[1], at(3, 17));
  assert.equal(q('x in 2 weeks')[1], at(14, 17));
  assert.equal(q('x mon')[1], at(0, 17)); // today, still ahead
  assert.equal(q('x mon 9:00')[1], at(7, 9)); // this morning is gone: next Monday
});
test('dates, day first as in Europe, rolling into next year', () => {
  assert.equal(q('x 15 jan')[1], at(4, 17));
  assert.equal(q('x jan 15 12:00')[1], at(4, 12));
  assert.equal(q('x 15th January')[1], at(4, 17));
  assert.equal(q('x 15/1')[1], at(4, 17));
  assert.equal(q('x 5 jan')[1], new Date(2028, 0, 5, 17).getTime());
  assert.equal(q('x 2027-01-15')[1], at(4, 17));
  assert.deepEqual(q('x 31/2'), ['x 31/2', undefined, undefined]);
});
test('only a time: today, or tomorrow when it has passed', () => {
  assert.equal(q('x 17:00')[1], at(0, 17));
  assert.equal(q('x 5pm')[1], at(0, 17));
  assert.equal(q('x 9:30')[1], at(1, 9, 30));
});
test('words in the middle of a name are left alone', () => {
  for (const s of ['Read Friday paper', 'Buy sun cream', 'Assignment 3', 'Watch 2h lecture', 'Chapter 5', 'Monday Blues essay', 'May report', 'Mon']) assert.deepEqual(q(s), [s, undefined, undefined], s);
});
test('a name is never eaten completely', () => {
  assert.deepEqual(q('Friday 17:00'), ['Friday 17:00', undefined, undefined]);
  assert.deepEqual(q(''), ['', undefined, undefined]);
});

/* ---- Not now ---- */
const task = (over: Partial<Task>): Task => ({ id: 'a', title: 'Task', estimateMin: 60, loggedSec: 0, priority: 2, done: false, createdAt: 1, ...over });
const plan = (tasks: Task[], t = now) => buildPlan({ tasks, projects: [], busy: [], settings: DEFAULT_SETTINGS, timer: null, now: t });

test('a task put off until 15:00 is not planned before that, and the next one takes its place', () => {
  const p = plan([task({ id: 'a', deadline: at(0, 22), notBefore: at(0, 15) }), task({ id: 'b' })]);
  assert.equal(p.tasks.a.blocks[0].start, at(0, 15));
  assert.equal(p.blocks[0].taskId, 'b');
});
test('put off until tomorrow: today has none of it, the rest still fits', () => {
  const p = plan([task({ estimateMin: 180, deadline: at(4, 9), notBefore: startOfDay(at(1, 0)) })]);
  assert.ok(p.tasks.a.blocks.every((b) => b.start >= at(1, 0)));
  assert.equal(p.tasks.a.unscheduledMin, 0);
});
test('putting it off too long shows', () => {
  const p = plan([task({ estimateMin: 180, deadline: at(1, 11), notBefore: at(1, 0) })]);
  assert.equal(p.tasks.a.status, 'late');
});
test('a date that has passed changes nothing', () => {
  const x = { estimateMin: 90, deadline: at(3, 9) };
  assert.deepEqual(plan([task({ ...x, notBefore: at(-1, 9) })]).blocks, plan([task(x)]).blocks);
});
test('blocks never overlap when several tasks are put off to odd times', () => {
  const xs = Array.from({ length: 6 }, (_, i) => task({ id: `t${i}`, estimateMin: 50 + i * 10, notBefore: at(0, 12 + i, i * 7) }));
  const bl = plan(xs).blocks;
  for (let i = 1; i < bl.length; i++) assert.ok(bl[i].start >= bl[i - 1].end);
});
test('the choices: later today, this evening, tomorrow; never past the deadline or the end of the day', () => {
  const s = DEFAULT_SETTINGS;
  assert.deepEqual(putOffChoices(now, s, at(4, 17)).map((c) => [c.label, c.until]), [
    ['In 2 hours', at(0, 13, 5)],
    ['This evening', at(0, 19)],
    ['Tomorrow', at(1, 9)],
  ]);
  assert.deepEqual(putOffChoices(now, s, at(0, 18)).map((c) => c.label), ['In 2 hours']);
  assert.deepEqual(putOffChoices(at(0, 21), s).map((c) => c.label), ['Tomorrow']);
  assert.deepEqual(putOffChoices(at(0, 18, 30), s).map((c) => c.label), ['In 2 hours', 'Tomorrow']);
});
console.log(`${n} quick tests passed`);
