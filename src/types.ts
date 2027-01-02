export type Priority = 1 | 2 | 3; // 1 = high, 2 = normal, 3 = low

export interface Project {
  id: string;
  name: string;
  color: string;
  deadline?: number; // epoch ms
  createdAt: number;
  updatedAt?: number; // last change on any device (for iCloud Drive sync)
}

export interface Step {
  id: string;
  title: string;
  done: boolean;
}

export type Repeat = 'day' | 'weekday' | 'week' | '2weeks' | 'month';

/** A repeat of your own making: every 3 days, every Tuesday and Thursday, every year. */
export interface RepeatRule {
  every: number;
  unit: 'day' | 'week' | 'month' | 'year';
  days?: number[]; // week: on these weekdays (0 = Sunday); none = the deadline's own
  fromDone?: boolean; // day: counted from the day you finish it
}

export interface Task {
  id: string;
  projectId?: string;
  title: string;
  estimateMin: number; // how long you think it takes
  /** Your first guess, when estimateMin has moved away from it (your real pace applied, or "1 h more"). */
  guessMin?: number;
  loggedSec: number; // time already tracked with the timer (excludes a running timer)
  deadline?: number; // epoch ms
  priority: Priority;
  done: boolean;
  doneAt?: number;
  notes?: string;
  createdAt: number;
  deletedAt?: number; // in Deleted (Tasks tab) until restored or 30 days pass
  updatedAt?: number; // last change on any device (for iCloud Drive sync)
  /** Time tracked on one day (the latest one worked on), so today's share can be finished for today. */
  today?: { day: string; sec: number };
  steps?: Step[];
  /** Comes back after it's done, with the next deadline. */
  repeat?: Repeat;
  /** Set for a repeat of your own making; `repeat` is then the nearest simple one, for a Paced that doesn't know rules. */
  rule?: RepeatRule;
  repeatDay?: number; // monthly or yearly: the day of the month it started on (31 stays 31 after a short month)
  series?: string; // id of the first task of a repeating one
  nextId?: string; // the next round, made when this one was ticked off
  /** "Not now": don't plan it before this moment. */
  notBefore?: number;
  putOff?: number; // how often "Not now" was chosen since you last worked on it
  /** When the current estimate and deadline were set, and the minutes tracked by then: the pace is measured from here. */
  base?: { at: number; min: number };
}

export interface RunningTimer {
  taskId: string;
  startedAt: number; // epoch ms
  /** You confirmed this much of a long session was really work; more than 3 h beyond it asks again. */
  okSec?: number;
  goalMin?: number; // "Just 5 minutes": stop and say so after this long
}

export interface Settings {
  dayStartMin: number; // minutes after midnight when you're willing to start working
  dayEndMin: number; // minutes after midnight when you stop
  workDays: number[]; // 0 = Sunday … 6 = Saturday
  /** Once the iCloud Drive backup is set up: save changes by itself a little after you stop editing. */
  autoSync: boolean;
  /** Countdowns and timers tick in seconds; off shows minutes only. */
  showSeconds: boolean;
  /** With showSeconds off: words instead of a countdown, and no red or orange. */
  calm?: boolean;
  minChunkMin: number; // don't schedule blocks shorter than this
  /** Split each task's work evenly over the days before its deadline, instead of as early as possible. */
  spreadWork: boolean;
  maxChunkMin: number; // split work into blocks of at most this
  breakMin: number; // gap after each block
  dailyMaxMin: number; // most work to plan on one day (0 = no limit)
  lunchBreak: boolean; // keep 12:30–13:15 free
  bufferPct: number; // safety margin added to suggested deadlines
  horizonDays: number; // how far ahead to plan
  busyCalendarIds: string[] | null; // null = every calendar except Paced's own
  ignoreAllDay: boolean; // all-day events (birthdays, holidays) don't block time
  writeToCalendar: boolean;
  /** Also put the planned work blocks in Calendar (off: only each deadline, on its day). */
  calendarBlocks: boolean;
  alertMin: number; // alert before each work block
  earlyReminderMin: number; // extra Calendar alert this long before each deadline (0 = off)
  appCalendarId?: string;
  shortcutReady?: boolean; // web: the Paced Sync shortcut has delivered events at least once
  autoWrite: boolean; // web: hand the plan to Shortcuts by itself when it changed (opens Shortcuts briefly). Off by default.
  accent: string; // colour key from colours.ts
  font: 'system' | 'inter' | 'serif' | 'mono'; // web: app-wide text font
  motion: 'follow' | 'always' | 'off'; // animations: follow the device's Reduce Motion, always on, or off
  appearance: 'system' | 'light' | 'dark'; // light or dark: follow the device, or always one (kept per device)
}

