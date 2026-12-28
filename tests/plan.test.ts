// An honest plan: overruns, today's share, the daily limit, falling behind, forgotten timers.
// Run with: TZ=Europe/Amsterdam npx tsx tests/plan.test.ts
import assert from 'node:assert/strict';
import { dayKey, editTask, longSession, trackTime, withBase } from '../src/pace';
import { addDays, buildPlan, freeIntervals, HOUR, latestStart, loggedSecNow, MIN, startOfDay } from '../src/scheduler';
import { DEFAULT_SETTINGS, type BusyInterval, type Plan, type RunningTimer, type Settings, type Task } from '../src/types';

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
let c = 0;
const task = (over: Partial<Task>): Task => ({ id: `t${++c}`, title: 'Task', estimateMin: 60, loggedSec: 0, priority: 2, done: false, createdAt: MON + c, ...over });
const plan = (tasks: Task[], now: number, s: Partial<Settings> = {}, timer: RunningTimer | null = null, busy: BusyInterval[] = []): Plan =>
  buildPlan({ tasks, projects: [], busy, settings: { ...DEFAULT_SETTINGS, ...s }, timer, now });
const perDay = (p: Plan, id?: string) => {
  const m = new Map<number, number>();
  for (const b of p.blocks) if (!id || b.taskId === id) m.set(startOfDay(b.start), (m.get(startOfDay(b.start)) ?? 0) + (b.end - b.start) / MIN);
  return m;
};
const dayMin = (p: Plan, d: number, id?: string) => perDay(p, id).get(addDays(MON, d)) ?? 0;
const today = (min: number, d = 0) => ({ day: dayKey(at(d, 12)), sec: min * 60 });

/* ---- 1. over the estimate, not finished ---- */
test('a task that used up its estimate keeps getting time, first in line, and is not "on track"', () => {
  const report = task({ estimateMin: 180, loggedSec: 185 * 60, deadline: at(1, 17) });
  const other = task({ estimateMin: 300, deadline: at(4, 23) });
  const p = plan([other, report], at(0, 11, 5));
  const tp = p.tasks[report.id];
  assert.equal(tp.status, 'overrun');
  assert.equal(tp.overrun, true);
  assert.equal(tp.remainingMin, 45); // a quarter of the estimate, until you say how much longer
  assert.ok(tp.blocks.length > 0);
  assert.equal(p.blocks[0].taskId, report.id);
});
test('the guess for "how much longer" is 30 min to 2 h', () => {
  const small = task({ estimateMin: 30, loggedSec: 30 * 60 });
  const big = task({ estimateMin: 1200, loggedSec: 1200 * 60 });
  const p = plan([small, big], at(0, 9));
  assert.equal(p.tasks[small.id].remainingMin, 30);
  assert.equal(p.tasks[big.id].remainingMin, 120);
});
test('a finished task is never an overrun', () => {
  const x = task({ estimateMin: 60, loggedSec: 90 * 60, done: true, doneAt: at(0, 10) });
  assert.equal(plan([x], at(0, 12)).tasks[x.id].status, 'done');
});

/* ---- 2. today's share ---- */
test("once today's share is done, nothing more of it is planned today", () => {
  const x = task({ estimateMin: 180, loggedSec: 30 * 60, today: today(30), deadline: at(6, 9) });
  const p = plan([x], at(0, 9, 40));
  assert.equal(dayMin(p, 0), 0);
  assert.deepEqual([1, 2, 3, 4, 5].map((d) => dayMin(p, d)), [30, 30, 30, 30, 30]);
  assert.equal(p.tasks[x.id].shareDone, true);
});
test("part of today's share done: only the rest is planned today", () => {
  const x = task({ estimateMin: 180, loggedSec: 20 * 60, today: today(20), deadline: at(6, 9) });
  const p = plan([x], at(0, 9, 30));
  assert.equal(dayMin(p, 0), 10);
  assert.equal([0, 1, 2, 3, 4, 5].reduce((m, d) => m + dayMin(p, d), 0), 160);
});
test('time tracked yesterday does not count as today', () => {
  const x = task({ estimateMin: 180, loggedSec: 30 * 60, today: today(30, 0), deadline: at(6, 9) });
  assert.equal(dayMin(plan([x], at(1, 9)), 1), 30);
});
test("a running timer eats into today's share", () => {
  const x = task({ estimateMin: 180, deadline: at(6, 9) });
  const p = plan([x], at(0, 9, 30), {}, { taskId: x.id, startedAt: at(0, 9) });
  assert.equal(dayMin(p, 0), 0);
});
test("doing more than today's share is fine: the later days shrink", () => {
  const x = task({ estimateMin: 180, loggedSec: 80 * 60, today: today(80), deadline: at(6, 9) });
  const p = plan([x], at(0, 11));
  assert.equal(dayMin(p, 0), 0);
  assert.equal(p.tasks[x.id].unscheduledMin, 0);
  assert.equal(p.tasks[x.id].status, 'ok');
});
test('due tomorrow morning with only today left: more is still planned today after a session', () => {
  const x = task({ estimateMin: 180, loggedSec: 60 * 60, today: today(60), deadline: at(1, 9) });
  assert.equal(dayMin(plan([x], at(0, 11)), 0), 120);
});

