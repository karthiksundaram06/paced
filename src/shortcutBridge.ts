/**
 * Calendar connection for the web version.
 *
 * Safari can't touch the iPhone Calendar, but the Shortcuts app can. So:
 *  1. Paced opens  shortcuts://run-shortcut?name=Paced%20Sync&input=text&text=<plan JSON>
 *  2. The "Paced Sync" shortcut replaces future events in the "Paced" calendar with the plan,
 *     then reads your events for the next weeks and copies them to the clipboard as
 *        PACED-BUSY
 *        2026-11-04T13:15:00+01:00|2026-11-04T15:00:00+01:00|Lecture
 *  3. Back in Paced you tap "Paste calendar" and the plan re-flows around those events.
 */
import { MIN } from './scheduler';
import type { BusyInterval, Plan, Project, Task } from './types';

export const SHORTCUT_NAME = 'Paced Sync';
export const BUSY_HEADER = 'PACED-BUSY';
/** Version of the shortcut we hand out (link and guide). It sends it after the header: "PACED-BUSY 1". Shortcuts from before that count as 0. */
export const SHORTCUT_VERSION = 1;
/** Oldest version that still works. Raise it only when friends really need the new one: they get a card on Today. */
export const MIN_SHORTCUT = 0;
export const shortcutOutdated = (version: number | undefined, min = MIN_SHORTCUT): boolean => version !== undefined && version < min;
const HEADER_LINE = /^PACED-BUSY\s*(\d*)$/i;
export const SYNC_DAYS = 14;
/** Where the shortcut sends you back to, with your events in ?result= */
export const PACED_URL = 'https://karthiksundaram06.github.io/paced/';
// After '#', so the events never go to the server (GitHub rejects long addresses) and stay on the phone.
export const RETURN_PREFIX = `${PACED_URL}#sync=done&result=`;

/** Fingerprint of calendar events, to know whether the written plan was based on the current ones. */
export function busyKey(busy: BusyInterval[]): string {
  let h = 5381;
  const s = busy.map((b) => `${b.start}-${b.end}`).join(',');
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return String(h >>> 0);
}

export interface ShortcutReturn {
  status: 'done' | 'error' | 'cancel';
  result?: string;
  error?: string;
}

/**
 * Read "?sync=done&result=…" from a URL query string. Decoded by hand: URLSearchParams would turn
 * an unencoded "+" (as in "+01:00") into a space.
 */
export function parseShortcutReturn(search: string): ShortcutReturn | null {
  let q = search.startsWith('?') || search.startsWith('#') ? search.slice(1) : search;
  if (!q) return null;
  const params: Record<string, string> = {};
  // "result" is always last; take everything after it, so an unencoded "&" in an event title can't cut it short.
  const ri = q.startsWith('result=') ? 0 : q.indexOf('&result=') + 1;
  if (ri > 0 || q.startsWith('result=')) {
    const raw = q.slice(ri + 'result='.length);
    try {
      params.result = decodeURIComponent(raw);
    } catch {
      params.result = raw;
    }
    q = q.slice(0, Math.max(0, ri - 1));
  }
  for (const part of q.split('&')) {
    if (!part) continue;
    const i = part.indexOf('=');
    const k = i < 0 ? part : part.slice(0, i);
    const v = i < 0 ? '' : part.slice(i + 1);
    try {
      params[k] = decodeURIComponent(v);
    } catch {
      params[k] = v;
    }
  }
  const status = params.sync as ShortcutReturn['status'] | undefined;
  if (!status && params.result === undefined) return null;
  return { status: status ?? 'done', result: params.result, error: params.errorMessage };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Local time as "2026-11-04 18:00", which Shortcuts reads reliably as a date. */
export function shortcutDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export interface SyncEvent {
  t: string;
  s: string;
  e: string;
}

/**
 * Deadline events start at the deadline (so Calendar lists them at that time and an "At time of
 * event" alert comes right then) and last 10 minutes. Paced used to write them as 15 minutes ending
 * at the deadline; readers accept both.
 */
export const DEADLINE_EVENT_MIN = 10;
export function deadlineOfEvent(start: number, end: number): number {
  return end - start === 15 * MIN ? end : start;
}

/** "in 30 min", "in 1 h", "in 1 h 30 min", "tomorrow", "in 2 days" */
export function leadLabel(min: number): string {
  if (min === 1440) return 'tomorrow';
  if (min % 1440 === 0) return `in ${min / 1440} days`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `in ${[h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ')}`;
}

/**
 * Early reminder: a 5-minute "⏰" event this long before a deadline. With the shortcut's alert set to
 * "At time of event", Calendar alerts you then (and again at the deadline, from the deadline event).
 */
function earlyEvent(label: string, deadline: number, earlyMin: number, now: number): SyncEvent | null {
  if (!(earlyMin > 0)) return null;
  const at = deadline - earlyMin * MIN;
  if (at <= now) return null;
  return { t: `⏰ ${label} ${leadLabel(earlyMin)}`, s: shortcutDate(at), e: shortcutDate(at + 5 * MIN) };
}

export function buildSyncEvents(plan: Plan, tasks: Task[], projects: Project[], now: number, includeBlocks = true, earlyMin = 0): SyncEvent[] {
  const until = now + SYNC_DAYS * 24 * 60 * MIN;
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const events: SyncEvent[] = [];
  for (const b of includeBlocks ? plan.blocks : []) {
    if (b.start > until) break;
    const t = taskById.get(b.taskId);
    if (t) events.push({ t: `▶ ${t.title}`, s: shortcutDate(b.start), e: shortcutDate(b.end) });
  }
  for (const t of tasks) {
    if (!t.done && t.deadline && t.deadline > now) {
      events.push({ t: `⚑ Due: ${t.title}`, s: shortcutDate(t.deadline), e: shortcutDate(t.deadline + DEADLINE_EVENT_MIN * MIN) });
      const early = earlyEvent(`${t.title} is due`, t.deadline, earlyMin, now);
      if (early) events.push(early);
    }
  }
  for (const p of projects) {
    if (p.deadline && p.deadline > now && plan.projects[p.id]?.status !== 'done') {
      events.push({ t: `⚑ Project due: ${p.name}`, s: shortcutDate(p.deadline), e: shortcutDate(p.deadline + DEADLINE_EVENT_MIN * MIN) });
      const early = earlyEvent(`Project ${p.name} is due`, p.deadline, earlyMin, now);
      if (early) events.push(early);
    }
  }
  return events;
}

/**
 * Run the shortcut with the plan. On success the shortcut itself opens Paced again (its last action),
 * so only error/cancel callbacks are given here.
 */
/** events null: run without input, so the shortcut only reads your events and leaves the "Paced" calendar alone. */
export function shortcutUrl(events: SyncEvent[] | null, returnBase?: string, data?: string): string {
  const input = events ? `&input=text&text=${encodeURIComponent(JSON.stringify(data ? { events, data } : { events }))}` : '';
  const base = `shortcuts://x-callback-url/run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}${input}`;
  if (!returnBase) return base;
  return `${base}&x-error=${encodeURIComponent(`${returnBase}#sync=error`)}&x-cancel=${encodeURIComponent(`${returnBase}#sync=cancel`)}`;
}

/** Strict ISO-8601 parser: Safari's Date.parse rejects some variants Shortcuts can produce (e.g. "+0100"). */
export function parseIsoDate(s: string): number | null {
  const m = s
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i);
  if (!m) {
    const fallback = Date.parse(s);
    return Number.isNaN(fallback) ? null : fallback;
  }
  const [, y, mo, d, h, mi, se, tz] = m;
  if (!tz) return new Date(+y, +mo - 1, +d, +h, +mi, +(se ?? 0)).getTime();
  const utc = Date.UTC(+y, +mo - 1, +d, +h, +mi, +(se ?? 0));
  if (tz.toUpperCase() === 'Z') return utc;
  const sign = tz[0] === '-' ? -1 : 1;
  const digits = tz.slice(1).replace(':', '');
  const offsetMin = sign * (+digits.slice(0, 2) * 60 + +digits.slice(2, 4));
  return utc - offsetMin * MIN;
}

