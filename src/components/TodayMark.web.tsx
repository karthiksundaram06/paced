import React, { memo, useEffect, useRef } from 'react';
import { useTheme } from '../theme';

/**
 * Small line icon in the Today header. It plays on its own, never on touch:
 * every few seconds it does one short animation and settles back to the hourglass
 * (hourglass flip → bulb → tick → clock → laptop, then again).
 * Stays still with Reduce Motion on, and does nothing while the page is hidden.
 *
 * The movement inside each icon is driven frame by frame from JavaScript (SVG attributes),
 * not CSS animations: Safari doesn't reliably run CSS animations on elements inside an SVG.
 * Only the swap between icons (fade + scale of the whole icon) is a CSS transition.
 */

const GAP = 6000; // one animation every 6 s
const FIRST = 1000; // first one shortly after the page opens
const SHOWN = 1900; // how long bulb / tick / clock / laptop stay before fading back

const CSS = `
.pm-mark{position:relative;pointer-events:none}
.pm-mark svg{position:absolute;left:0;top:0;width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round;opacity:0;transform:scale(.8);transition:opacity .45s ease,transform .55s cubic-bezier(.25,.8,.25,1)}
.pm-mark svg.pm-on{opacity:1;transform:scale(1)}
.pm-mark .pm-sd{fill:currentColor;stroke:none}
@media (prefers-reduced-motion:reduce){.pm-mark svg{transition:none}}
`;

