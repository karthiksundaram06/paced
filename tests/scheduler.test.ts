// Run with: TZ=Europe/Amsterdam npx tsx tests/scheduler.test.ts
import assert from 'node:assert/strict';
import { buildPlan, freeIntervals, latestStart, MIN, HOUR, mergeIntervals } from '../src/scheduler';
import { DEFAULT_SETTINGS, type Project, type Settings, type Task } from '../src/types';

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log('✓', name);
  } catch (e) {
    console.error('✗', name);
    throw e;
  }
}

const at = (d: string) => new Date(d).getTime(); // local time (TZ env)
// Most tests check as-early-as-possible planning with no daily limit or lunch (those have their own tests in plan.test.ts).
const settings: Settings = { ...DEFAULT_SETTINGS, horizonDays: 7, spreadWork: false, dailyMaxMin: 0, lunchBreak: false };
let idc = 0;
const task = (over: Partial<Task>): Task => ({
  id: `t${++idc}`,
  title: 'Task',
  estimateMin: 60,
  loggedSec: 0,
  priority: 2,
  done: false,
  createdAt: idc,
  ...over,
});

// Wednesday 4 Nov 2026, 10:02
const now = at('2026-11-04T10:02:00');

test('merge overlapping intervals', () => {
  assert.deepEqual(mergeIntervals([{ start: 5, end: 8 }, { start: 1, end: 3 }, { start: 2, end: 6 }]), [{ start: 1, end: 8 }]);
});

test('free time respects working hours and busy events', () => {
  const busy = [{ start: at('2026-11-04T11:00:00'), end: at('2026-11-04T13:00:00') }];
  const free = freeIntervals(busy, settings, at('2026-11-04T10:05:00'), at('2026-11-05T00:00:00'));
  assert.deepEqual(free, [
    { start: at('2026-11-04T10:05:00'), end: at('2026-11-04T11:00:00') },
    { start: at('2026-11-04T13:00:00'), end: at('2026-11-04T22:00:00') },
  ]);
});

test('non-work days are skipped', () => {
  const s = { ...settings, workDays: [1, 2, 3, 4, 5] }; // Mon–Fri
  const free = freeIntervals([], s, at('2026-11-07T00:00:00'), at('2026-11-09T23:59:00')); // Sat–Mon
  assert.equal(free.length, 1);
  assert.equal(new Date(free[0].start).getDay(), 1);
});

test('single task is placed into the first free slot, split into chunks with breaks', () => {
  const t = task({ estimateMin: 150 });
  const plan = buildPlan({ tasks: [t], projects: [], busy: [], settings, timer: null, now });
  const tp = plan.tasks[t.id];
  assert.equal(tp.remainingMin, 150);
  assert.equal(tp.blocks.length, 2);
  assert.equal(tp.blocks[0].start, at('2026-11-04T10:05:00'));
  assert.equal((tp.blocks[0].end - tp.blocks[0].start) / MIN, 90);
  assert.equal(tp.blocks[1].start, tp.blocks[0].end + 10 * MIN);
  assert.equal(tp.projectedFinish, tp.blocks[1].end);
  assert.equal(tp.status, 'no-deadline');
  assert.ok(tp.suggestedDeadline! >= tp.projectedFinish! + HOUR);
});

test('no tiny leftover blocks: 100 min becomes 75 + 25', () => {
  const t = task({ estimateMin: 100 });
  const plan = buildPlan({ tasks: [t], projects: [], busy: [], settings, timer: null, now });
  assert.deepEqual(plan.tasks[t.id].blocks.map((b) => (b.end - b.start) / MIN), [75, 25]);
});

test('no 5-minute leftovers: 30 min that only half-fits a gap moves whole to the next slot', () => {
  const t = task({ estimateMin: 30 });
  const busy = [{ start: at('2026-11-04T10:30:00'), end: at('2026-11-04T12:00:00') }]; // 10:05–10:30 = 25 min gap
  const plan = buildPlan({ tasks: [t], projects: [], busy, settings, timer: null, now });
  assert.deepEqual(plan.tasks[t.id].blocks.map((b) => [b.start, (b.end - b.start) / MIN]), [[at('2026-11-04T12:00:00'), 30]]);
});