/** All-day events come back from Shortcuts as midnight-to-midnight spans of whole days. */
export function looksAllDay(b: BusyInterval): boolean {
  const s = new Date(b.start);
  const len = b.end - b.start;
  return s.getHours() === 0 && s.getMinutes() === 0 && len >= 23 * 3600_000 && Math.abs(len / 86400_000 - Math.round(len / 86400_000)) < 0.05;
}

/**
 * The same event often sits in Calendar more than once (e.g. a timetable subscribed twice).
 * Keep one per start + end + title.
 */
export function dedupeBusy(list: BusyInterval[]): BusyInterval[] {
  const seen = new Set<string>();
  const out: BusyInterval[] = [];
  for (const b of list) {
    const key = `${b.start}|${b.end}|${(b.title ?? '').trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(b);
  }
  return out;
}

export interface ParsedBusy {
  busy: BusyInterval[];
  skipped: number;
  duplicates: number;
  /** "⚑ Due" events from the Paced calendar (only if the shortcut reads that calendar too). */
  deadlines: { title: string; deadline: number; project: boolean }[];
  /**
   * Extra copies of Paced's own ▶ ⚑ ⏰ events (same title and time more than once). Each sync clears
   * the Paced calendar and writes one set, so copies mean a shortcut is adding them somewhere else.
   */
  ownCopies: number;
  /** Which Paced Sync sent it (0: from before versions). */
  version: number;
}

/** Returns null when the text isn't from the Paced Sync shortcut at all. */
export function parseBusyText(text: string): ParsedBusy | null {
  const lines = text.replace(/\r/g, '').split('\n');
  const start = lines.findIndex((l) => HEADER_LINE.test(l.trim()));
  if (start < 0) return null;
  const version = Number(HEADER_LINE.exec(lines[start].trim())![1] || 0);
  const busy: BusyInterval[] = [];
  const deadlines: ParsedBusy['deadlines'] = [];
  let skipped = 0;
  const own = new Set<string>();
  let ownLines = 0;
  for (const raw of lines.slice(start + 1)) {
    const line = raw.trim();
    if (!line) continue;
    const [s, e, ...rest] = line.split('|');
    const a = s ? parseIsoDate(s) : null;
    const b = e ? parseIsoDate(e) : null;
    if (a === null || b === null || b <= a) {
      skipped++;
      continue;
    }
    const title = rest.join('|').trim() || 'Busy';
    if (/^(▶|⚑|⏰)\s/.test(title)) {
      // Paced's own events never count as busy
      ownLines++;
      const key = `${a}|${b}|${title}`;
      if (own.has(key)) continue; // an extra copy
      own.add(key);
      const due = /^⚑\s*(Project due|Due):\s*(.+)$/.exec(title);
      if (due) deadlines.push({ title: due[2].trim(), deadline: deadlineOfEvent(a, b), project: due[1] === 'Project due' });
      continue;
    }
    busy.push({ start: a, end: b, title });
  }
  busy.sort((x, y) => x.start - y.start);
  const unique = dedupeBusy(busy);
  return { busy: unique, skipped, duplicates: busy.length - unique.length, deadlines, ownCopies: ownLines - own.size, version };
}