function ensureStyle() {
  if (typeof document === 'undefined' || document.getElementById('pm-mark-css')) return;
  const el = document.createElement('style');
  el.id = 'pm-mark-css';
  el.textContent = CSS;
  document.head.appendChild(el);
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
/** Progress of a part that runs from `start` for `len` ms, at `ms` into the animation. */
const part = (ms: number, start: number, len: number) => clamp01((ms - start) / len);

/** Each animation: how long it runs, and how it looks `ms` into it (ms >= length means at rest). */
type Anim = { length: number; frame: (q: (sel: string) => SVGElement[], ms: number) => void };

const set = (els: SVGElement[], attr: string, v: string | number) => els.forEach((e) => e.setAttribute(attr, String(v)));

const ANIMS: Anim[] = [
  // 0 · hourglass: a slow, eased half turn; the sand fades out and settles back in at the bottom
  {
    length: 2900,
    frame: (q, ms) => {
      const turn = easeInOut(part(ms, 150, 1600));
      set(q('.pm-hg'), 'transform', turn > 0 && turn < 1 ? `rotate(${(180 * turn).toFixed(2)} 24 24)` : '');
      const p = part(ms, 0, 2800);
      let op = 1;
      let sy = 1;
      if (p < 1) {
        if (p < 0.15) {
          op = 1 - p / 0.15;
          sy = 1 - 0.4 * (p / 0.15);
        } else if (p < 0.62) {
          op = 0;
          sy = 0.6 * (1 - (p - 0.15) / 0.47);
        } else {
          const k = easeInOut((p - 0.62) / 0.38);
          op = k;
          sy = k;
        }
      }
      set(q('.pm-sd'), 'opacity', op.toFixed(3));
      set(q('.pm-sd'), 'transform', sy === 1 ? '' : `translate(0 36) scale(1 ${Math.max(sy, 0.001).toFixed(3)}) translate(0 -36)`);
    },
  },
  // 1 · bulb: the filament flickers twice, then rays shoot out and fade
  {
    length: 1600,
    frame: (q, ms) => {
      const flick = ms < 900 && Math.floor(ms / 225) % 2 === 1;
      set(q('.pm-fil'), 'opacity', flick ? 0.2 : 1);
      const r = part(ms, 450, 1100);
      const off = r < 0.4 ? 6 - 15 * easeOut(r / 0.4) * 0.4 : -6 * easeOut((r - 0.4) / 0.6);
      set(q('.pm-ray'), 'stroke-dashoffset', r <= 0 ? 6 : off.toFixed(2));
      set(q('.pm-ray'), 'opacity', r <= 0 || r >= 1 ? 0 : r < 0.4 ? 1 : (1 - (r - 0.4) / 0.6).toFixed(3));
    },
  },
  // 2 · tick: the circle draws itself, then the check
  {
    length: 950,
    frame: (q, ms) => {
      set(q('.pm-c'), 'stroke-dashoffset', (114 * (1 - easeOut(part(ms, 0, 500)))).toFixed(2));
      set(q('.pm-k'), 'stroke-dashoffset', (28 * (1 - easeOut(part(ms, 450, 500)))).toFixed(2));
    },
  },
  // 3 · clock: the hands spin round (the minute hand three times)
  {
    length: 1200,
    frame: (q, ms) => {
      const p = easeInOut(part(ms, 0, 1200));
      set(q('.pm-h'), 'transform', p > 0 && p < 1 ? `rotate(${(360 * p).toFixed(2)} 24 25)` : '');
      set(q('.pm-m'), 'transform', p > 0 && p < 1 ? `rotate(${(1080 * p).toFixed(2)} 24 25)` : '');
    },
  },
  // 4 · laptop: three lines of text type in, one after another
  {
    length: 1050,
    frame: (q, ms) => {
      q('.pm-ln').forEach((ln, i) => {
        const s = Math.floor(part(ms, i * 350, 350) * 4) / 4; // typed in 4 steps
        ln.setAttribute('transform', `translate(13 0) scale(${Math.max(s, 0.001)} 1) translate(-13 0)`);
      });
    },
  },
];

/** At rest before an animation starts (rays hidden, tick undrawn, lines untyped). */
function resetAll(root: HTMLElement) {
  const q = (sel: string) => Array.from(root.querySelectorAll<SVGElement>(sel));
  set(q('.pm-hg'), 'transform', '');
  set(q('.pm-sd'), 'opacity', 1);
  set(q('.pm-sd'), 'transform', '');
  set(q('.pm-fil'), 'opacity', 1);
  set(q('.pm-ray'), 'stroke-dashoffset', 6);
  set(q('.pm-ray'), 'opacity', 0);
  set(q('.pm-c'), 'stroke-dashoffset', 114);
  set(q('.pm-k'), 'stroke-dashoffset', 28);
  set(q('.pm-h'), 'transform', '');
  set(q('.pm-m'), 'transform', '');
  set(q('.pm-ln'), 'transform', 'translate(13 0) scale(0.001 1) translate(-13 0)');
}

export const TodayMark = memo(function TodayMark({ size = 34 }: { size?: number }) {
  const t = useTheme();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ensureStyle();
    const el = root.current;
    if (!el) return;
    const reduce = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const views = Array.from(el.children).filter((c): c is SVGSVGElement => c.tagName.toLowerCase() === 'svg');
    if (views.length !== ANIMS.length) return;
    resetAll(el);

    const timers = new Set<ReturnType<typeof setTimeout>>();
    let raf = 0;
    const later = (fn: () => void, ms: number) => {
      const h = setTimeout(() => {
        timers.delete(h);
        fn();
      }, ms);
      timers.add(h);
    };
    const show = (i: number) => views.forEach((v, j) => v.classList.toggle('pm-on', j === i));

    const play = (k: number) => {
      const view = views[k];
      const q = (sel: string) => Array.from(view.querySelectorAll<SVGElement>(sel));
      const anim = ANIMS[k];
      const start = performance.now();
      const tick = (now: number) => {
        const ms = now - start;
        anim.frame(q, Math.min(ms, anim.length));
        if (ms < anim.length) raf = requestAnimationFrame(tick);
      };
      anim.frame(q, 0);
      raf = requestAnimationFrame(tick);
    };

    let n = 0;
    const step = () => {
      later(step, GAP);
      if (reduce?.matches || document.hidden) return;
      const k = n++ % ANIMS.length;
      cancelAnimationFrame(raf);
      resetAll(el);
      if (k === 0) {
        play(0);
      } else {
        show(k);
        play(k);
        later(() => show(0), SHOWN);
      }
    };
    later(step, FIRST);
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={root} className="pm-mark" aria-hidden="true" style={{ width: size, height: size, color: t.text }}>
      {/* hourglass (resting icon) */}
      <svg viewBox="0 0 48 48" className="pm-on">
        <g className="pm-hg">
          <path d="M11 10h26M11 38h26M13 10c0 8 11 10 11 14s-11 6-11 14M35 10c0 8-11 10-11 14s11 6 11 14" />
          <path className="pm-sd" d="M18 36l6-4.5 6 4.5z" />
        </g>
      </svg>
      {/* bulb: flickers, then rays */}
      <svg viewBox="0 0 48 48">
        <path d="M17 30c-3-3-5-6-5-10a12 12 0 0124 0c0 4-2 7-5 10v4H17z" />
        <path d="M19 39h10" />
        <path className="pm-fil" d="M21 30l-1-9 4 3 4-3-1 9" />
        <path className="pm-ray" strokeDasharray="6" d="M24 1v4M5 20h4M39 20h4M10 7l3 3M38 7l-3 3" />
      </svg>
      {/* tick: circle and check draw themselves */}
      <svg viewBox="0 0 48 48">
        <circle className="pm-c" strokeDasharray="114" cx="24" cy="24" r="18" />
        <path className="pm-k" strokeDasharray="28" d="M16 24.5l6 6 11-12" />
      </svg>
      {/* clock: hands spin */}
      <svg viewBox="0 0 48 48">
        <circle cx="24" cy="25" r="17" />
        <path d="M19 4h10" />
        <path className="pm-h" d="M24 25v-8" />
        <path className="pm-m" d="M24 25h9" />
      </svg>
      {/* laptop: lines type in */}
      <svg viewBox="0 0 48 48">
        <rect x="8" y="9" width="32" height="22" rx="2" />
        <path d="M4 39h40l-4-5H8z" />
        <path className="pm-ln" d="M13 16h14" />
        <path className="pm-ln" d="M13 21h20" />
        <path className="pm-ln" d="M13 26h9" />
      </svg>
    </div>
  );
});