test('work is scheduled around calendar events', () => {
  const t = task({ estimateMin: 120 });
  const busy = [{ start: at('2026-11-04T10:30:00'), end: at('2026-11-04T16:00:00') }];
  const plan = buildPlan({ tasks: [t], projects: [], busy, settings, timer: null, now });
  const blocks = plan.tasks[t.id].blocks;
  // 10:05–10:30 is a 25 min gap: usable (= min chunk)
  assert.equal(blocks[0].start, at('2026-11-04T10:05:00'));
  assert.equal(blocks[0].end, at('2026-11-04T10:30:00'));
  assert.equal(blocks[1].start, at('2026-11-04T16:00:00'));
  for (const b of blocks) for (const x of busy) assert.ok(b.end <= x.start || b.start >= x.end);
});

test('earliest deadline goes first; status flags late work', () => {
  const later = task({ title: 'later', estimateMin: 60, deadline: at('2026-11-10T17:00:00') });
  const sooner = task({ title: 'sooner', estimateMin: 60, deadline: at('2026-11-04T12:00:00') });
  const huge = task({ title: 'huge', estimateMin: 600, deadline: at('2026-11-04T20:00:00') });
  const plan = buildPlan({ tasks: [later, sooner, huge], projects: [], busy: [], settings, timer: null, now });
  assert.equal(plan.blocks[0].taskId, sooner.id);
  assert.equal(plan.tasks[sooner.id].status, 'tight'); // finishes 11:05, due 12:00
  assert.equal(plan.tasks[huge.id].status, 'late'); // 10h of work, ~9h left today
  assert.equal(plan.tasks[later.id].status, 'ok');
  assert.ok(plan.tasks[later.id].slackMin! > 0);
});

test('timer progress reduces remaining time', () => {
  const t = task({ estimateMin: 60, loggedSec: 10 * 60 });
  const timer = { taskId: t.id, startedAt: now - 20 * MIN };
  const plan = buildPlan({ tasks: [t], projects: [], busy: [], settings, timer, now });
  assert.equal(plan.tasks[t.id].remainingMin, 30);
});

test('a running timer does not push urgent work aside', () => {
  const a = task({ estimateMin: 60, deadline: at('2026-11-05T12:00:00') });
  const b = task({ estimateMin: 60 });
  const plan = buildPlan({ tasks: [a, b], projects: [], busy: [], settings, timer: { taskId: b.id, startedAt: now }, now });
  assert.equal(plan.blocks[0].taskId, a.id);
});

test('task is tight when there is barely enough free time before its deadline', () => {
  // 100 min of work, deadline tomorrow 12:00; only 20:00–22:00 is free before it
  const t = task({ estimateMin: 100, deadline: at('2026-11-05T12:00:00') });
  const busy = [
    { start: at('2026-11-04T10:00:00'), end: at('2026-11-04T20:00:00') },
    { start: at('2026-11-05T09:00:00'), end: at('2026-11-05T12:00:00') },
  ];
  const plan = buildPlan({ tasks: [t], projects: [], busy, settings, timer: null, now });
  assert.equal(plan.tasks[t.id].startBy, at('2026-11-04T20:20:00'));
  assert.equal(plan.tasks[t.id].spareMin, 0); // last block ends 21:50, then a 10 min break
  assert.equal(plan.tasks[t.id].status, 'tight');
});

test('project deadline applies to its tasks and project totals add up', () => {
  const p: Project = { id: 'p1', name: 'Thesis', color: '#000', deadline: at('2026-11-06T17:00:00'), createdAt: 0 };
  const a = task({ projectId: 'p1', estimateMin: 120, loggedSec: 30 * 60 });
  const b = task({ projectId: 'p1', estimateMin: 60, done: true, doneAt: now - HOUR, loggedSec: 3600 });
  const plan = buildPlan({ tasks: [a, b], projects: [p], busy: [], settings, timer: null, now });
  assert.equal(plan.tasks[a.id].deadline, p.deadline);
  const pp = plan.projects.p1;
  assert.equal(pp.remainingMin, 90);
  assert.equal(pp.totalEstimateMin, 180);
  assert.equal(pp.loggedMin, 90);
  assert.equal(pp.openTasks, 1);
  assert.equal(pp.status, 'ok');
  assert.equal(pp.projectedFinish, plan.tasks[a.id].projectedFinish);
});

