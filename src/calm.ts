/** The countdown in words: what to do about a deadline, instead of how fast it comes closer. */
import { dayLabel, duration, whenIn } from './format';
import { addDays, MIN, startOfDay } from './scheduler';
import type { Settings, TaskPlan } from './types';

export type CountdownMode = 'seconds' | 'minutes' | 'words';

export const countdownMode = (s: Pick<Settings, 'showSeconds' | 'calm'>): CountdownMode => (s.showSeconds !== false ? 'seconds' : s.calm ? 'words' : 'minutes');
/** The same choice as settings. Without words (an older Paced), it shows minutes. */
export const modeSettings = (mode: CountdownMode): Pick<Settings, 'showSeconds' | 'calm'> => ({ showSeconds: mode === 'seconds', calm: mode === 'words' });

/** For lists: roughly when. */
export function dueWord(deadline: number, now: number): string {
  if (deadline <= now) return 'Passed';
  const today = startOfDay(now);
  if (deadline < addDays(today, 1)) return 'Today';
  if (deadline < addDays(today, 2)) return 'Tomorrow';
  const nextMonday = addDays(today, 7 - ((new Date(now).getDay() + 6) % 7));
  return deadline < nextMonday ? 'This week' : deadline < addDays(nextMonday, 7) ? 'Next week' : 'Later';
}

const FIRST: [string, string] = ['Do this one first', 'A smaller version is fine.'];

/** For the main card: one short line that says it, one that helps. */
export function calmWords(tp: TaskPlan, now: number): [string, string] {
  if (tp.deadline !== undefined && tp.deadline <= now) return ['The time has passed', 'Hand it in anyway, or give it a new date.'];
  const first = tp.blocks[0]?.start;
  if (tp.status === 'late' || tp.status === 'unscheduled') return FIRST;
  if (tp.status === 'tight' || tp.status === 'behind') {
    if (first === undefined) return FIRST;
    const day = dayLabel(first, now).replace(/^(Today|Tomorrow)$/, (d) => d.toLowerCase());
    const start = first <= now + 5 * MIN ? 'now' : /^t/.test(day) ? day : `on ${day}`;
    return [`Start ${start}`, tp.status === 'behind' ? `${duration(tp.perDayMin ?? 0)} a day gets it done.` : 'Then you’ll make it.'];
  }
  if (tp.startBy === undefined || tp.startBy <= now) return tp.status === 'overrun' ? FIRST : ['Enough time', ''];
  return ['Enough time', `Start by ${whenIn(tp.startBy, now)}.`];
}