test("today's share done but the other days are booked solid: it still gets planned today", () => {
  const busy = [1, 2, 3].map((d) => ({ start: at(d, 0), end: at(d, 23, 30) }));
  const x = task({ estimateMin: 180, loggedSec: 90 * 60, today: today(90), deadline: at(3, 23, 59) });
  const p = plan([x], at(0, 11), {}, null, busy);
  assert.equal(dayMin(p, 0), 90);
  assert.equal(p.tasks[x.id].shareDone, undefined);
});

/* ---- 3. a daily limit and lunch ---- */
const pile = (k: number) => Array.from({ length: k }, () => task({ estimateMin: 300, deadline: at(6, 17) }));
test('no day is planned above the daily limit when the work fits under it', () => {
  const p = plan(pile(6), at(0, 9)); // 30 h in 7 days of 5 h
  for (const [, m] of perDay(p)) assert.ok(m <= 300, `${m} min`);
  for (const tp of Object.values(p.tasks)) assert.notEqual(tp.status, 'late');
});
test('60 h in a week is not "on track": what goes over the limit is at risk', () => {
  const ts = pile(12);
  const p = plan(ts, at(0, 9));
  const late = ts.filter((x) => p.tasks[x.id].status === 'late');
  assert.ok(late.length >= 4, `${late.length} at risk`);
  assert.ok(late.every((x) => (p.tasks[x.id].overLimitMin ?? 0) > 60));
  assert.ok(ts.length - late.length >= 6, 'the first ones still fit');
});
test('work above the limit is shared over the days, not piled on the first', () => {
  const p = plan(pile(9), at(0, 9)); // 45 h, 10 h too much
  const loads = [0, 1, 2, 3, 4, 5].map((d) => dayMin(p, d));
  assert.ok(Math.max(...loads) - Math.min(...loads) <= 120, loads.join(','));
});
test('time already worked today counts towards the limit, finished tasks too', () => {
  const done = task({ estimateMin: 240, loggedSec: 240 * 60, today: today(240), done: true, doneAt: at(0, 13) });
  const open = task({ estimateMin: 300 }); // no deadline: as early as possible
  assert.equal(dayMin(plan([done, open], at(0, 14)), 0), 60);
});
test('limit off (0): the day fills up as before', () => {
  const x = task({ estimateMin: 600 });
  assert.ok(dayMin(plan([x], at(0, 9), { dailyMaxMin: 0, lunchBreak: false }), 0) > 500);
});
test('blocks shortened by the limit leave no crumbs', () => {
  const xs = [task({ estimateMin: 260 }), task({ estimateMin: 60 }), task({ estimateMin: 50 })];
  const p = plan(xs, at(0, 9));
  for (const b of p.blocks) assert.ok((b.end - b.start) / MIN >= 25, `${(b.end - b.start) / MIN} min block`);
});
test('lunch stays free', () => {
  const p = plan([task({ estimateMin: 280 })], at(0, 9));
  for (const b of p.blocks) assert.ok(b.end <= at(0, 12, 30) || b.start >= at(0, 13, 15) || startOfDay(b.start) !== MON);
  const free = freeIntervals([], { ...DEFAULT_SETTINGS }, at(0, 9), at(1, 0));
  assert.deepEqual(free, [
    { start: at(0, 9), end: at(0, 12, 30) },
    { start: at(0, 13, 15), end: at(0, 22) },
  ]);
});
test('free time ahead counts only what the daily limit allows', () => {
  assert.equal(plan([], at(0, 9)).freeMinInHorizon, 28 * 300);
});
test('latest start respects the daily limit', () => {
  const free = [0, 1, 2].map((d) => ({ start: at(d, 9), end: at(d, 22) }));
  assert.equal(latestStart(free, at(2, 22), 600, 300), at(1, 17));
  assert.equal(latestStart(free, at(2, 22), 600), at(2, 12));
});

