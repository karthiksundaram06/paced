// Repeating tasks and steps.
// Run with: TZ=Europe/Amsterdam npx tsx tests/repeat.test.ts
import assert from 'node:assert/strict';
import { decodeSnapshot, encodeSnapshot, makeSnapshot, mergeSnapshot } from '../src/backup';
import { comingDates, finishTask, moveToRule, nextDeadline, nextStep, ruleOf, ruleText, saveRule, stepsDone } from '../src/repeat';
import { addDays, buildPlan, HOUR, MIN, startOfDay } from '../src/scheduler';
import { DEFAULT_SETTINGS, type RepeatRule, type Task } from '../src/types';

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

/* ---------- repeats of your own making ---------- */
const custom = (rule: RepeatRule, over: Partial<Task> = {}): Task => homework({ ...saveRule(rule, over.deadline ?? at(2, 12)), ...over });
const next = (task: Task, now: number) => finishTask([task], task.id, true, now).tasks[1];
const TUE_THU: RepeatRule = { every: 1, unit: 'week', days: [2, 4] };

test('on the weekdays you choose', () => {
  assert.equal(nextDeadline(at(1, 18), TUE_THU, at(1, 9)), at(3, 18)); // Tuesday → Thursday
  assert.equal(nextDeadline(at(3, 18), TUE_THU, at(3, 9)), at(8, 18)); // Thursday → Tuesday
  assert.equal(nextDeadline(at(1, 18), TUE_THU, at(9, 9)), at(10, 18)); // a week late: the next one ahead
});
test('every 2 weeks on Monday and Wednesday counts whole weeks', () => {
  const rule: RepeatRule = { every: 2, unit: 'week', days: [3, 1] };
  assert.deepEqual(comingDates(at(0, 9), rule, 4), [at(2, 9), at(14, 9), at(16, 9), at(28, 9)]);
});
test('every 3 days', () => {
  assert.equal(nextDeadline(at(0, 9), { every: 3, unit: 'day' }, at(0, 8)), at(3, 9));
  assert.equal(nextDeadline(at(0, 9), { every: 3, unit: 'day' }, at(7, 8)), at(9, 9));
});
test('every 3 months, and every year, keep the 31st and the 29th of February', () => {
  const quarter: RepeatRule = { every: 3, unit: 'month' };
  const apr = nextDeadline(local(2027, 1, 31), quarter, local(2027, 1, 30), 31);
  assert.equal(apr, local(2027, 4, 30));
  assert.equal(nextDeadline(apr, quarter, local(2027, 4, 29), 31), local(2027, 7, 31));
  let d = local(2028, 2, 29);
  const seen = [2029, 2030, 2031, 2032].map(() => (d = nextDeadline(d, { every: 1, unit: 'year' }, d, 29)));
  assert.deepEqual(seen, [local(2029, 2, 28), local(2030, 2, 28), local(2031, 2, 28), local(2032, 2, 29)]);
  // and a whole series remembers the day by itself
  let round = custom(quarter, { deadline: local(2027, 1, 31) });
  const days = [0, 1, 2].map(() => new Date((round = next(round, round.deadline! - HOUR)).deadline!).getDate());
  assert.deepEqual(days, [30, 31, 31]);
});
test('counted from the day you finish it', () => {
  const plants: RepeatRule = { every: 3, unit: 'day', fromDone: true };
  assert.equal(nextDeadline(at(2, 12), plants, at(0, 10)), at(3, 12)); // done early, on Monday
  assert.equal(nextDeadline(at(2, 12), plants, at(4, 20)), at(7, 12)); // done late, on Friday
});
test('counted from finishing: two devices on different days still make one next task, and the series never stops', () => {
  const daily = custom({ every: 1, unit: 'day', fromDone: true }, { deadline: at(4, 12) });
  assert.equal(next(daily, at(0, 10)).id, next(daily, at(1, 10)).id);
  let tasks = [daily];
  for (let day = 0; day < 9; day++) tasks = finishTask(tasks, tasks.find((x) => !x.done)!.id, true, at(day, 10)).tasks;
  assert.equal(tasks.length, 10);
  assert.equal(tasks.filter((x) => !x.done).length, 1);
});
test('the next round keeps the rule', () => {
  const n1 = next(custom(TUE_THU, { deadline: at(1, 18) }), at(1, 10));
  assert.deepEqual(n1.rule, TUE_THU);
  assert.equal(next(n1, at(3, 10)).deadline, at(8, 18));
});
test('a rule that is one of the simple ones is saved as that', () => {
  const simple = (rule: RepeatRule) => saveRule(rule, at(2, 12)); // a Wednesday
  assert.deepEqual(simple({ every: 1, unit: 'week', days: [3] }), { repeat: 'week', rule: undefined });
  assert.deepEqual(simple({ every: 2, unit: 'week', days: [3] }), { repeat: '2weeks', rule: undefined });
  assert.deepEqual(simple({ every: 1, unit: 'week', days: [5, 4, 3, 2, 1] }), { repeat: 'weekday', rule: undefined });
  assert.deepEqual(simple({ every: 1, unit: 'week', days: [0, 1, 2, 3, 4, 5, 6] }), { repeat: 'day', rule: undefined });
  assert.deepEqual(simple({ every: 1, unit: 'day' }), { repeat: 'day', rule: undefined });
  assert.deepEqual(simple({ every: 1, unit: 'month' }), { repeat: 'month', rule: undefined });
  assert.deepEqual(simple({ every: 1, unit: 'week', days: [5] }).rule, { every: 1, unit: 'week', days: [5] }); // another weekday than the deadline
});
test('a Paced without custom repeats falls back to the nearest simple one', () => {
  const near = (rule: RepeatRule) => saveRule(rule, at(2, 12)).repeat;
  assert.deepEqual(
    [near(TUE_THU), near({ every: 3, unit: 'day' }), near({ every: 10, unit: 'day' }), near({ every: 3, unit: 'week' }), near({ every: 1, unit: 'year' })],
    ['week', 'day', 'week', '2weeks', 'month']
  );
});
test('changed there, or damaged: the simple choice counts, not the old rule', () => {
  assert.deepEqual(ruleOf({ repeat: 'week', rule: TUE_THU }), TUE_THU);
  assert.deepEqual(ruleOf({ repeat: 'month', rule: TUE_THU }), { every: 1, unit: 'month' });
  assert.equal(ruleOf({ rule: TUE_THU }), undefined);
  for (const bad of [{ every: 0, unit: 'week', days: [2] }, { every: 1, unit: 'week', days: [] }, { every: 1, unit: 'week', days: [9] }, { every: 1.5, unit: 'week' }, { every: 1, unit: 'moon' }, null])
    assert.deepEqual(ruleOf({ repeat: 'week', rule: bad as unknown as RepeatRule }), { every: 1, unit: 'week' });
});
test('when the next round may be planned', () => {
  const opens = (rule: RepeatRule, deadline: number) => next(custom(rule, { deadline }), deadline - HOUR).notBefore;
  assert.equal(opens(TUE_THU, at(1, 18)), at(3, 0)); // on its own day
  assert.equal(opens(TUE_THU, at(1, 10)), at(2, 0)); // due in the morning: the day before too
  assert.equal(opens({ every: 3, unit: 'day' }, at(1, 18)), at(4, 0));
  assert.equal(opens({ every: 3, unit: 'week', days: [2] }, at(1, 18)), at(1, 18)); // from when this one was due
  assert.equal(opens({ every: 10, unit: 'day', fromDone: true }, at(1, 18)), at(11, 0)); // plants: not before their day
  assert.equal(opens({ every: 1, unit: 'year' }, local(2027, 3, 10)), addDays(local(2028, 3, 10, 0), -31)); // a month before
});
test('something for next year is not at risk, it just waits', () => {
  const passport = next(custom({ every: 1, unit: 'year' }, { deadline: at(2, 12), estimateMin: 600 }), at(0, 9));
  const plan = (now: number) => buildPlan({ tasks: [passport], projects: [], busy: [], settings: DEFAULT_SETTINGS, timer: null, now }).tasks[passport.id];
  assert.deepEqual([plan(at(0, 9)).status, plan(at(0, 9)).blocks.length, plan(at(0, 9)).unscheduledMin, plan(at(0, 9)).waiting], ['ok', 0, 0, true]);
  for (let day = 300; day < 360; day++) {
    const tp = plan(at(day, 9));
    // Untouched for a week after its month began, it does fall behind. It never looks too late.
    assert.ok(tp.status === 'ok' || (day > 345 && tp.status === 'behind'), `day ${day}: ${tp.status}`);
  }
  assert.ok(plan(at(340, 9)).blocks.length > 0);
});
test('said in words', () => {
  const say = (rule: RepeatRule) => ruleText(rule, at(1, 18)); // Tuesday 12 January
  assert.equal(say(TUE_THU), 'Every Tuesday and Thursday');
  assert.equal(say({ every: 1, unit: 'week', days: [0, 6, 3] }), 'Every Wednesday, Saturday and Sunday');
  assert.equal(say({ every: 1, unit: 'week', days: [1, 2, 3, 4, 5] }), 'Every weekday');
  assert.equal(say({ every: 2, unit: 'week', days: [2] }), 'Every 2 weeks on Tuesday');
  assert.equal(say({ every: 2, unit: 'week', days: [1, 2, 3, 4, 5] }), 'Every 2 weeks on weekdays');
  assert.equal(say({ every: 1, unit: 'week', days: [0, 1, 2, 3, 4, 5, 6] }), 'Every day');
  assert.equal(say({ every: 1, unit: 'day' }), 'Every day');
  assert.equal(say({ every: 3, unit: 'day' }), 'Every 3 days');
  assert.equal(say({ every: 3, unit: 'day', fromDone: true }), '3 days after you finish it');
  assert.equal(say({ every: 1, unit: 'day', fromDone: true }), '1 day after you finish it');
  assert.equal(say({ every: 1, unit: 'month' }), 'Every month on the 12th');
  assert.equal(say({ every: 6, unit: 'month' }), 'Every 6 months on the 12th');
  assert.equal(say({ every: 1, unit: 'year' }), 'Every year on 12 January');
  assert.deepEqual([1, 2, 3, 11, 12, 13, 21, 22, 23, 31].map((d) => ruleText({ every: 1, unit: 'month' }, local(2027, 1, d)).split(' ').pop()), ['1st', '2nd', '3rd', '11th', '12th', '13th', '21st', '22nd', '23rd', '31st']);
});
test('a deadline on a day you did not choose moves to the first one you did', () => {
  assert.equal(moveToRule(at(6, 17), TUE_THU), at(8, 17)); // Sunday → Tuesday
  assert.equal(moveToRule(at(3, 17), TUE_THU), at(3, 17)); // a Thursday stays
  assert.equal(moveToRule(at(6, 17), { every: 3, unit: 'day' }), at(6, 17));
});
console.log(`${n} repeat tests passed`);
