/**
 * "ADM report Fri 17:00 3h" → name, deadline and time needed.
 *
 * Only the end of the line is read, piece by piece from the right, so words inside a name
 * ("Read Friday paper", "Assignment 3") stay part of the name.
 */
export interface QuickTask {
  title: string;
  deadline?: number;
  estimateMin?: number;
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAY = '(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?)';
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const LEAD = '(?:^|[\\s,;–—-]+)(?:(?:due|deadline|by|on|at|before|until|for|next|this)[\\s:]+)*';
const end = (body: string) => new RegExp(`${LEAD}(?:${body})[\\s,.;]*$`, 'i');

type When = { y: number; m: number; d: number };
type Found = { day?: (now: Date) => When & { weekday?: boolean; evening?: boolean; year?: boolean }; time?: { h: number; min: number }; exact?: (now: number) => number; estimate?: number };

const plus = (now: Date, days: number): When => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return { y: d.getFullYear(), m: d.getMonth(), d: d.getDate() };
};
const real = (y: number, m: number, d: number) => {
  const x = new Date(y, m, d);
  return x.getMonth() === m && x.getDate() === d;
};
/** A date without a year: the next time it comes round. */
const nextDate = (m: number, d: number): Found | null =>
  m >= 0 && m < 12 && real(2028, m, d) // 2028 is a leap year, so 29 Feb counts
    ? {
        day: (now) => {
          const y = now.getFullYear();
          return { y: new Date(y, m, d) < new Date(y, now.getMonth(), now.getDate()) ? y + 1 : y, m, d };
        },
      }
    : null;
const month = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase());

const PATTERNS: [RegExp, (g: string[]) => Found | null][] = [
  // How long: 1h30, 1h 30m, 1.5h, 45 min
  [end('(\\d{1,2})\\s*h(?:ours?|rs?)?\\s*(\\d{1,2})\\s*(?:m(?:in(?:ute)?s?)?)?'), ([h, m]) => (+m < 60 ? { estimate: +h * 60 + +m } : null)],
  [end('in\\s+(\\d{1,2})\\s*(?:h|hrs?|hours?)'), ([h]) => ({ exact: (now) => Math.round((now + +h * 3600_000) / 300_000) * 300_000 })],
  [end('(\\d{1,2}(?:[.,]\\d{1,2})?)\\s*(?:h|hrs?|hours?)'), ([h]) => ({ estimate: Math.round(+h.replace(',', '.') * 60) })],
  [end('(\\d{1,3})\\s*(?:m|mins?|minutes?)'), ([m]) => ({ estimate: +m })],
  // What time: 17:00, 5pm, 5:30 pm
  [
    end('(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)'),
    ([h, m, ap]) => (+h >= 1 && +h <= 12 && +(m ?? 0) < 60 ? { time: { h: (+h % 12) + (/pm/i.test(ap) ? 12 : 0), min: +(m ?? 0) } } : null),
  ],
  [end('(\\d{1,2}):(\\d{2})'), ([h, m]) => (+h < 24 && +m < 60 ? { time: { h: +h, min: +m } } : null)],
  // Which day
  [end('today'), () => ({ day: (n) => plus(n, 0) })],
  [end('tonight'), () => ({ day: (n) => ({ ...plus(n, 0), evening: true }) })],
  [end('tomorrow|tmrw?|tmw'), () => ({ day: (n) => plus(n, 1) })],
  [end('in\\s+(\\d{1,2})\\s+(days?|weeks?)'), ([k, unit]) => ({ day: (n) => plus(n, +k * (/w/i.test(unit) ? 7 : 1)) })],
  [end(DAY), ([w]) => ({ day: (n) => ({ ...plus(n, (DAYS.indexOf(w.slice(0, 3).toLowerCase()) - n.getDay() + 7) % 7), weekday: true }) })],
  [end(`(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH}`), ([d, m]) => nextDate(month(m), +d)],
  [end(`${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?`), ([m, d]) => nextDate(month(m), +d)],
  [end('(\\d{4})-(\\d{2})-(\\d{2})'), ([y, m, d]) => (real(+y, +m - 1, +d) ? { day: () => ({ y: +y, m: +m - 1, d: +d }) } : null)],
  [end('(\\d{1,2})/(\\d{1,2})'), ([d, m]) => nextDate(+m - 1, +d)],
];

const DEFAULT_HOUR = 17;

export function parseQuick(text: string, now: number): QuickTask {
  const typed = text.trim();
  let rest = typed;
  let day: Found['day'];
  let time: Found['time'];
  let exact: Found['exact'];
  let estimate: number | undefined;
  for (;;) {
    let hit = false;
    for (const [re, read] of PATTERNS) {
      const m = re.exec(rest);
      const f = m && read(m.slice(1));
      if (!m || !f) continue;
      // Each kind once: a second one belongs to the name.
      if ((f.day && (day || exact)) || (f.time && (time || exact)) || (f.exact && (day || time || exact)) || (f.estimate !== undefined && estimate !== undefined)) continue;
      if (f.estimate !== undefined && (f.estimate < 5 || f.estimate > 100 * 60)) continue;
      day = f.day ?? day;
      time = f.time ?? time;
      exact = f.exact ?? exact;
      estimate = f.estimate ?? estimate;
      rest = rest.slice(0, m.index);
      hit = true;
      break;
    }
    if (!hit) break;
  }
  const title = rest.replace(/[\s,;:–—-]+$/, '').trim();
  if (!title || title === typed) return { title: typed };

  let deadline: number | undefined;
  if (exact) deadline = exact(now);
  else if (day || time) {
    const n = new Date(now);
    const on = day ? day(n) : { ...plus(n, 0), weekday: false, evening: false };
    const { h, min } = time ?? { h: on.evening ? 23 : DEFAULT_HOUR, min: 0 };
    const make = (extra: number) => new Date(on.y, on.m, on.d + extra, h, min).getTime();
    deadline = make(0);
    if (deadline <= now && on.weekday) deadline = make(7);
    if (deadline <= now && !day) deadline = make(1);
  }
  return { title, deadline, estimateMin: estimate };
}
