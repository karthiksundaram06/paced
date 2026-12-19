import { useLayoutEffect, useRef, type RefObject } from 'react';
import { motionReduced } from './ui';

/** Marks a row to glide: spread onto the row's outer View. */
export const flipProps = (id: string): object => ({ dataSet: { flip: id } });

const MOVE_MS = 340;
const ENTER_MS = 340;
const ENTER_DELAY = 180; // lets the task editor slide away first, so you see the new row arrive
const EASE = 'cubic-bezier(.4,0,.2,1)'; // even, unhurried glide

/** Where an element sits in the page layout, relative to the root, ignoring any transform on the way. */
function layoutPos(el: HTMLElement, root: HTMLElement): { x: number; y: number } | null {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== root) {
    x += node.offsetLeft;
    y += node.offsetTop;
    const parent = node.offsetParent as HTMLElement | null;
    if (!parent || !root.contains(parent)) {
      if (parent === root) break;
      return parent ? null : { x, y };
    }
    node = parent;
  }
  return { x, y };
}

function play(el: HTMLElement, from: string, to: { transition: string }, opacity?: string) {
  el.style.transition = 'none';
  el.style.transform = from;
  if (opacity !== undefined) el.style.opacity = opacity;
  void el.offsetHeight; // apply the starting point before animating away from it
  el.style.transition = to.transition;
  el.style.transform = '';
  if (opacity !== undefined) el.style.opacity = '';
  const done = () => {
    el.style.transition = '';
    el.removeEventListener('transitionend', done);
  };
  el.addEventListener('transitionend', done);
}

/**
 * Rows marked with dataSet={{ flip: id }} inside `root` glide to their new place when the list
 * reorders (a deadline changed, a task was finished or removed), and a newly added row fades in
 * while the ones below make room. A whole new list (switching tabs, showing Finished) just appears.
 */
export function useFlip(rootRef: RefObject<unknown>): void {
  const last = useRef<Map<string, { x: number; y: number }> | null>(null);
  useLayoutEffect(() => {
    const root = rootRef.current as HTMLElement | null;
    if (!root || typeof root.querySelectorAll !== 'function') return;
    const els = Array.from(root.querySelectorAll<HTMLElement>('[data-flip]'));
    const now = new Map<string, { x: number; y: number }>();
    for (const el of els) {
      const p = layoutPos(el, root);
      if (p && el.dataset.flip) now.set(el.dataset.flip, p);
    }
    const before = last.current;
    last.current = now;
    if (!before || motionReduced()) return;

    const entering = els.filter((el) => el.dataset.flip && !before.has(el.dataset.flip));
    if (entering.length > 3) return; // a different list, not a change to this one
    const delay = entering.length ? ENTER_DELAY : 0;
    for (const el of els) {
      const key = el.dataset.flip;
      if (!key) continue;
      const a = before.get(key);
      const b = now.get(key);
      if (!b) continue;
      if (!a) {
        play(el, 'translateY(-8px) scale(0.98)', { transition: `opacity ${ENTER_MS}ms ease ${delay}ms, transform ${ENTER_MS}ms ${EASE} ${delay}ms` }, '0');
        continue;
      }
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      play(el, `translate(${dx}px, ${dy}px)`, { transition: `transform ${MOVE_MS}ms ${EASE} ${delay}ms` });
    }
  });
}
