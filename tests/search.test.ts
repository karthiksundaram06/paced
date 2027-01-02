// Finding a task again.
// Run with: npx tsx tests/search.test.ts
import assert from 'node:assert/strict';
import { findTasks, marks } from '../src/search';
import type { Project, Task } from '../src/types';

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
const task = (id: string, title: string, over: Partial<Task> = {}): Task => ({ id, title, estimateMin: 60, loggedSec: 0, priority: 2, done: false, createdAt: 1, ...over });
const step = (title: string, done = false) => ({ id: title, title, done });
const projects: Project[] = [{ id: 'p1', name: 'Thesis proposal', color: '#0EA5E9', createdAt: 1 }];
const tasks = [
  task('adm', 'ADM report draft', { steps: [step('Outline', true), step('Check the references')] }),
  task('idl', 'IDL lab 2', { steps: [step('Redo the loss curves'), step('Write the report')] }),
  task('rel', 'Related work', { projectId: 'p1', notes: 'Ask Anna about scope.\nDeadline moved by the board.' }),
  task('old', 'ADM report outline', { done: true, doneAt: 5 }),
  task('cafe', 'Café façade sketch'),
];
const ids = (q: string) => findTasks(tasks, projects, q).map((h) => h.task.id);

test('in the name, whatever the capitals', () => {
  assert.deepEqual(ids('DRAFT'), ['adm']);
  assert.deepEqual(ids('adm report'), ['adm', 'old']); // finished ones too
});
test('words in any order, and parts of words', () => {
  assert.deepEqual(ids('draft adm'), ['adm']);
  assert.deepEqual(ids('rep dra'), ['adm']);
  assert.deepEqual(ids('adm curves'), []);
});
test('in a step or a note, and it says which line', () => {
  const [hit] = findTasks(tasks, projects, 'loss');
  assert.deepEqual([hit.task.id, hit.line], ['idl', { kind: 'Step', text: 'Redo the loss curves' }]);
  const [note] = findTasks(tasks, projects, 'board');
  assert.deepEqual([note.task.id, note.line], ['rel', { kind: 'Note', text: 'Deadline moved by the board.' }]);
});
test('a name that says it all needs no extra line', () => {
  assert.equal(findTasks(tasks, projects, 'adm')[0].line, undefined);
});
test('name and step together: the line shows the missing word', () => {
  const [hit] = findTasks(tasks, projects, 'idl report');
  assert.deepEqual([hit.task.id, hit.line?.text], ['idl', 'Write the report']);
});
test("by the project's name", () => {
  const [hit] = findTasks(tasks, projects, 'thesis');
  assert.deepEqual([hit.task.id, hit.line], ['rel', undefined]);
});
test('without typing the accents, or with them', () => {
  assert.deepEqual(ids('cafe facade'), ['cafe']);
  assert.deepEqual(ids('CAFÉ'), ['cafe']);
});
test('nothing typed finds nothing', () => {
  assert.deepEqual(ids(''), []);
  assert.deepEqual(ids('   '), []);
});
test('characters with a meaning of their own are just characters', () => {
  assert.deepEqual(ids('(report'), []);
  assert.deepEqual(ids('.*'), []);
});

const shown = (text: string, q: string) => marks(text, q).map((m) => (m.on ? `[${m.text}]` : m.text)).join('');
test('the matched letters are marked', () => {
  assert.equal(shown('ADM report draft', 'report'), 'ADM [report] draft');
  assert.equal(shown('ADM report draft', 'dra adm'), '[ADM] report [dra]ft');
  assert.equal(shown('Café façade sketch', 'facade'), 'Café [façade] sketch');
  assert.equal(shown('banana', 'ana'), 'b[anana]');
  assert.equal(shown('Related work', 'zzz'), 'Related work');
  assert.equal(shown('Plan 🎉 party', 'party'), 'Plan 🎉 [party]');
});
console.log(`${n} search tests passed`);