test('latest start walks back through free time', () => {
  const free = [
    { start: at('2026-11-04T10:00:00'), end: at('2026-11-04T12:00:00') },
    { start: at('2026-11-04T14:00:00'), end: at('2026-11-04T15:00:00') },
  ];
  assert.equal(latestStart(free, at('2026-11-04T15:00:00'), 90), at('2026-11-04T11:30:00'));
  assert.equal(latestStart(free, at('2026-11-04T15:00:00'), 500), undefined);
});

test('work that does not fit in the horizon is reported as unscheduled', () => {
  const t = task({ estimateMin: 100 * 60 });
  const plan = buildPlan({ tasks: [t], projects: [], busy: [], settings, timer: null, now });
  assert.equal(plan.tasks[t.id].status, 'unscheduled');
  assert.ok(plan.tasks[t.id].unscheduledMin > 0);
  assert.equal(plan.tasks[t.id].projectedFinish, undefined);
});

test('DST change week still produces 13h working days', () => {
  // Europe/Amsterdam DST ends 25 Oct 2026
  const free = freeIntervals([], settings, at('2026-10-24T00:00:00'), at('2026-10-27T00:00:00'));
  assert.equal(free.length, 3);
  for (const f of free) assert.equal((f.end - f.start) / HOUR, 13);
});

test('breaks count: 2h of work does not fit in a 2h gap', () => {
  const t = task({ estimateMin: 120, deadline: at('2026-11-05T12:00:00') });
  const busy = [
    { start: at('2026-11-04T10:00:00'), end: at('2026-11-04T20:00:00') },
    { start: at('2026-11-05T09:00:00'), end: at('2026-11-05T12:00:00') },
  ];
  const plan = buildPlan({ tasks: [t], projects: [], busy, settings, timer: null, now });
  assert.equal(plan.tasks[t.id].status, 'late');
});

test('blocks never overlap each other', () => {
  const ts = [task({ estimateMin: 200 }), task({ estimateMin: 45, deadline: now + 5 * HOUR }), task({ estimateMin: 300, priority: 1 })];
  const busy = [{ start: now + 2 * HOUR, end: now + 3 * HOUR }];
  const plan = buildPlan({ tasks: ts, projects: [], busy, settings, timer: null, now });
  for (let i = 1; i < plan.blocks.length; i++) assert.ok(plan.blocks[i].start >= plan.blocks[i - 1].end);
});

console.log(`\n${passed} tests passed`);

/* ---------- Shortcut bridge (web calendar connection) ---------- */
import { buildSyncEvents, deadlineOfEvent, leadLabel, looksAllDay, parseBusyText, parseIsoDate, parseShortcutReturn, shortcutDate, shortcutUrl } from '../src/shortcutBridge';

test('ISO dates from Shortcuts parse in every variant', () => {
  const expected = Date.UTC(2026, 10, 4, 12, 15); // 13:15 Amsterdam
  assert.equal(parseIsoDate('2026-11-04T13:15:00+01:00'), expected);
  assert.equal(parseIsoDate('2026-11-04T13:15:00+0100'), expected);
  assert.equal(parseIsoDate('2026-11-04T12:15:00Z'), expected);
  assert.equal(parseIsoDate('2026-11-04T13:15'), at('2026-11-04T13:15:00'));
  assert.equal(parseIsoDate('not a date'), null);
});

