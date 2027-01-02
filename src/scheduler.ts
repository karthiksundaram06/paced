import type {
  BusyInterval,
  Plan,
  Project,
  ProjectPlan,
  RiskStatus,
  RunningTimer,
  Settings,
  Task,
  TaskPlan,
  WorkBlock,
} from './types';

export const MIN = 60_000;
export const HOUR = 60 * MIN;

interface Interval {
  start: number;
  end: number;
}

/* ---------- time helpers ---------- */

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function addDays(dayStart: number, days: number): number {
  const d = new Date(dayStart);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
}

export function roundUp(ts: number, stepMs: number): number {
  return Math.ceil(ts / stepMs) * stepMs;
}

const pad2 = (n: number) => String(n).padStart(2, '0');
/** "2027-01-11": a local calendar day. */
export function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/* ---------- task helpers ---------- */

/** A session longer than this without a break is probably a forgotten timer. */
export const LONG_SESSION_SEC = 3 * 3600;

/** How much of a running timer counts: a forgotten one stops counting after 3 h, unless you confirmed more. */
export function sessionSec(timer: RunningTimer, now: number): number {
  return Math.min(Math.max(0, (now - timer.startedAt) / 1000), (timer.okSec ?? 0) + LONG_SESSION_SEC);
}

export function loggedSecNow(task: Task, timer: RunningTimer | null, now: number): number {
  return task.loggedSec + (timer && timer.taskId === task.id ? sessionSec(timer, now) : 0);
}

/** Time tracked on this task today, a running timer included (only its part since midnight). */
export function trackedTodaySec(task: Task, timer: RunningTimer | null, now: number): number {
  const kept = task.today?.day === dayKey(now) ? task.today.sec : 0;
  if (timer?.taskId !== task.id) return kept;
  const end = timer.startedAt + sessionSec(timer, now) * 1000;
  return kept + Math.max(0, end - Math.max(timer.startedAt, startOfDay(now))) / 1000;
}

export function remainingMin(task: Task, timer: RunningTimer | null, now: number): number {
  if (task.done) return 0;
  return Math.max(0, Math.ceil(task.estimateMin - loggedSecNow(task, timer, now) / 60));
}

/** Paced's guess when a task has used up its estimate: a quarter more, between 30 min and 2 h. */
export function overrunGuess(estimateMin: number): number {
  return Math.min(120, Math.max(30, Math.round(estimateMin / 4 / 15) * 15));
}

export function effectiveDeadline(task: Task, project?: Project): number | undefined {
  const candidates = [task.deadline, project?.deadline].filter((d): d is number => typeof d === 'number');
  return candidates.length ? Math.min(...candidates) : undefined;
}

/* ---------- free time ---------- */

export function mergeIntervals(list: Interval[]): Interval[] {
  const sorted = list.filter((i) => i.end > i.start).sort((a, b) => a.start - b.start);
  const out: Interval[] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last && i.start <= last.end) last.end = Math.max(last.end, i.end);
    else out.push({ start: i.start, end: i.end });
  }
  return out;
}

const LUNCH_FROM = 12 * 60 + 30;
const LUNCH_TO = 13 * 60 + 15;
const atMinute = (day: number, min: number) => {
  const d = new Date(day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, min).getTime();
};

/** Working-hour windows between `from` and `to`, minus busy calendar time and lunch. */
export function freeIntervals(busy: BusyInterval[], settings: Settings, from: number, to: number): Interval[] {
  const windows: Interval[] = [];
  const lunches: Interval[] = [];
  for (let day = startOfDay(from); day < to; day = addDays(day, 1)) {
    if (!settings.workDays.includes(new Date(day).getDay())) continue;
    const ws = day + settings.dayStartMin * MIN;
    let we = day + settings.dayEndMin * MIN;
    if (settings.dayEndMin <= settings.dayStartMin) we += 24 * HOUR; // window crosses midnight
    const s = Math.max(ws, from);
    const e = Math.min(we, to);
    if (e > s) windows.push({ start: s, end: e });
    if (settings.lunchBreak) lunches.push({ start: atMinute(day, LUNCH_FROM), end: atMinute(day, LUNCH_TO) });
  }

  const blocked = mergeIntervals([...busy.map((b) => ({ start: b.start, end: b.end })), ...lunches]);
  const free: Interval[] = [];
  for (const w of mergeIntervals(windows)) {
    let cursor = w.start;
    for (const b of blocked) {
      if (b.end <= cursor) continue;
      if (b.start >= w.end) break;
      if (b.start > cursor) free.push({ start: cursor, end: Math.min(b.start, w.end) });
      cursor = Math.max(cursor, b.end);
      if (cursor >= w.end) break;
    }
    if (cursor < w.end) free.push({ start: cursor, end: w.end });
  }
  return free;
}

