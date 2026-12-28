/**
 * What a task remembers about your pace: time tracked today, when its plan was last set, and
 * how to add tracked time or an edit without losing either.
 */
import { dayKey, LONG_SESSION_SEC, startOfDay } from './scheduler';
import type { RunningTimer, Task } from './types';

export { dayKey };

/**
 * Adds tracked time (or takes it off) at `now`, for work that ended at `end`.
 * Time from before midnight counts for the task, not for today.
 */
export function trackTime(task: Task, sec: number, now: number, end = now): Task {
  const day = dayKey(now);
  const before = task.today?.day === day ? task.today.sec : 0;
  const sinceMidnight = Math.min(sec, Math.max(0, (end - startOfDay(now)) / 1000));
  return { ...task, loggedSec: Math.max(0, task.loggedSec + sec), today: { day, sec: Math.max(0, before + sinceMidnight) } };
}

/** A timer running for over 3 h without a word from you: probably forgotten, so Paced asks. */
export function longSession(timer: RunningTimer | null, now: number): boolean {
  return !!timer && (now - timer.startedAt) / 1000 >= (timer.okSec ?? 0) + LONG_SESSION_SEC;
}

const baseline = (task: Task, now: number) => ({ at: now, min: Math.round(task.loggedSec / 60) });

/** An edit to a task. A new estimate or deadline is a new plan, so its pace is measured from now. */
export function editTask(task: Task, patch: Partial<Task>, now: number): Task {
  const next = { ...task, ...patch };
  if (next.estimateMin !== task.estimateMin || next.deadline !== task.deadline) next.base = baseline(next, now);
  return next;
}

/** Tasks made before Paced kept a pace start one now, so nothing old is suddenly "behind". */
export function withBase(tasks: Task[], now: number): Task[] {
  return tasks.map((x) => (x.base || x.done ? x : { ...x, base: baseline(x, now) }));
}
