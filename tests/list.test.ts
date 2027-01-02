// Pasting a whole list: every line becomes a task.
// Run with: TZ=Europe/Amsterdam npx tsx tests/list.test.ts
import assert from 'node:assert/strict';
import { cutLine, parseList } from '../src/listAdd';
import { addDays, HOUR, MIN } from '../src/scheduler';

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
const names = (text: string) => parseList(text, now).map((x) => x.title);

test('each line is a task, with the day, time and length it has', () => {
  const text = 'ADM report Fri 17:00 3h\n- Read chapter 4 tomorrow 45m\n• Email supervisor today 15m\n2. IDL lab report 20 Jan 23:59 5h\nBuy printer paper';
  assert.deepEqual(
    parseList(text, now).map((x) => [x.title, x.deadline, x.estimateMin]),
    [
      ['ADM report', at(4, 17), 180],
      ['Read chapter 4', at(1, 17), 45],
      ['Email supervisor', at(0, 17), 15],
      ['IDL lab report', at(9, 23, 59), 300],
      ['Buy printer paper', undefined, undefined],
    ]
  );
});
test('bullets and numbers go, numbers that belong to the name stay', () => {
  assert.deepEqual(names('* One\n– Two\n1) Three\n(4) Four\n\t◦ Five\n- 2. Six'), ['One', 'Two', 'Three', 'Four', 'Five', 'Six']);
  assert.deepEqual(names('2 pages of notes\n3D print the case\n1.5 hour lecture\n-20 degrees poster'), ['2 pages of notes', '3D print the case', '1.5 hour lecture', '-20 degrees poster']);
});
test('boxes go, and what is ticked off already stays out', () => {
  assert.deepEqual(names('- [ ] Open\n- [x] Finished\n[X] Finished too\n☐ Box\n☑ Ticked\n✓ Checked\n✔️ Heavy\n✅Green\n[] Empty'), ['Open', 'Box', 'Empty']);
});
test('empty lines, rulers and Windows line ends do no harm', () => {
  assert.deepEqual(names('\r\nOne\r\n\r\n-----\r\n  Two  \r\n- \r\n***'), ['One', 'Two']);
  assert.deepEqual(names(''), []);
});
test('a heading over the list is not a task', () => {
  assert.deepEqual(names('This week:\n- Lab\n- Essay\nLater:\n- Read'), ['Lab', 'Essay', 'Read']);
  assert.deepEqual(names('## Courses\n- Lab'), ['Lab']);
  assert.deepEqual(names('- Read\nLater:'), ['Read']);
  assert.deepEqual(names('Buy milk:'), ['Buy milk']); // on its own it is one
});
test('a line can be left out', () => {
  const text = 'One\n\n- Two\nThree';
  const two = parseList(text, now)[1];
  assert.equal(two.title, 'Two');
  assert.equal(cutLine(text, two.line), 'One\n\nThree');
});
console.log(`${n} list tests passed`);
