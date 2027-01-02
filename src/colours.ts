/** Accent colours you can pick in Settings → Appearance (light-mode / dark-mode shades). */
export const ACCENTS = [
  { key: 'indigo', name: 'Indigo', light: '#4F46E5', dark: '#818CF8' },
  { key: 'blue', name: 'Blue', light: '#2563EB', dark: '#60A5FA' },
  { key: 'teal', name: 'Teal', light: '#0D9488', dark: '#2DD4BF' },
  { key: 'green', name: 'Green', light: '#16A34A', dark: '#4ADE80' },
  { key: 'orange', name: 'Orange', light: '#EA580C', dark: '#FB923C' },
  { key: 'pink', name: 'Pink', light: '#DB2777', dark: '#F472B6' },
  { key: 'purple', name: 'Purple', light: '#9333EA', dark: '#C084FC' },
  { key: 'graphite', name: 'Graphite', light: '#2B2B31', dark: '#E4E4E7' },
] as const;

/** Red was also the colour of a late deadline, so as a theme it made everything look urgent. */
const REPLACED: Record<string, string> = { red: 'graphite' };

/** The colour that goes with a saved choice. */
export const accentOf = (key: string) => ACCENTS.find((a) => a.key === (REPLACED[key] ?? key));

/** A theme brings its own background, cards, text and lines, not just an accent. */
export interface Shades {
  bg: string;
  card: string;
  cardAlt: string;
  text: string;
  sub: string;
  faint: string;
  border: string;
  busy: string;
  accent: string;
}
const PARTS = ['bg', 'card', 'cardAlt', 'text', 'sub', 'faint', 'border', 'busy', 'accent'] as const;
/** The nine shades in the order above, with a space between them. */
const shades = (list: string) => Object.fromEntries(list.split(' ').map((hex, i) => [PARTS[i], hex])) as unknown as Shades;

interface Tinted {
  key: string;
  name: string;
  light: Shades;
  dark: Shades;
}

// Daylight's four moods. In between, one blends into the next.
const MORNING: Omit<Tinted, 'key' | 'name'> = {
  light: shades('#E5F3F0 #FFFFFF #EFF8F6 #10231F #4F665F #8F9E9A #D2E6E1 #C1C9C7 #0F6E5F'),
  dark: shades('#06130F #0F211C #182E28 #E5F4EF #94B0A7 #5A726A #213B34 #3A5049 #72D6BE'),
};
const MIDDAY: typeof MORNING = {
  light: shades('#E8F2FB #FFFFFF #F1F8FD #10222F #52656F #909CA3 #D5E5F1 #C2C8CC #1A68A3'),
  dark: shades('#07121B #101F2B #1A2C3B #E6F1FA #98ACBC #5D6F7D #233849 #3D4E5B #84C5F4'),
};
const EVENING: typeof MORNING = {
  light: shades('#F7EEF6 #FFFFFF #FCF6FB #2A172B #6D5A70 #A397A4 #EBDDEB #CCC5CD #8A3F98'),
  dark: shades('#150C17 #231727 #2E2033 #F7ECF9 #B7A3BC #76657B #3A2B40 #544558 #DFA8EE'),
};
const NIGHT: typeof MORNING = {
  light: shades('#ECEDFA #FFFFFF #F5F6FD #161833 #5A5D7C #9899AD #DADCF1 #C6C7D1 #4048A9'),
  dark: shades('#0A0B1C #161830 #1F2240 #EBECFB #A0A3C7 #656886 #2A2D50 #454763 #A9B4FF'),
};
const DAY: [hour: number, mood: typeof MORNING][] = [
  [0, NIGHT],
  [5.5, NIGHT],
  [7.5, MORNING],
  [9, MORNING],
  [12, MIDDAY],
  [16.5, MIDDAY],
  [19, EVENING],
  [21, EVENING],
  [22.5, NIGHT],
  [24, NIGHT],
];

/** Colours that tint the whole app (Settings → Appearance, under the plain ones). */
export const TINTED: Tinted[] = [
  {
    key: 'paper',
    name: 'Paper',
    light: shades('#F4EEE2 #FFFCF5 #F8F2E6 #2A2520 #6B6155 #9F978D #E5DBCA #CAC4BC #875523'),
    dark: shades('#13100C #211C16 #2B251D #F3ECDF #B3A795 #736B5E #383025 #514A40 #E2B277'),
  },
  {
    key: 'forest',
    name: 'Forest',
    light: shades('#EAF1E9 #FFFFFF #F3F8F2 #14211A #55645A #939D97 #D9E5D9 #C3C9C5 #28683A'),
    dark: shades('#0A110C #152019 #1E2B22 #EAF3EC #9DB0A3 #617066 #28382D #414F46 #8BD19A'),
  },
  {
    key: 'midnight',
    name: 'Midnight',
    light: shades('#E9EEF8 #FFFFFF #F2F5FC #0F1830 #54607A #939BAB #D8E0F0 #C3C7D1 #24439B'),
    dark: shades('#080D1C #131B31 #1C2642 #E8EDFB #9AA7C7 #606B86 #26314F #404A63 #9CB6FF'),
  },
  {
    key: 'lagoon',
    name: 'Lagoon',
    light: shades('#E5F2F3 #FFFFFF #EFF8F8 #0E2428 #4F676C #8E9DA1 #D2E6E8 #C1C9CB #0B6B80'),
    dark: shades('#06131A #0F212A #182E39 #E5F3F6 #94AEB6 #5A7179 #213A45 #3B5058 #67D1E6'),
  },
  {
    key: 'lavender',
    name: 'Lavender',
    light: shades('#F1EEFA #FFFFFF #F8F6FD #1E1833 #615A78 #9D98AB #E2DCF2 #C9C6D1 #6549BD'),
    dark: shades('#0E0B18 #1B1629 #261F38 #EFEBFB #A9A1C2 #6C6681 #312946 #4B455C #C0AFFF'),
  },
  { key: 'daylight', name: 'Daylight', ...MIDDAY },
];

const mix = (a: string, b: string, k: number) =>
  '#' +
  [1, 3, 5]
    .map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

/** Daylight at this minute of the day. */
function daylight(dark: boolean, minute: number): Shades {
  const i = Math.max(1, DAY.findIndex(([hour]) => hour * 60 > minute));
  const [[from, a], [to, b]] = [DAY[i - 1], DAY[i]];
  const k = (minute / 60 - from) / (to - from);
  const [x, y] = dark ? [a.dark, b.dark] : [a.light, b.light];
  return Object.fromEntries(PARTS.map((p) => [p, mix(x[p], y[p], k)])) as unknown as Shades;
}

/** What a saved choice changes in the app's colours. `minute` of the day only matters for Daylight. */
export function shadesOf(saved: string, dark: boolean, minute: number): Partial<Shades> | undefined {
  const plain = accentOf(saved);
  if (plain) return { accent: dark ? plain.dark : plain.light };
  if (saved === 'daylight') return daylight(dark, minute);
  const tinted = TINTED.find((x) => x.key === saved);
  return tinted && (dark ? tinted.dark : tinted.light);
}

/** A saved choice as it is today: Red's replacement for Red, Indigo for one this version doesn't know. */
export const colourKey = (saved?: string): string => accentOf(saved ?? '')?.key ?? TINTED.find((x) => x.key === saved)?.key ?? 'indigo';
