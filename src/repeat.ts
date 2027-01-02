/**
 * Tasks that come back (weekly homework) and steps inside a task.
 *
 * Ticking off a repeating task adds the next one right away. Its id is made from the series and its
 * deadline, so two devices that both tick it off still end up with a single next task after a sync.
 */
import { MONTHS_LONG, WEEKDAY_LONG } from './format';
import { addDays, startOfDay } from './scheduler';
import type { Repeat, RepeatRule, Step, Task } from './types';

export const REPEATS: { key: Repeat; label: string }[] = [
  { key: 'day', label: 'Every day' },
  { key: 'weekday', label: 'Weekdays' },
  { key: 'week', label: 'Every week' },
  { key: '2weeks', label: 'Every 2 weeks' },
  { key: 'month', label: 'Every month' },
];

/* ---------- rules ---------- */

const RULES: Record<Repeat, RepeatRule> = {
  day: { every: 1, unit: 'day' },
  weekday: { every: 1, unit: 'week', days: [1, 2, 3, 4, 5] },
  week: { every: 1, unit: 'week' },
  '2weeks': { every: 2, unit: 'week' },
  month: { every: 1, unit: 'month' },
};
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const inOrder = (days: number[]) => WEEK.filter((d) => days.includes(d));

/** What a Paced without custom repeats makes of it. */
function nearest({ every, unit, days }: RepeatRule): Repeat {
  if (unit === 'day') return every < 4 ? 'day' : every < 11 ? 'week' : every < 22 ? '2weeks' : 'month';
  if (unit === 'week') return every > 3 ? 'month' : every > 1 ? '2weeks' : days && days.length > 4 ? 'weekday' : 'week';
  return 'month';
}
const sound = (r: RepeatRule | null | undefined): r is RepeatRule =>
  !!r && Number.isInteger(r.every) && r.every > 0 && ['day', 'week', 'month', 'year'].includes(r.unit) && (!r.days || (r.days.length > 0 && r.days.every((d) => WEEK.includes(d))));

/** The rule a task repeats by. A rule that doesn't go with `repeat` is left over from before that was changed. */
export function ruleOf(task: Pick<Task, 'repeat' | 'rule'>): RepeatRule | undefined {
  if (!task.repeat) return undefined;
  return sound(task.rule) && nearest(task.rule) === task.repeat ? task.rule : RULES[task.repeat];
}

/** How a rule is kept on a task: as one of the simple ones if it is one, else as itself. */
export function saveRule(rule: RepeatRule, deadline: number): { repeat: Repeat; rule: RepeatRule | undefined } {
  const { every, unit } = rule;
  const days = unit === 'week' ? inOrder(rule.days ?? [new Date(deadline).getDay()]) : undefined;
  const on = days?.join() ?? '';
  const simple: Repeat | undefined =
    unit === 'week' && on === String(new Date(deadline).getDay())
      ? ({ 1: 'week', 2: '2weeks' } as const)[every]
      : every > 1 || rule.fromDone || unit === 'year'
        ? undefined
        : unit === 'day' || on === WEEK.join()
          ? 'day'
          : unit === 'month'
            ? 'month'
            : on === '1,2,3,4,5'
              ? 'weekday'
              : undefined;
  if (simple) return { repeat: simple, rule: undefined };
  return { repeat: nearest({ every, unit, days }), rule: { every, unit, ...(days && { days }), ...(unit === 'day' && rule.fromDone && { fromDone: true }) } };
}

/** The first deadline after both this one and now, at the same clock time. `day` keeps "the 31st" across short months. */
export function nextDeadline(deadline: number, repeat: Repeat | RepeatRule, now: number, day = new Date(deadline).getDate()): number {
  const rule = typeof repeat === 'string' ? RULES[repeat] : repeat;
  const { every, unit } = rule;
  const d = new Date(deadline);
  const [year, month, date] = [d.getFullYear(), d.getMonth(), d.getDate()];
  const make = (y: number, m: number, on: number) => new Date(y, m, on, d.getHours(), d.getMinutes()).getTime();
  if (unit === 'day' && rule.fromDone) {
    const n = new Date(now);
    return make(n.getFullYear(), n.getMonth(), n.getDate() + every);
  }
  const days = rule.days ?? [d.getDay()];
  const monday = date - ((d.getDay() + 6) % 7);
  for (let i = 1; ; i++) {
    let t: number;
    if (unit === 'day') t = make(year, month, date + i * every);
    else if (unit === 'week') {
      t = make(year, month, date + i);
      if (!days.includes(new Date(t).getDay()) || Math.floor((date + i - monday) / 7) % every) continue;
    } else {
      const m = month + i * every * (unit === 'year' ? 12 : 1);
      t = make(year, m, Math.min(day, new Date(year, m + 1, 0).getDate()));
    }
    if (t > now) return t;
  }
}