export interface SyncState {
  lastSyncAt?: number;
  lastSyncHash?: string;
  lastError?: string;
  lastWritten?: number;
  pendingPaste?: boolean; // web: the shortcut was opened and its result hasn't come back yet
  lastAutoAt?: number; // web: last automatic hand-off to Shortcuts (loop guard)
  handoffAt?: number; // web: when the current hand-off to Shortcuts started
  writtenBusyKey?: string; // web: calendar events the last written plan was based on
  backupAt?: number; // web: when the newest iCloud Drive backup seen so far was saved
  backupReadAt?: number; // web: when a backup last came back from the shortcut
  backupSetup?: boolean; // web: the shortcut has the iCloud Drive backup steps (guide Part 4)
  shortcutVersion?: number; // web: version of the Paced Sync shortcut that last answered
}

export interface BusyInterval {
  start: number;
  end: number;
  title?: string;
  calendarColor?: string;
}

export interface WorkBlock {
  taskId: string;
  start: number;
  end: number;
}

/**
 * overdue: the deadline has passed and the task isn't done. Paced stops planning it until you finish it or move the deadline.
 * overrun: the estimate is used up but the task isn't done. Paced plans a bit more until you say how much longer.
 * behind: less done than an even pace needed by now; it still fits, with more work per day.
 */
export type RiskStatus = 'done' | 'ok' | 'behind' | 'tight' | 'overrun' | 'late' | 'overdue' | 'unscheduled' | 'no-deadline';

export interface TaskPlan {
  taskId: string;
  remainingMin: number;
  blocks: WorkBlock[];
  projectedFinish?: number; // when the last block ends
  deadline?: number; // effective deadline (task or project, whichever is earlier)
  suggestedDeadline?: number; // for tasks without a deadline
  startBy?: number; // latest start that still meets the deadline (ignoring other tasks)
  slackMin?: number; // deadline - projected finish
  spareMin?: number; // free time still unplanned before the deadline
  unscheduledMin: number; // work that didn't fit inside the planning horizon
  overrun?: boolean; // the estimate is used up: remainingMin is Paced's guess
  shareDone?: boolean; // today's part is finished; the rest is planned from tomorrow
  waiting?: boolean; // comes back in months or a year: not planned yet
  behindMin?: number; // how far behind an even pace
  perDayMin?: number; // work per day needed from now on (with behindMin)
  overLimitMin?: number; // work that only fits by going over the daily limit
  status: RiskStatus;
}

export interface ProjectPlan {
  projectId: string;
  remainingMin: number;
  totalEstimateMin: number;
  loggedMin: number;
  projectedFinish?: number;
  deadline?: number;
  suggestedDeadline?: number;
  status: RiskStatus;
  openTasks: number;
}

export interface Plan {
  generatedAt: number;
  tasks: Record<string, TaskPlan>;
  projects: Record<string, ProjectPlan>;
  blocks: WorkBlock[];
  freeMinInHorizon: number;
}

export const DEFAULT_SETTINGS: Settings = {
  dayStartMin: 9 * 60,
  dayEndMin: 22 * 60,
  workDays: [0, 1, 2, 3, 4, 5, 6],
  autoSync: true,
  showSeconds: true,
  minChunkMin: 25,
  spreadWork: true,
  maxChunkMin: 90,
  breakMin: 10,
  dailyMaxMin: 300,
  lunchBreak: true,
  bufferPct: 20,
  horizonDays: 28,
  busyCalendarIds: null,
  ignoreAllDay: true,
  writeToCalendar: true,
  calendarBlocks: false,
  alertMin: 5,
  earlyReminderMin: 60,
  autoWrite: false,
  accent: 'indigo',
  font: 'system',
  motion: 'follow',
  appearance: 'system',
};