/** Latest moment you could start and still finish `needMin` of work before `deadline`, using only free time (at most `perDay` a day). */
export function latestStart(free: Interval[], deadline: number, needMin: number, perDay = Infinity): number | undefined {
  if (needMin <= 0) return deadline;
  let acc = 0;
  const used = new Map<number, number>();
  for (let i = free.length - 1; i >= 0; i--) {
    const seg = free[i];
    if (seg.start >= deadline) continue;
    const segEnd = Math.min(seg.end, deadline);
    const day = startOfDay(seg.start);
    const segMin = Math.min((segEnd - seg.start) / MIN, perDay - (used.get(day) ?? 0));
    if (segMin <= 0) continue;
    if (acc + segMin >= needMin) return segEnd - (needMin - acc) * MIN;
    acc += segMin;
    used.set(day, (used.get(day) ?? 0) + segMin);
  }
  return undefined;
}

/* ---------- planning ---------- */

export interface PlanInput {
  tasks: Task[];
  projects: Project[];
  busy: BusyInterval[];
  settings: Settings;
  timer: RunningTimer | null;
  now: number;
}

function suggestDeadline(finish: number, now: number, bufferPct: number): number {
  const buffer = Math.max(HOUR, ((finish - now) * bufferPct) / 100);
  return roundUp(finish + buffer, HOUR);
}

function deadlineStatus(finish: number, deadline: number, now: number): RiskStatus {
  if (finish > deadline) return 'late';
  const slack = deadline - finish;
  const tightThreshold = Math.max(HOUR, 0.15 * (deadline - now));
  return slack < tightThreshold ? 'tight' : 'ok';
}

/** Which of `n` days to use for `need` minutes: as many as possible without blocks below the minimum, evenly spaced, ending on the last. */
function pickDays(n: number, need: number, minChunk: number): number[] {
  const k = Math.max(1, Math.min(n, Math.floor(need / minChunk)));
  return [...new Set(Array.from({ length: k }, (_, i) => Math.max(0, Math.round(((i + 1) * n) / k) - 1)))];
}

/** Minutes an even pace would have done before today, and its share per day. */
function evenPace(task: Task, deadline: number, now: number, settings: Settings): { expected: number; share: number } | undefined {
  if (!task.base) return undefined;
  const need = task.estimateMin - task.base.min;
  if (need <= 0) return undefined;
  const days: number[] = [];
  for (const w of freeIntervals([], { ...settings, lunchBreak: false }, task.base.at, deadline)) {
    if ((w.end - w.start) / MIN >= settings.minChunkMin) days.push(startOfDay(w.start));
  }
  if (!days.length) return undefined;
  const picked = pickDays(days.length, need, settings.minChunkMin);
  const share = need / picked.length;
  const today = startOfDay(now);
  return { share, expected: share * picked.filter((i) => days[i] < today).length };
}

/** Behind by less than this isn't worth a word. */
const BEHIND_MIN = 45;
const TOUCH_MIN = 5;

