/**
 * What a task remembers about your pace: time tracked today, when its plan was last set, and
 * how to add tracked time or an edit without losing either.
 */
import { addDays, dayKey, HOUR, LONG_SESSION_SEC, MIN, startOfDay } from './scheduler';
import type { RunningTimer, Settings, Task } from './types';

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
  const newEstimate = next.estimateMin !== task.estimateMin;
  // The first guess is what your real pace is measured against, however often the estimate moves later.
  if (task.loggedSec > 0) next.guessMin = task.guessMin ?? (newEstimate ? task.estimateMin : undefined);
  else if (newEstimate && !('guessMin' in patch)) next.guessMin = undefined;
  if (next.estimateMin !== task.estimateMin || next.deadline !== task.deadline) next.base = baseline(next, now);
  return next;
}

/** Tasks made before Paced kept a pace start one now, so nothing old is suddenly "behind". */
export function withBase(tasks: Task[], now: number): Task[] {
  return tasks.map((x) => (x.base || x.done ? x : { ...x, base: baseline(x, now) }));
}

/* ---------- your real pace ---------- */

export interface RealPace {
  ratio: number; // 1.4 = things take 1.4 times as long as you guess
  count: number; // finished tasks it's based on
  projectOnly: boolean; // from this project alone
}

const ENOUGH = 4;
const RECENT = 12;

/** How long finished tasks really took against your first guess. Null until there's enough to go on. */
export function realPace(tasks: Task[], projectId?: string): RealPace | null {
  const usable = tasks
    .filter((x) => x.done && !x.deletedAt)
    .map((x) => ({ project: x.projectId, at: x.doneAt ?? 0, tracked: x.loggedSec / 60, ratio: x.loggedSec / 60 / (x.guessMin ?? x.estimateMin) }))
    // Hardly tracked means the timer wasn't used, not that it went fast.
    .filter((x) => x.tracked >= 10 && x.ratio >= 0.3 && x.ratio <= 5)
    .sort((a, b) => b.at - a.at);
  const own = projectId ? usable.filter((x) => x.project === projectId) : [];
  const projectOnly = own.length >= ENOUGH;
  const list = (projectOnly ? own : usable).slice(0, RECENT);
  if (list.length < ENOUGH) return null;
  const r = list.map((x) => x.ratio).sort((a, b) => a - b);
  const mid = r.length / 2;
  const median = r.length % 2 ? r[Math.floor(mid)] : (r[mid - 1] + r[mid]) / 2;
  return { ratio: Math.round(median * 10) / 10, count: list.length, projectOnly };
}

/** Your guess at your real pace, or null when it would barely differ. */
export function adjustedEstimate(guessMin: number, pace: RealPace | null): number | null {
  if (!pace || Math.abs(pace.ratio - 1) < 0.15) return null;
  const min = guessMin * pace.ratio;
  const step = min < 60 ? 5 : 15;
  const out = Math.max(5, Math.round(min / step) * step);
  return out === guessMin ? null : out;
}

/** "You usually take 1.4× as long as you guess" */
export function paceText(p: RealPace): string {
  const where = p.projectOnly ? ' in this project' : '';
  if (p.ratio >= 1.15) return `You usually take ${p.ratio}× as long as you guess${where}`;
  if (p.ratio <= 0.85) return `You're usually faster than you guess${where} (${p.ratio}×)`;
  return `Your guesses are about right${where}`;
}

/* ---------- "Not now" ---------- */

const EVENING = 19;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** When to come back to a task you don't want now. Only moments you work, before its deadline. */
export function putOffChoices(now: number, settings: Settings, deadline = Infinity): { label: string; until: number }[] {
  const today = startOfDay(now);
  const endMin = settings.dayEndMin > settings.dayStartMin ? settings.dayEndMin : settings.dayEndMin + 24 * 60;
  const lastStart = today + (endMin - settings.minChunkMin) * MIN;
  const out: { label: string; until: number }[] = [];
  const soon = now + 2 * HOUR;
  const evening = today + EVENING * HOUR;
  if (soon <= lastStart) out.push({ label: 'In 2 hours', until: soon });
  if (evening > soon && evening <= lastStart) out.push({ label: 'This evening', until: evening });
  let day = addDays(today, 1);
  for (let i = 0; i < 7 && !settings.workDays.includes(new Date(day).getDay()); i++) day = addDays(day, 1);
  const label = day === addDays(today, 1) ? 'Tomorrow' : WEEKDAYS[new Date(day).getDay()];
  out.push({ label, until: day + settings.dayStartMin * MIN });
  return out.filter((c) => c.until < deadline);
}