/** The next few deadlines, if each one is done on its day. */
export function comingDates(deadline: number, rule: RepeatRule, count: number): number[] {
  const day = new Date(deadline).getDate();
  const out: number[] = [];
  for (let d = deadline; out.length < count; out.push(d)) d = nextDeadline(d, rule, d, day);
  return out;
}

/** A deadline on a weekday you didn't choose moves on to the first one you did. */
export function moveToRule(deadline: number, rule: RepeatRule): number {
  const d = new Date(deadline);
  if (rule.unit !== 'week' || !rule.days?.length || rule.days.includes(d.getDay())) return deadline;
  return nextDeadline(deadline, { every: 1, unit: 'week', days: rule.days }, deadline);
}

const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

/** "Every Tuesday and Thursday", "Every 3 months on the 12th". */
export function ruleText(rule: RepeatRule, deadline: number): string {
  const { every, unit } = rule;
  const d = new Date(deadline);
  const each = every === 1 ? `Every ${unit}` : `Every ${every} ${unit}s`;
  if (unit === 'day') return rule.fromDone ? `${every} day${every > 1 ? 's' : ''} after you finish it` : each;
  if (unit === 'month') return `${each} on the ${nth(d.getDate())}`;
  if (unit === 'year') return `${each} on ${d.getDate()} ${MONTHS_LONG[d.getMonth()]}`;
  const days = inOrder(rule.days ?? [d.getDay()]);
  const names = days.map((x) => WEEKDAY_LONG[x]);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  const all = days.length === 7;
  const work = days.join() === '1,2,3,4,5';
  if (every === 1) return `Every ${all ? 'day' : work ? 'weekday' : list}`;
  return `${each} on ${all ? 'every day' : work ? 'weekdays' : list}`;
}

/* ---------- the next round ---------- */

const DAY_MS = 24 * 3600_000;
/** Work on a round that comes in months starts at most this long before it's due. */
const AHEAD_DAYS = 31;

/** From when the next round may be planned: its own day when it comes round within a week, else once this one was due. */
function opensAt(task: Task, rule: RepeatRule, due: number, deadline: number): number {
  const own = startOfDay(deadline);
  if (task.repeat === 'day' || task.repeat === 'weekday' || rule.fromDone || (rule.unit === 'day' && rule.every < 7) || (rule.unit === 'week' && (rule.days?.length ?? 1) > 1)) {
    const early = !!task.rule && new Date(deadline).getHours() < 12 && own - startOfDay(due) > 1.5 * DAY_MS;
    return early ? addDays(own, -1) : own; // due in the morning: the day before too
  }
  return Math.max(due, addDays(own, -AHEAD_DAYS));
}

/** A short, steady stand-in for a task's id. */
function short(id: string): string {
  let h = 5381;
  for (let i = 0; i < id.length; i++) h = ((h << 5) + h + id.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** The next round of a repeating task, or null if it doesn't repeat. */
function nextRound(task: Task, now: number): Task | null {
  const rule = ruleOf(task);
  if (!rule || task.deadline === undefined) return null;
  const day = task.repeatDay ?? new Date(task.deadline).getDate();
  const deadline = nextDeadline(task.deadline, rule, now, day);
  const series = task.series ?? task.id;
  const notBefore = opensAt(task, rule, task.deadline, deadline);
  return {
    // Counted from finishing, the deadline depends on the day you tick it off, so there the id comes from the round before.
    id: `${series}~${rule.fromDone ? `n${short(task.id)}` : deadline.toString(36)}`,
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
    ...(rule === task.rule && { rule }),
    ...((rule.unit === 'month' || rule.unit === 'year') && { repeatDay: day }),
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