test('busy text from the shortcut is parsed, own events and junk skipped', () => {
  const text = [
    'PACED-BUSY',
    '2026-11-04T13:15:00+01:00|2026-11-04T15:00:00+01:00|Advanced Data Mining | lecture',
    '2026-11-04T18:00:00+01:00|2026-11-04T19:00:00+01:00|▶ Grade TA submissions',
    'garbage line',
    '',
  ].join('\n');
  const r = parseBusyText(text)!;
  assert.equal(r.busy.length, 1);
  assert.equal(r.busy[0].title, 'Advanced Data Mining | lecture');
  assert.equal(r.skipped, 1);
  assert.equal(parseBusyText('hello'), null);
  assert.deepEqual(parseBusyText('PACED-BUSY\n'), { busy: [], skipped: 0, duplicates: 0, deadlines: [], ownCopies: 0, version: 0 });
});

test('sync payload has blocks and deadlines in Shortcuts date format', () => {
  const t1 = task({ title: 'Essay', estimateMin: 60, deadline: at('2026-11-06T17:00:00') });
  const plan = buildPlan({ tasks: [t1], projects: [], busy: [], settings, timer: null, now });
  const ev = buildSyncEvents(plan, [t1], [], now);
  assert.deepEqual(ev[0], { t: '▶ Essay', s: '2026-11-04 10:05', e: '2026-11-04 11:05' });
  assert.deepEqual(ev[1], { t: '⚑ Due: Essay', s: '2026-11-06 17:00', e: '2026-11-06 17:10' });
  assert.equal(shortcutDate(at('2026-01-02T03:04:00')), '2026-01-02 03:04');
  const url = shortcutUrl(ev);
  assert.ok(url.startsWith('shortcuts://x-callback-url/run-shortcut?name=Paced%20Sync&input=text&text='));
  assert.deepEqual(JSON.parse(decodeURIComponent(url.split('&text=')[1])).events, ev);
  const withReturn = shortcutUrl(ev, 'https://x.io/paced/');
  assert.ok(withReturn.endsWith('&x-cancel=' + encodeURIComponent('https://x.io/paced/#sync=cancel')));
  assert.ok(!withReturn.includes('x-success'));
});

test('events come back from the shortcut in the URL, "+" offsets intact', () => {
  const busyText = 'PACED-BUSY\n2026-11-05T09:00:00+01:00|2026-11-05T12:00:00+01:00|Lecture & lab';
  // Shortcuts' URL Encode may or may not encode "+": both must work
  const encoded = encodeURIComponent(busyText);
  const loose = encoded.replace(/%2B/g, '+');
  for (const q of [`?sync=done&result=${encoded}`, `?sync=done&result=${loose}`]) {
    const r = parseShortcutReturn(q)!;
    assert.equal(r.status, 'done');
    const parsed = parseBusyText(r.result!)!;
    assert.equal(parsed.busy.length, 1);
    assert.equal(parsed.busy[0].start, Date.UTC(2026, 10, 5, 8, 0));
    assert.equal(parsed.busy[0].title, 'Lecture & lab');
  }
  assert.deepEqual(parseShortcutReturn('?sync=error&errorMessage=Calendar%20access%20denied'), {
    status: 'error',
    result: undefined,
    error: 'Calendar access denied',
  });
  const rawAmp = parseShortcutReturn('?sync=done&result=PACED-BUSY%0A2026-11-05T09:00:00+01:00|2026-11-05T10:00:00+01:00|Q&A session')!;
  assert.equal(parseBusyText(rawAmp.result!)!.busy[0].title, 'Q&A session');
  const viaHash = parseShortcutReturn('#sync=done&result=' + encodeURIComponent(busyText))!;
  assert.equal(parseBusyText(viaHash.result!)!.busy.length, 1);
  assert.equal(parseShortcutReturn(''), null);
  assert.equal(parseShortcutReturn('?utm=1'), null);
});

test('all-day events are recognised, normal ones are not', () => {
  assert.equal(looksAllDay({ start: at('2026-11-05T00:00:00'), end: at('2026-11-06T00:00:00') }), true);
  assert.equal(looksAllDay({ start: at('2026-11-05T00:00:00'), end: at('2026-11-08T00:00:00') }), true);
  assert.equal(looksAllDay({ start: at('2026-11-05T09:00:00'), end: at('2026-11-05T12:00:00') }), false);
  assert.equal(looksAllDay({ start: at('2026-11-05T00:00:00'), end: at('2026-11-05T08:00:00') }), false);
  assert.equal(looksAllDay({ start: at('2026-10-25T00:00:00'), end: at('2026-10-26T00:00:00') }), true); // 25h DST day
});

