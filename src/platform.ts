/** What this browser can do for Paced, and whether its tasks are at risk of being cleared. */

/** Apple's Shortcuts app (the calendar and iCloud connection) exists on iPhone, iPad and Mac only. */
export const hasShortcuts = (ua: string): boolean => /iPhone|iPad|iPod|Macintosh/.test(ua);

/** Safari itself, not another browser whose name tag also says "Safari". */
export const isSafari = (ua: string): boolean => /Safari\//.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg|OPR|OPiOS|Android/.test(ua);

const QUIET_DAYS = 14;

/**
 * Safari clears what a website stored after seven days of use without a visit (Home Screen web apps are
 * exempt). Worth a word once there's something to lose and no iCloud backup.
 */
export function shouldWarnUnsaved(x: { tasks: number; backedUp: boolean; safari: boolean; homeScreenApp: boolean; quietSince?: number; now: number }): boolean {
  if (!x.safari || x.homeScreenApp || x.backedUp || x.tasks < 3) return false;
  return x.now - (x.quietSince ?? 0) > QUIET_DAYS * 24 * 3600_000;
}

/* ---------- this device ---------- */

const ua = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent ?? '');
export const deviceHasShortcuts = () => hasShortcuts(ua());
export const deviceIsSafari = () => isSafari(ua());
export const isHomeScreenApp = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

const QUIET_KEY = 'paced:unsaved-quiet';
export function readQuiet(): number | undefined {
  try {
    return Number(window.localStorage.getItem(QUIET_KEY)) || undefined;
  } catch {
    return undefined;
  }
}
export function writeQuiet(now: number): void {
  try {
    window.localStorage.setItem(QUIET_KEY, String(now));
  } catch {
    // storage unavailable: it simply asks again next time
  }
}

/** Asks the browser to keep Paced's data. Silent in Safari and Chrome; Firefox would show a question, so it's left out. */
export function askToKeepData(): void {
  if (typeof navigator === 'undefined' || /Firefox/.test(ua())) return;
  navigator.storage?.persist?.().catch(() => {});
}
