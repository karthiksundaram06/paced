/**
 * Patch notes. One version per week that had updates: everything published in the same
 * week goes into that week's version; the first update of a new week starts the next number.
 * Newest first. CHANGELOG.md is generated from this (npx tsx scripts/changelog.ts) and a
 * test checks the two match. Settings shows the version and these notes at the bottom.
 */
export interface Release {
  version: number;
  /** First published, YYYY-MM-DD */
  date: string;
  notes: string[];
}

export const RELEASES: Release[] = [
  {
    version: 7,
    date: '2026-12-28',
    notes: [
      'An honest plan: a task that uses up its estimate keeps getting time and asks how much longer it needs, instead of dropping out as "On track".',
      'Once today’s share of a task is done, Paced leaves it alone until tomorrow.',
      'Most work in a day (Settings → When you work, 5 h to start with) and a free lunch break. Deadlines that need more than that show as At risk early.',
      'Paced tells you when you fall behind on a task, and how much a day gets it done.',
      'A timer left running for over 3 h asks how much of it was work.',
      'Your real pace: after four finished, timed tasks, Paced knows how long things take you compared with your guess, and offers that when you add a task. Done shows it too.',
      'Add tasks from Today with the + button, in one line if you like: "ADM report Fri 17:00 3h" fills in the deadline and time.',
      'Paste a whole list into New task: every line becomes its own task, with the day and time it mentions. Look it over, leave out what you don’t want, and add them all at once.',
      '"Not now" on the main card (it replaces the bin) moves a task to later today or tomorrow, and the next one takes its place. Delete is still inside the task.',
      'Just 5 minutes: after two times "Not now", a task’s card offers 5 minutes with a circle that empties, and the next "Not now" suggests a tiny first step. Nothing changes for other tasks.',
      'Steps inside a task: the next one shows on Today and can be ticked off there.',
      'Repeating tasks (daily, weekdays, weekly, every 2 weeks, monthly): tick one off and the next appears with its new deadline.',
      'More repeats, under Custom: every 3 days, every Tuesday and Thursday, every 6 months, every year, or counted from the day you finish it. You see the next four dates while you choose.',
      'Shorter task form: steps, repeat, priority and notes are folded away until you need them.',
      'Three tabs instead of four: Plan has moved into Today (what needs attention, and the week strip for each day), Tasks (projects) and Settings (calendar).',
      'Calmer Today and Tasks: compact deadlines that don’t repeat the big card, and a status only when something is up. No status means on track.',
      'Search your tasks: the magnifier on Tasks looks through names, projects, steps and notes, finished tasks too. Not there yet? Add it from the same place.',
      'An easier start: a new Paced opens with your first task, and calendar setup comes after. Windows and Android no longer show the Shortcut setup, which only works on Apple devices.',
      'In Safari without the iCloud backup, Paced warns that tasks can be cleared, and saves a copy in one tap.',
      'A softer Start timer button on the main card, so the task and its countdown stand out first.',
      'Graphite, black and white, takes the place of the colour Red, which made everything look late.',
      'Switches now wear your theme colour with a white knob, and are easy to see when they are off.',
      'Six new colours that tint the background too: Paper, Forest, Midnight, Lagoon, Lavender, and Daylight, which changes with the time of day.',
      'Calmer countdowns: only the main card and the running timer show seconds. Lists show days and hours (4d 11h).',
      'A countdown in words, if numbers make you nervous (Settings → Appearance → Countdown): "Enough time" or "Do this one first", without red or orange. Tap the words to see the time left.',
      'Finish your last task and Today says All done, with how much you worked and finished.',
      'Shorter Settings: work blocks, suggested deadlines, backup and data, the Lock Screen countdown and How Paced plans fold away under More.',
      'Paced now knows which version of the Paced Sync shortcut you have (Settings → Calendar), and tells you if it ever gets too old.',
      'Fixed on iPhone: New task opens with the title in view, and swiping while you type no longer closes it.',
      'Icons sit exactly in the middle of their buttons (plus, minus and play were slightly low).',
    ],
  },
  {
    version: 6,
    date: '2026-12-14',
    notes: [
      'Home Screen widget (prototype): deadlines in Calendar carry your Paced colour and font in their notes, so the widget can wear the same look. Needs one extra step in the Paced Sync shortcut.',
      'Laptops and iPads: the tabs now sit down the left side, with their names on wide screens and as a slim strip on an iPad held upright. iPhone keeps them at the bottom.',
      'The sidebar can be tucked away: the ‹ button at its top shrinks it to a slim strip of icons, and › brings it back. Paced remembers your choice on each device. On narrower screens, such as an iPad with Safari’s own sidebar open, › slides it over the page until you pick a tab.',
      'Settings → Appearance → Theme: System, Light or Dark. System follows your device; Light or Dark keep Paced that way. Chosen per device.',
      'Changing the theme, colour or font now fades softly across the page instead of flipping at once.',
      'Lists move smoothly: when a deadline changes the order, tasks glide to their new place, and a new task fades in while the ones below make room (Tasks, Today’s countdowns, Plan’s projects).',
      'The highlight glides to what you pick: between tabs in the sidebar, and between options like Theme, Animations, Open/Done and a task’s estimate, project and priority.',
      'Laptops and iPads: a task or project opens as a card in the middle of the screen that fades in over a dimmed page; click outside it to close. iPhone keeps the sheet that slides up.',
      'Colours blend instead of switching: a countdown turning orange (3 days left) or red (1 day left), and the tint on a task while its timer runs.',
      'Sections unfold smoothly: Deleted in Tasks, and a task’s deadline shortcuts when you switch the deadline on or off.',
      'Today: ‹ › slides the week in the direction you go, and picking another day slides its schedule in from that side.',
      'Today: when you start a timer or finish a task, the Up next card hands over with a short slide to what comes next.',
    ],
  },
  {
    version: 5,
    date: '2026-12-07',
    notes: [
      'A small animated icon in the middle of the Today header.',
      'Shorter sync pill ("Just now"); its arrow turns while a sync is running.',
      'Progress bars glide instead of jumping.',
      'Buttons and cards shrink a touch while you press them.',
      "Today's numbers roll to their new value when they change.",
      'Ticking a task draws the check, then the task tucks away.',
      'The week strip circle slides to the day you tap.',
      'Play turns into pause (and back) with a quick turn.',
      'The "Deleted · Undo" bar slides up from the bottom and slips away.',
      'Version number and these patch notes at the bottom of Settings.',
      'Early reminder (Settings → Calendar): Calendar alerts you 30 min, 1 h, 2 h or 1 day before each deadline, on top of the alert at the deadline. Set the shortcut\'s alert to "At time of event" once.',
      'Deadlines sit in Calendar at their own time, so the deadline alert comes right at the deadline (it used to come 15 minutes early).',
      'Fix: the header icon and the task tick now animate in Safari on iPad (and iPhone) too.',
      'Settings → Appearance → Animations: follow the device (still with Reduce Motion), always on, or off.',
      'Paced warns after a sync when your calendar has extra copies of its events (a shortcut adding them to another calendar).',
      'Fix: when Safari won\'t open Shortcuts, sync no longer hangs on "Syncing…". Paced says what to do and keeps your changes marked as not yet synced.',
    ],
  },
  {
    version: 4,
    date: '2026-11-23',
    notes: [
      'Option to hide the seconds on every timer and countdown.',
      'Calmer task cards in Tasks: just what needs attention, the progress bar and the next block.',
      'Share to Paced: add a task straight from the share sheet (Brightspace, Safari), with the deadline asked first.',
      'iPhone and iPad keep each other up to date through iCloud Drive by themselves.',
    ],
  },
  {
    version: 3,
    date: '2026-11-17',
    notes: [
      'Tasks are backed up to iCloud Drive through the shortcut, and can be brought back from Calendar if Paced is ever emptied.',
      'A new device (like an iPad) can no longer wipe the shared Paced calendar.',
      'Work is spread over the days before each deadline instead of all at once.',
      'One readable column on iPad.',
      'An open Paced tab moves to the newest version by itself.',
      'Lighter numbers on countdowns, the timer and stats.',
    ],
  },
  {
    version: 2,
    date: '2026-11-14',
    notes: [
      'Calendar shows deadlines only by default; work blocks are optional.',
      'Old Paced blocks are cleared from the last 30 days, so a task no longer shows up every day.',
      'Deadlines that have passed are no longer planned.',
      'Pull Today down to sync; swipe the task and project editors down to close them.',
      'Lock Screen countdown widget (through Scriptable).',
    ],
  },
  {
    version: 1,
    date: '2026-11-04',
    notes: [
      'First version: a to-do list that plans your work around your calendar and deadlines.',
      'Live countdowns on every deadline.',
      'Calendar sync through the Paced Sync shortcut when Paced opens; all-day and duplicate events are left out.',
      'A paused task keeps its timer card with Resume.',
      'Accent colours and fonts in Settings; deleted tasks can be restored from Deleted.',
      'Week strip on Today.',
    ],
  },
];

export const CURRENT_VERSION = RELEASES[0].version;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-07" → "7 Dec 2026" (no time zones involved). */
export function releaseDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function changelogMarkdown(): string {
  const parts = [
    '# Patch notes',
    '',
    'One version per week that had updates. The current version is shown at the bottom of Settings in Paced.',
    '',
  ];
  for (const r of RELEASES) {
    parts.push(`## Version ${r.version} · ${releaseDate(r.date)}`, '', ...r.notes.map((n) => `- ${n}`), '');
  }
  return parts.join('\n');
}