test('the same event in several calendars is shown once', () => {
  const line = '2026-11-06T11:00:00+01:00|2026-11-06T12:45:00+01:00|4343SNACSY - Social Network Analysis';
  const other = '2026-11-06T15:15:00+01:00|2026-11-06T17:00:00+01:00|4343QUALGY - Quantum Algorithms';
  const r = parseBusyText(['PACED-BUSY', line, line, line, line, line, line, other, other].join('\n'))!;
  assert.equal(r.busy.length, 2);
  assert.equal(r.duplicates, 6);
  // same time, different title: both kept
  const r2 = parseBusyText(['PACED-BUSY', line, line.replace('Social Network Analysis', 'TA shift')].join('\n'))!;
  assert.equal(r2.busy.length, 2);
});

test('a task whose deadline has passed is no longer planned, and does not push others back', () => {
  // The screenshot case: exams on the 11th and 14th still showing up on the 15th, ahead of the 17th.
  const sun = at('2026-11-15T08:34:00');
  const snacs = task({ title: 'snacs exam on 11th', deadline: at('2026-11-11T09:00:00'), estimateMin: 60 });
  const adm = task({ title: 'adv data mining exam on 14th', deadline: at('2026-11-14T09:00:00'), estimateMin: 60 });
  const idl = task({ title: 'idl exam on 17th', deadline: at('2026-11-17T09:00:00'), estimateMin: 60 });
  const plan = buildPlan({ tasks: [snacs, adm, idl], projects: [], busy: [], settings, timer: null, now: sun });
  assert.equal(plan.tasks[snacs.id].status, 'overdue');
  assert.equal(plan.tasks[adm.id].status, 'overdue');
  assert.equal(plan.tasks[snacs.id].blocks.length, 0);
  assert.ok(plan.blocks.every((b) => b.taskId === idl.id));
  assert.equal(plan.blocks[0].start, at('2026-11-15T09:00:00')); // idl gets the first free slot
});

test('early reminder: a ⏰ event before each deadline, never in the past, never counted as busy', () => {
  const sun = at('2026-11-15T08:34:00');
  const idl = task({ title: 'idl exam on 17th', deadline: at('2026-11-17T17:00:00') });
  const soon = task({ title: 'quiz', deadline: at('2026-11-15T09:00:00') }); // 1 h before is already past
  const plan = buildPlan({ tasks: [idl, soon], projects: [], busy: [], settings, timer: null, now: sun });
  const ev = buildSyncEvents(plan, [idl, soon], [], sun, false, 60);
  assert.deepEqual(ev.filter((e) => e.t.startsWith('⏰')), [{ t: '⏰ idl exam on 17th is due in 1 h', s: '2026-11-17 16:00', e: '2026-11-17 16:05' }]);
  assert.equal(ev.filter((e) => e.t.startsWith('⚑')).length, 2); // deadline events unchanged
  assert.deepEqual(buildSyncEvents(plan, [idl], [], sun, false, 0).map((e) => e.t), ['⚑ Due: idl exam on 17th']);
  assert.equal(buildSyncEvents(plan, [idl], [], sun, false, 1440).find((e) => e.t.startsWith('⏰'))!.t, '⏰ idl exam on 17th is due tomorrow');
  assert.equal(leadLabel(30), 'in 30 min');
  assert.equal(leadLabel(120), 'in 2 h');
  assert.equal(leadLabel(90), 'in 1 h 30 min');
  const parsed = parseBusyText('PACED-BUSY\n2026-11-17T16:00:00Z|2026-11-17T16:05:00Z|⏰ idl exam on 17th is due in 1 h\n');
  assert.deepEqual(parsed!.busy, []);
  assert.deepEqual(parsed!.deadlines, []);
});