/* ---- 4. falling behind ---- */
const essay = (over: Partial<Task> = {}) => task({ estimateMin: 600, deadline: at(6, 17), base: { at: at(0, 9), min: 0 }, ...over });
test('nothing done on a 10 h essay: Paced says so within two days, not on the last one', () => {
  const x = essay();
  assert.equal(plan([x], at(0, 9)).tasks[x.id].status, 'ok');
  assert.equal(plan([x], at(1, 9)).tasks[x.id].status, 'ok'); // one missed day is easy to make up
  const wed = plan([x], at(2, 9)).tasks[x.id];
  assert.equal(wed.status, 'behind');
  assert.ok(wed.behindMin! > 150 && wed.behindMin! < 200, String(wed.behindMin));
  assert.equal(wed.perDayMin, 120); // 10 h over Wed to Sun
});
test('keeping pace is not behind, and catching up clears it', () => {
  const steady = essay({ loggedSec: 172 * 60 });
  assert.equal(plan([steady], at(2, 9)).tasks[steady.id].status, 'ok');
  const caught = essay({ loggedSec: 200 * 60, today: today(200, 2) });
  assert.equal(plan([caught], at(2, 14)).tasks[caught.id].status, 'ok');
});
test('small tasks that were never meant to start yet are not behind', () => {
  const x = task({ estimateMin: 45, deadline: at(6, 17), base: { at: at(0, 9), min: 0 } });
  for (const d of [1, 2, 3, 4]) assert.equal(plan([x], at(d, 9)).tasks[x.id].status, 'ok', `day ${d}`);
});
test('tasks from before this version (no baseline) are not suddenly behind', () => {
  const x = task({ estimateMin: 600, deadline: at(6, 17), createdAt: at(-20, 9) });
  assert.equal(plan([x], at(1, 9)).tasks[x.id].status, 'ok');
  const [b] = withBase([x], at(1, 9));
  assert.deepEqual(b.base, { at: at(1, 9), min: 0 });
  assert.equal(b.updatedAt, x.updatedAt); // not an edit, so it never wins over another device
  assert.equal(withBase([b], at(3, 9))[0], b);
});
test('spreading off: no pace to fall behind', () => {
  const x = essay();
  assert.notEqual(plan([x], at(2, 9), { spreadWork: false }).tasks[x.id].status, 'behind');
});
test('changing the estimate or deadline starts the pace afresh; other edits leave it', () => {
  const x = essay({ loggedSec: 60 * 60 });
  assert.deepEqual(editTask(x, { estimateMin: 700 }, at(2, 9)).base, { at: at(2, 9), min: 60 });
  assert.deepEqual(editTask(x, { deadline: at(9, 9) }, at(2, 9)).base, { at: at(2, 9), min: 60 });
  assert.deepEqual(editTask(x, { title: 'New', estimateMin: 600 }, at(2, 9)).base, x.base);
});

/* ---- 5. a forgotten timer ---- */
test('a timer left running overnight counts as 3 h until you say otherwise', () => {
  const x = task({ estimateMin: 480, deadline: at(5, 17) });
  const timer = { taskId: x.id, startedAt: at(0, 14) };
  assert.equal(loggedSecNow(x, timer, at(1, 9)), 3 * 3600);
  assert.equal(longSession(timer, at(1, 9)), true);
  assert.equal(longSession(timer, at(0, 16, 59)), false);
  assert.equal(plan([x], at(1, 9), {}, timer).tasks[x.id].remainingMin, 300);
});
test('"it was all work" counts the whole session, and asks again after 3 more hours', () => {
  const x = task({ estimateMin: 480 });
  const timer = { taskId: x.id, startedAt: at(0, 9), okSec: 4 * 3600 };
  assert.equal(loggedSecNow(x, timer, at(0, 13)), 4 * 3600);
  assert.equal(longSession(timer, at(0, 15)), false);
  assert.equal(longSession(timer, at(0, 16)), true);
});
test('tracked time is added to the total and to today, only the part since midnight', () => {
  const x = task({ loggedSec: 600 });
  const same = trackTime(x, 1800, at(0, 11));
  assert.equal(same.loggedSec, 2400);
  assert.deepEqual(same.today, { day: dayKey(at(0, 11)), sec: 1800 });
  const more = trackTime(same, 600, at(0, 12));
  assert.equal(more.today!.sec, 2400);
  const night = trackTime(x, 3600, at(1, 0, 20)); // 23:20 – 00:20
  assert.equal(night.loggedSec, 4200);
  assert.deepEqual(night.today, { day: dayKey(at(1, 1)), sec: 1200 });
  const less = trackTime(same, -3600, at(0, 12)); // taking time off never goes below zero
  assert.equal(less.loggedSec, 0);
  assert.equal(less.today!.sec, 0);
});

console.log(`${n} plan tests passed`);
