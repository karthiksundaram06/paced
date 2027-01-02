import { accentOf } from './colours';
import type { SyncEvent } from './shortcutBridge';
import type { Settings } from './types';

/**
 * Prototype: tell the Home Screen widget which look you picked in Paced.
 *
 * The widget reads your published "Paced" calendar, and can't see Paced's settings (they live in
 * Safari). So each deadline event (⚑) carries one line in its notes, "Paced theme: green/serif":
 * your accent and font from Settings → Appearance. The Paced Sync shortcut puts it in Notes once it
 * has the step for key n; without that step the line is simply dropped, so older shortcuts keep working.
 *
 * Off switch: set THEME_NOTES to false. To remove it: revert the commit that added this file.
 */
export const THEME_NOTES = true;

export type NotedEvent = SyncEvent & { n?: string };

export function themeNote(s: Pick<Settings, 'accent' | 'font'>): string {
  return `Paced theme: ${accentOf(s.accent)?.key ?? 'indigo'}/${s.font || 'system'}`;
}

/** The same events, with the theme line on each deadline (⚑). Work blocks and early reminders stay as they are. */
export function withThemeNote(events: SyncEvent[], s: Pick<Settings, 'accent' | 'font'>): NotedEvent[] {
  if (!THEME_NOTES) return events;
  const n = themeNote(s);
  return events.map((e) => (e.t.startsWith('⚑') ? { ...e, n } : e));
}