test('deadline events: read back from both the new (starts at deadline) and old (15 min ending at it) layout', () => {
  const text = [
    'PACED-BUSY',
    '2026-11-17T09:00:00Z|2026-11-17T09:10:00Z|⚑ Due: idl exam on 17th',
    '2026-11-20T16:45:00Z|2026-11-20T17:00:00Z|⚑ Project due: Thesis',
  ].join('\n');
  assert.deepEqual(parseBusyText(text)!.deadlines, [
    { title: 'idl exam on 17th', deadline: Date.parse('2026-11-17T09:00:00Z'), project: false },
    { title: 'Thesis', deadline: Date.parse('2026-11-20T17:00:00Z'), project: true },
  ]);
  assert.equal(deadlineOfEvent(0, 10 * MIN), 0);
  assert.equal(deadlineOfEvent(0, 15 * MIN), 15 * MIN);
});

test('extra copies of Paced events are counted, and deadlines read back once', () => {
  const text = [
    'PACED-BUSY',
    '2026-12-10T09:00:00Z|2026-12-10T09:10:00Z|⚑ Due: snacs exam on 11th',
    '2026-12-10T09:00:00Z|2026-12-10T09:10:00Z|⚑ Due: snacs exam on 11th',
    '2026-12-10T08:00:00Z|2026-12-10T08:05:00Z|⏰ snacs exam on 11th is due in 1 h',
    '2026-12-10T08:00:00Z|2026-12-10T08:05:00Z|⏰ snacs exam on 11th is due in 1 h',
    '2026-12-10T08:00:00Z|2026-12-10T08:05:00Z|⏰ snacs exam on 11th is due in 1 h',
    '2026-12-10T12:00:00Z|2026-12-10T13:00:00Z|Lecture',
  ].join('\n');
  const p = parseBusyText(text)!;
  assert.equal(p.ownCopies, 3);
  assert.equal(p.deadlines.length, 1);
  assert.equal(p.busy.length, 1);
  assert.equal(parseBusyText('PACED-BUSY\n2026-12-10T09:00:00Z|2026-12-10T09:10:00Z|⚑ Due: x\n')!.ownCopies, 0);
});

test('Calendar gets only deadlines unless work blocks are switched on', () => {
  const sun = at('2026-11-15T08:34:00');
  const past = task({ title: 'snacs exam on 11th', deadline: at('2026-11-11T09:00:00') });
  const idl = task({ title: 'idl exam on 17th', deadline: at('2026-11-17T09:00:00') });
  const plan = buildPlan({ tasks: [past, idl], projects: [], busy: [], settings, timer: null, now: sun });
  const only = buildSyncEvents(plan, [past, idl], [], sun, false);
  assert.deepEqual(only, [{ t: '⚑ Due: idl exam on 17th', s: '2026-11-17 09:00', e: '2026-11-17 09:10' }]);
  const all = buildSyncEvents(plan, [past, idl], [], sun, true);
  assert.ok(all.some((e) => e.t === '▶ idl exam on 17th'));
  assert.ok(!all.some((e) => e.t.includes('snacs')));
});

test('a read-only sync sends no input, so the shortcut skips clearing the Paced calendar', () => {
  const url = shortcutUrl(null, 'https://x.github.io/paced/');
  assert.ok(!url.includes('input=') && !url.includes('&text='));
  assert.ok(url.includes('x-cancel='));
  assert.ok(shortcutUrl([], 'https://x.github.io/paced/').includes('&text='));
});

/* ---------- spreading work over the days before a deadline ---------- */
const spreadSettings: Settings = { ...settings, spreadWork: true };
const dayOf = (ms: number) => new Date(ms).toDateString();
const minutes = (b: { start: number; end: number }) => (b.end - b.start) / MIN;

test('spread: 3 h due in 6 days becomes 30 min on each day, ending the day before', () => {
  const t = task({ estimateMin: 180, deadline: at('2026-11-10T09:00:00') }); // Tue 09:00, now Wed 10:02
  const plan = buildPlan({ tasks: [t], projects: [], busy: [], settings: spreadSettings, timer: null, now });
  const tp = plan.tasks[t.id];
  assert.equal(tp.unscheduledMin, 0);
  assert.equal(tp.blocks.length, 6);
  assert.ok(tp.blocks.every((b) => minutes(b) === 30));
  assert.equal(new Set(tp.blocks.map((b) => dayOf(b.start))).size, 6);
  assert.equal(dayOf(tp.blocks[5].start), dayOf(at('2026-11-09T12:00:00'))); // Monday
  assert.equal(tp.status, 'ok'); // not "tight" just because it ends near the deadline
});

