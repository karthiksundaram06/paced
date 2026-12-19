import { flushSync } from 'react-dom';
import { motionReduced } from './ui';

type WithTransition = Document & { startViewTransition?: (update: () => void) => unknown };

/**
 * Light/dark, colour and font changes cross-fade the whole page (about 0.2 s, set in index.html)
 * instead of flipping at once. Browsers without View Transitions, or Animations off, just change.
 */
export function withFade(change: () => void): void {
  const doc = typeof document !== 'undefined' ? (document as WithTransition) : null;
  if (!doc?.startViewTransition || motionReduced()) return change();
  try {
    doc.startViewTransition(() => flushSync(change));
  } catch {
    change();
  }
}