export function buildPlan({ tasks, projects, busy, settings, timer, now }: PlanInput): Plan {
  const projectById = new Map(projects.map((p) => [p.id, p]));
  const from = roundUp(now, 5 * MIN);
  const to = addDays(startOfDay(now), settings.horizonDays);
  const free = freeIntervals(busy, settings, from, to);
  const slots = free.map((f) => ({ ...f }));
  const today = startOfDay(now);

  // The daily limit: how much more can be planned on each day. What you already did today counts.
  const dayLimit = settings.dailyMaxMin > 0 ? settings.dailyMaxMin : Infinity;
  const planned = new Map<number, number>([[today, tasks.reduce((m, x) => m + trackedTodaySec(x, timer, now) / 60, 0)]]);
  const roomOn = (day: number) => dayLimit - (planned.get(day) ?? 0);
  const freeByDay = (list: Interval[], until = Infinity) => {
    const m = new Map<number, number>();
    for (const f of list) {
      const len = (Math.min(f.end, until) - f.start) / MIN;
      if (len > 0) m.set(startOfDay(f.start), (m.get(startOfDay(f.start)) ?? 0) + len);
    }
    return m;
  };
  const freeMinInHorizon = [...freeByDay(free)].reduce((sum, [d, m]) => sum + Math.min(m, Math.max(0, roomOn(d))), 0);

  const open = tasks.filter((t) => !t.done);
  // Earliest deadline first (a running timer doesn't jump the queue: urgent work still comes first).
  const order = [...open].sort((a, b) => {
    const da = effectiveDeadline(a, projectById.get(a.projectId ?? '')) ?? Infinity;
    const db = effectiveDeadline(b, projectById.get(b.projectId ?? '')) ?? Infinity;
    if (da !== db) return da - db;
    if (a.priority !== b.priority) return a.priority - b.priority;
    return a.createdAt - b.createdAt;
  });

  const taskPlans: Record<string, TaskPlan> = {};
  const allBlocks: WorkBlock[] = [];

  for (const task of order) {
    const project = projectById.get(task.projectId ?? '');
    const deadline = effectiveDeadline(task, project);
    const left = remainingMin(task, timer, now);
    if (deadline !== undefined && deadline <= now) {
      // Deadline passed: planning it every day helps nobody. It waits for "done" or a new deadline.
      taskPlans[task.id] = { taskId: task.id, remainingMin: left, blocks: [], deadline, unscheduledMin: left, status: 'overdue' };
      continue;
    }
    // The next round of something that comes back in months or a year: too far off to plan, and nothing's wrong.
    if (task.notBefore !== undefined && task.notBefore > addDays(to, -7) && (deadline === undefined || deadline > to)) {
      taskPlans[task.id] = { taskId: task.id, remainingMin: left, blocks: [], deadline, unscheduledMin: 0, status: deadline === undefined ? 'no-deadline' : 'ok', waiting: true };
      continue;
    }
    // Estimate used up but not done: it still needs time. Plan a guess until you say how much longer.
    const overrun = left === 0;
    const remaining = overrun ? overrunGuess(task.estimateMin) : left;
    let rem = remaining;
    const blocks: WorkBlock[] = [];

    // "Not now": only the free time after that moment is open to this task.
    const from = task.notBefore !== undefined && task.notBefore > now ? roundUp(task.notBefore, 5 * MIN) : 0;
    const cut = from ? slots.findIndex((sl) => sl.start < from && sl.end > from) : -1;
    if (cut >= 0) {
      slots.splice(cut + 1, 0, { start: from, end: slots[cut].end });
      slots[cut].end = Math.max(slots[cut].start, from - settings.breakMin * MIN);
    }
    const mine = from ? slots.filter((sl) => sl.start >= from) : slots;

    // Put up to `budget` minutes of this task into a free slot, never past `until`.
    // Blocks follow the min/max size rules and leave no crumb smaller than the minimum.
    const fill = (
      slot: Interval,
      { budget = Infinity, until = Infinity, limited = true, minBlock = settings.minChunkMin }: { budget?: number; until?: number; limited?: boolean; minBlock?: number } = {}
    ): number => {
      let placed = 0;
      while (rem > 0 && placed < budget) {
        const day = startOfDay(slot.start);
        const room = limited ? roomOn(day) : Infinity;
        let limit = Math.min(rem, budget - placed, room);
        // The daily limit cuts this task: don't leave a sliver for another day.
        if (limit === room && rem - limit > 0 && rem - limit < settings.minChunkMin) limit = rem - settings.minChunkMin;
        const len = Math.floor((Math.min(slot.end, until) - slot.start) / MIN);
        if (limit < rem && limit < minBlock) break; // today's share, or the day's limit, is used up
        if (len < Math.min(settings.minChunkMin, limit)) break;
        let chunk = Math.min(limit, settings.maxChunkMin, len);
        const tail = limit - chunk;
        if (tail > 0 && tail < settings.minChunkMin) {
          if (chunk - (settings.minChunkMin - tail) >= settings.minChunkMin) chunk -= settings.minChunkMin - tail;
          else break;
        }
        blocks.push({ taskId: task.id, start: slot.start, end: slot.start + chunk * MIN });
        planned.set(day, (planned.get(day) ?? 0) + chunk);
        slot.start += (chunk + settings.breakMin) * MIN;
        rem -= chunk;
        placed += chunk;
      }
      return placed;
    };
    const fillDay = (day: number, opts: Parameters<typeof fill>[1] & { budget: number }): number => {
      let placed = 0;
      for (const sl of mine) {
        if (placed >= opts.budget || rem <= 0) break;
        if (startOfDay(sl.start) !== day || (opts.until !== undefined && sl.start >= opts.until)) continue;
        placed += fill(sl, { ...opts, budget: opts.budget - placed });
      }
      return placed;
    };

    const did = trackedTodaySec(task, timer, now) / 60;
    let shareDone = false;
    // Days you could still work on it before the deadline (today counts if you already did some).
    const openDays: number[] = [];
    if (deadline !== undefined) {
      for (const [d, m] of freeByDay(mine, deadline)) if (Math.min(m, roomOn(d)) >= Math.min(settings.minChunkMin, rem)) openDays.push(d);
      if (did > 0 && !openDays.includes(today)) openDays.push(today);
      openDays.sort((x, y) => x - y);
    }
    const daysLeft = openDays.length;

    const spread = settings.spreadWork && deadline !== undefined && !overrun;
    if (spread && openDays.length > 1) {
      if (openDays[0] === today) {
        // Today's share, worked out from how much was left this morning. Once it's done, today is done.
        const morning = rem + did;
        const picked = pickDays(openDays.length, morning, settings.minChunkMin);
        const share = picked.includes(0) ? roundUp(morning / picked.length, 5) : 0;
        const budget = Math.max(0, share - did);
        if (did > 0 && budget < TOUCH_MIN) shareDone = true;
        else if (budget > 0) fillDay(today, { budget, until: deadline, minBlock: did > 0 ? TOUCH_MIN : settings.minChunkMin });
        openDays.shift();
      }
      const picked = pickDays(openDays.length, rem, settings.minChunkMin);
      const share = roundUp(rem / picked.length, 5);
      for (const i of picked) {
        const all = rem - share < settings.minChunkMin; // no crumb for another day
        fillDay(openDays[i], { budget: all ? rem : share, until: deadline });
      }
    }
    if (deadline !== undefined) {
      // What didn't go in evenly: anywhere before the deadline (today last, if its share is done).
      for (const sl of mine) if (rem > 0 && sl.start < deadline && !(shareDone && startOfDay(sl.start) === today)) fill(sl, { until: deadline });
      for (const sl of mine) if (rem > 0 && sl.start < deadline) fill(sl, { until: deadline });
    }
    // Still not enough: go over the daily limit, on the least full days first.
    let overLimit = 0;
    if (deadline !== undefined && rem > 0 && dayLimit < Infinity) {
      const tryDays = new Set(freeByDay(mine, deadline).keys());
      while (rem > 0 && tryDays.size) {
        const day = [...tryDays].reduce((best, d) => (roomOn(d) > roomOn(best) ? d : best));
        const part = Math.min(rem, settings.maxChunkMin);
        const put = fillDay(day, { budget: rem - part < settings.minChunkMin ? rem : part, until: deadline, limited: false });
        if (put) overLimit += put;
        else tryDays.delete(day);
      }
    }
    // Anything left (or no deadline at all): as early as possible.
    for (const slot of mine) {
      if (rem <= 0) break;
      fill(slot);
    }
    blocks.sort((x, y) => x.start - y.start);
    if (shareDone && blocks.length && startOfDay(blocks[0].start) === today) shareDone = false; // the other days were too full

    const projectedFinish = blocks.length ? blocks[blocks.length - 1].end : undefined;
    let status: RiskStatus;
    if (rem > 0) status = deadline !== undefined ? 'late' : 'unscheduled';
    else if (deadline !== undefined)
      // Spread-out work ends near the deadline on purpose, so judge it by the room left, not the finish time.
      status = spread ? ((projectedFinish ?? now) > deadline ? 'late' : 'ok') : deadlineStatus(projectedFinish ?? now, deadline, now);
    else status = 'no-deadline';
    if (overLimit > 0 && status !== 'late') status = overLimit > 60 ? 'late' : 'tight';
    const startBy = deadline !== undefined ? latestStart(free, deadline, remaining, dayLimit) ?? latestStart(free, deadline, remaining) : undefined;
    // Spare time left before the deadline (within the daily limit) once this and everything more urgent is planned.
    let spareMin: number | undefined;
    if (deadline !== undefined && rem === 0) {
      spareMin = [...freeByDay(mine, deadline)].reduce((m, [d, f]) => m + Math.min(f, Math.max(0, roomOn(d))), 0);
      if (status === 'ok' && spareMin < Math.max(60, remaining * 0.5)) status = 'tight';
    }
    // Behind an even pace, by enough that the days left get clearly fuller.
    let behindMin: number | undefined;
    let perDayMin: number | undefined;
    if (spread && daysLeft > 0 && (status === 'ok' || status === 'tight')) {
      const pace = evenPace(task, deadline, now, settings);
      const behind = pace ? pace.expected - (loggedSecNow(task, timer, now) / 60 - task.base!.min) : 0;
      const need = remaining / daysLeft;
      if (pace && behind >= BEHIND_MIN && need >= pace.share * 1.3) {
        status = 'behind';
        behindMin = Math.round(behind);
        perDayMin = Math.round(need);
      }
    }
    if (overrun && status !== 'late') status = 'overrun';

    taskPlans[task.id] = {
      taskId: task.id,
      remainingMin: remaining,
      blocks,
      projectedFinish: rem > 0 ? undefined : projectedFinish,
      deadline,
      suggestedDeadline:
        deadline === undefined && rem === 0 && projectedFinish !== undefined
          ? suggestDeadline(projectedFinish, now, settings.bufferPct)
          : undefined,
      startBy,
      spareMin: spareMin !== undefined ? Math.round(spareMin) : undefined,
      slackMin:
        deadline !== undefined && rem === 0 && projectedFinish !== undefined
          ? Math.round((deadline - projectedFinish) / MIN)
          : undefined,
      unscheduledMin: rem,
      status,
      ...(overrun && { overrun }),
      ...(shareDone && { shareDone }),
      ...(behindMin !== undefined && { behindMin, perDayMin }),
      ...(overLimit > 0 && { overLimitMin: overLimit }),
    };
    allBlocks.push(...blocks);
  }

  for (const task of tasks.filter((t) => t.done)) {
    taskPlans[task.id] = {
      taskId: task.id,
      remainingMin: 0,
      blocks: [],
      projectedFinish: task.doneAt,
      deadline: effectiveDeadline(task, projectById.get(task.projectId ?? '')),
      unscheduledMin: 0,
      status: 'done',
    };
  }

  const projectPlans: Record<string, ProjectPlan> = {};
  for (const project of projects) {
    const pts = tasks.filter((t) => t.projectId === project.id);
    const openPts = pts.filter((t) => !t.done);
    const plans = openPts.map((t) => taskPlans[t.id]);
    const remainingTotal = plans.reduce((s, p) => s + p.remainingMin, 0);
    const anyUnscheduled = plans.some((p) => p.unscheduledMin > 0);
    const finishes = plans.map((p) => p.projectedFinish).filter((f): f is number => f !== undefined);
    const projectedFinish = !anyUnscheduled && finishes.length ? Math.max(...finishes) : undefined;

    let status: RiskStatus;
    if (pts.length > 0 && openPts.length === 0) status = 'done';
    else if (plans.some((p) => p.status === 'late' || p.status === 'overdue')) status = 'late';
    else if (anyUnscheduled) status = 'unscheduled';
    else if (plans.some((p) => p.status === 'behind')) status = 'behind';
    else if (plans.some((p) => p.status === 'overrun')) status = 'overrun';
    else if (!settings.spreadWork && project.deadline !== undefined && projectedFinish !== undefined)
      status = deadlineStatus(projectedFinish, project.deadline, now);
    else if (plans.some((p) => p.status === 'tight')) status = 'tight';
    else if (project.deadline !== undefined) status = 'ok';
    else status = 'no-deadline';

    projectPlans[project.id] = {
      projectId: project.id,
      remainingMin: remainingTotal,
      totalEstimateMin: pts.reduce((s, t) => s + t.estimateMin, 0),
      loggedMin: Math.round(pts.reduce((s, t) => s + loggedSecNow(t, timer, now), 0) / 60),
      projectedFinish,
      deadline: project.deadline,
      suggestedDeadline:
        project.deadline === undefined && projectedFinish !== undefined && openPts.length > 0
          ? suggestDeadline(projectedFinish, now, settings.bufferPct)
          : undefined,
      status,
      openTasks: openPts.length,
    };
  }

  allBlocks.sort((a, b) => a.start - b.start);
  return { generatedAt: now, tasks: taskPlans, projects: projectPlans, blocks: allBlocks, freeMinInHorizon };
}

/** Stable fingerprint of what would be written to the calendar, to know when it's out of date. */
export function planSignature(plan: Plan, tasks: Task[]): string {
  const parts: string[] = plan.blocks.map((b) => `${b.taskId}:${b.start}:${b.end}`);
  for (const t of tasks) {
    const tp = plan.tasks[t.id];
    if (!t.done && tp?.deadline) parts.push(`d:${t.id}:${tp.deadline}:${t.title}`);
    if (!t.done) parts.push(`t:${t.id}:${t.title}`);
  }
  let h = 5381;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return String(h >>> 0);
}
