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
