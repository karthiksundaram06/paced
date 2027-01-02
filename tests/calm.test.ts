// The countdown in words (Settings → Appearance → Countdown).
// Run with: TZ=Europe/Amsterdam npx tsx tests/calm.test.ts
import assert from 'node:assert/strict';
import { calmWords, countdownMode, dueWord, modeSettings } from '../src/calm';
import { addDays, buildPlan, HOUR, MIN } from '../src/scheduler';
import { DEFAULT_SETTINGS, type Task, type TaskPlan } from '../src/types';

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

test('seconds, minutes or words, and back', () => {
  assert.equal(countdownMode(DEFAULT_SETTINGS), 'seconds');
  for (const m of ['seconds', 'minutes', 'words'] as const) assert.equal(countdownMode(modeSettings(m)), m);
  assert.equal(countdownMode({ showSeconds: false }), 'minutes'); // what it was before words existed
  assert.equal(countdownMode({ showSeconds: true, calm: true }), 'seconds'); // switched on again on a device that doesn't know words
});
test('roughly when, for lists', () => {
  const say = (t: number) => dueWord(t, now);
  assert.deepEqual(
    [say(now - MIN), say(at(0, 23)), say(at(1, 0, 1)), say(at(2, 9)), say(at(6, 23)), say(at(7, 9)), say(at(13, 23)), say(at(14, 9))],
    ['Passed', 'Today', 'Tomorrow', 'This week', 'This week', 'Next week', 'Next week', 'Later']
  );
  assert.equal(dueWord(at(8, 9), at(6, 20)), 'Next week'); // on a Sunday, Tuesday is next week
  assert.equal(dueWord(at(7, 9), at(6, 20)), 'Tomorrow');
});

const tp = (over: Partial<TaskPlan>): TaskPlan => ({ taskId: 'a', remainingMin: 120, blocks: [{ taskId: 'a', start: at(1, 9), end: at(1, 10) }], deadline: at(4, 17), startBy: at(4, 9), unscheduledMin: 0, status: 'ok', ...over });
test('what to do about it, for the main card', () => {
  assert.deepEqual(calmWords(tp({}), now), ['Enough time', 'Start by Friday 09:00.']);
  assert.deepEqual(calmWords(tp({ status: 'tight' }), now), ['Start tomorrow', 'Then you’ll make it.']);
  assert.deepEqual(calmWords(tp({ status: 'behind', perDayMin: 70 }), now), ['Start tomorrow', '1h 10m a day gets it done.']);
  for (const status of ['late', 'unscheduled'] as const) assert.deepEqual(calmWords(tp({ status }), now), ['Do this one first', 'A smaller version is fine.']);
  assert.deepEqual(calmWords(tp({ status: 'overdue', deadline: at(0, 9) }), now), ['The time has passed', 'Hand it in anyway, or give it a new date.']);
});
test('a used-up estimate: it depends on the time that is left', () => {
  assert.deepEqual(calmWords(tp({ status: 'overrun' }), now), ['Enough time', 'Start by Friday 09:00.']);
  assert.deepEqual(calmWords(tp({ status: 'overrun', startBy: undefined }), now)[0], 'Do this one first');
});
test('when to start', () => {
  const start = (ms: number) => calmWords(tp({ status: 'tight', blocks: [{ taskId: 'a', start: ms, end: ms + HOUR }] }), now)[0];
  assert.deepEqual([start(now), start(at(0, 16)), start(at(1, 9)), start(at(3, 9))], ['Start now', 'Start today', 'Start tomorrow', 'Start on Thursday']);
  assert.equal(calmWords(tp({ status: 'tight', blocks: [] }), now)[0], 'Do this one first');
});
test('with real plans, from plenty of time to too late', () => {
  const task: Task = { id: 'a', title: 'ADM', estimateMin: 180, loggedSec: 0, priority: 2, done: false, createdAt: at(-3, 9), deadline: at(4, 17) };
  const say = (t: number) => calmWords(buildPlan({ tasks: [task], projects: [], busy: [], settings: DEFAULT_SETTINGS, timer: null, now: t }).tasks.a, t)[0];
  assert.deepEqual([say(at(0, 11)), say(at(4, 15)), say(at(4, 18))], ['Enough time', 'Do this one first', 'The time has passed']);
});
console.log(`${n} calm tests passed`);