test('spread: the exam on the 17th gets an hour on each day before it', () => {
  const sun = at('2026-11-15T08:34:00');
  const idl = task({ title: 'idl exam on 17th', estimateMin: 120, deadline: at('2026-11-17T09:00:00') });
  const plan = buildPlan({ tasks: [idl], projects: [], busy: [], settings: spreadSettings, timer: null, now: sun });
  const bl = plan.tasks[idl.id].blocks;
  assert.deepEqual(bl.map((b) => [dayOf(b.start), minutes(b)]), [
    [dayOf(sun), 60],
    [dayOf(at('2026-11-16T12:00:00')), 60],
  ]);
});

test('spread: small tasks use fewer days, spaced out, never below the shortest block', () => {
  const t = task({ estimateMin: 60, deadline: at('2026-11-11T09:00:00') }); // 7 days with free time
  const plan = buildPlan({ tasks: [t], projects: [], busy: [], settings: spreadSettings, timer: null, now });
  const bl = plan.tasks[t.id].blocks;
  assert.deepEqual(bl.map(minutes), [30, 30]);
  assert.equal(dayOf(bl[1].start), dayOf(at('2026-11-10T12:00:00'))); // the last day before the deadline
  assert.notEqual(dayOf(bl[0].start), dayOf(now)); // not crammed into today
});

test('spread: a fully booked day is skipped, and two tasks never overlap', () => {
  const busy = [{ start: at('2026-11-05T00:00:00'), end: at('2026-11-06T00:00:00') }]; // Thursday full
  const a = task({ estimateMin: 120, deadline: at('2026-11-08T09:00:00') });
  const b = task({ estimateMin: 200, deadline: at('2026-11-09T09:00:00') });
  const plan = buildPlan({ tasks: [a, b], projects: [], busy, settings: spreadSettings, timer: null, now });
  assert.equal(plan.tasks[a.id].unscheduledMin, 0);
  assert.equal(plan.tasks[b.id].unscheduledMin, 0);
  assert.ok(plan.blocks.every((x) => dayOf(x.start) !== dayOf(at('2026-11-05T12:00:00'))));
  const sorted = [...plan.blocks].sort((x, y) => x.start - y.start);
  for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i].start >= sorted[i - 1].end, 'no overlap');
  assert.ok(plan.blocks.every((x) => minutes(x) >= spreadSettings.minChunkMin));
});

test('spread: a task due later today still goes today', () => {
  const t = task({ estimateMin: 90, deadline: at('2026-11-04T18:00:00') });
  const plan = buildPlan({ tasks: [t], projects: [], busy: [], settings: spreadSettings, timer: null, now });
  assert.equal(plan.tasks[t.id].blocks[0].start, at('2026-11-04T10:05:00'));
  assert.equal(plan.tasks[t.id].unscheduledMin, 0);
});

test('spread: if the days are too full for an even split, the rest still gets planned before the deadline', () => {
  // Only 30 min free on each of Wed–Fri before a Sat deadline; 90 min of work.
  const busy = [
    { start: at('2026-11-04T10:00:00'), end: at('2026-11-04T21:30:00') },
    { start: at('2026-11-05T09:00:00'), end: at('2026-11-05T21:30:00') },
    { start: at('2026-11-06T09:00:00'), end: at('2026-11-06T21:30:00') },
  ];
  const t = task({ estimateMin: 90, deadline: at('2026-11-07T08:00:00') });
  const plan = buildPlan({ tasks: [t], projects: [], busy, settings: spreadSettings, timer: null, now });
  assert.equal(plan.tasks[t.id].unscheduledMin, 0);
  assert.notEqual(plan.tasks[t.id].status, 'late');
});

console.log(`${passed} tests passed (incl. bridge)`);
