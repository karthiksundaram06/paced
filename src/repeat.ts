/**
 * Tasks that come back (weekly homework) and steps inside a task.
 *
 * Ticking off a repeating task adds the next one right away. Its id is made from the series and its
 * deadline, so two devices that both tick it off still end up with a single next task after a sync.
 */
import { startOfDay } from './scheduler';
import type { Repeat, Step, Task } from './types';

export const REPEATS: { key: Repeat; label: string }[] = [
  { key: 'day', label: 'Every day' },
  { key: 'weekday', label: 'Weekdays' },
  { key: 'week', label: 'Every week' },
  { key: '2weeks', label: 'Every 2 weeks' },
  { key: 'month', label: 'Every month' },
];

/** The first deadline after both this one and now, at the same clock time. `day` keeps "the 31st" across short months. */
export function nextDeadline(deadline: number, repeat: Repeat, now: number, day = new Date(deadline).getDate()): number {
  const d = new Date(deadline);
  const make = (y: number, m: number, on: number) => new Date(y, m, on, d.getHours(), d.getMinutes()).getTime();
  for (let i = 1; ; i++) {
    let t: number;
    if (repeat === 'month') {
      const m = d.getMonth() + i;
      const last = new Date(d.getFullYear(), m + 1, 0).getDate();
      t = make(d.getFullYear(), m, Math.min(day, last));
    } else {
      t = make(d.getFullYear(), d.getMonth(), d.getDate() + i * (repeat === 'week' ? 7 : repeat === '2weeks' ? 14 : 1));
      if (repeat === 'weekday' && [0, 6].includes(new Date(t).getDay())) continue;
    }
    if (t > now) return t;
  }
}

/** The next round of a repeating task, or null if it doesn't repeat. */
function nextRound(task: Task, now: number): Task | null {
  if (!task.repeat || task.deadline === undefined) return null;
  const day = task.repeatDay ?? new Date(task.deadline).getDate();
  const deadline = nextDeadline(task.deadline, task.repeat, now, day);
  const series = task.series ?? task.id;
  // Daily ones belong to their own day; the others can start once this one was due.
  const notBefore = task.repeat === 'day' || task.repeat === 'weekday' ? startOfDay(deadline) : task.deadline;
  return {
    id: `${series}~${deadline.toString(36)}`,
    series,
    projectId: task.projectId,
    title: task.title,
    estimateMin: task.estimateMin,
    loggedSec: 0,
    deadline,
    priority: task.priority,
    done: false,
    notes: task.notes,
    steps: task.steps?.map((s) => ({ ...s, done: false })),
    repeat: task.repeat,
    ...(task.repeat === 'month' && { repeatDay: day }),
    notBefore,
    base: { at: Math.max(notBefore, now), min: 0 },
    createdAt: now,
    updatedAt: now,
  };
}

const sameTask = (a: Task, b: Task) =>
  a.title === b.title && a.estimateMin === b.estimateMin && a.deadline === b.deadline && a.notes === b.notes && a.priority === b.priority && a.projectId === b.projectId;

/** Ticks a task off (or back on). `removed`: ids of a next round taken away again. */
export function finishTask(tasks: Task[], id: string, done: boolean, now: number): { tasks: Task[]; removed: string[] } {
  const task = tasks.find((x) => x.id === id);
  if (!task || task.done === done) return { tasks, removed: [] };
  const replace = (next: Task) => tasks.map((x) => (x.id === id ? next : x));
  if (done) {
    const already = task.nextId !== undefined && tasks.some((x) => x.id === task.nextId);
    const next = already ? null : nextRound(task, now);
    const finished: Task = { ...task, done: true, doneAt: now, ...(next && { nextId: next.id }) };
    const list = replace(finished);
    return { tasks: next && !tasks.some((x) => x.id === next.id) ? [...list, next] : list, removed: [] };
  }
  const reopened: Task = { ...task, done: false, doneAt: undefined };
  const next = task.nextId ? tasks.find((x) => x.id === task.nextId) : undefined;
  const fresh = next && !next.done && !next.deletedAt && next.loggedSec === 0 && sameTask(next, { ...task, deadline: next.deadline });
  if (!next || !fresh) return { tasks: replace(reopened), removed: [] };
  delete reopened.nextId;
  return { tasks: replace(reopened).filter((x) => x.id !== next.id), removed: [next.id] };
}

/* ---------- steps ---------- */

export const nextStep = (task: Task): Step | undefined => task.steps?.find((s) => !s.done);

/** [done, total], or null without steps. */
export function stepsDone(task: Task): [number, number] | null {
  return task.steps?.length ? [task.steps.filter((s) => s.done).length, task.steps.length] : null;
}
