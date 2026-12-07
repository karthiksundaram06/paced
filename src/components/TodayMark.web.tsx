import React, { memo, useEffect, useRef } from 'react';
import { useTheme } from '../theme';

/**
 * Small line icon in the Today header. It plays on its own, never on touch:
 * every few seconds it does one short animation and settles back to the hourglass
 * (hourglass flip → bulb → tick → clock → laptop, then again).
 * Stays still with Reduce Motion on, and does nothing while the page is hidden.
 */

const GAP = 6000; // one animation every 6 s
const FIRST = 1000; // first one shortly after the page opens
const SHOWN = 1900; // how long bulb / tick / clock / laptop stay before fading back
const FLIP = 2900; // length of the hourglass flip incl. the sand settling

const CSS = `
.pm-mark{position:relative;pointer-events:none}
.pm-mark svg{position:absolute;inset:0;width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round;opacity:0;transform:scale(.8);transition:opacity .45s ease,transform .55s cubic-bezier(.25,.8,.25,1)}
.pm-mark svg.pm-on{opacity:1;transform:scale(1)}
.pm-hg{transform-origin:24px 24px}
.pm-flip{animation:pm-flip 1.6s cubic-bezier(.65,0,.35,1) .15s}
@keyframes pm-flip{to{transform:rotate(180deg)}}
.pm-sd{fill:currentColor;stroke:none;transform-origin:24px 36px}
.pm-pour{animation:pm-pour 2.8s ease-in-out}
@keyframes pm-pour{0%{opacity:1;transform:scaleY(1)}15%{opacity:0;transform:scaleY(.6)}62%{opacity:0;transform:scaleY(0)}100%{opacity:1;transform:scaleY(1)}}
.pm-ray{stroke-dasharray:6;stroke-dashoffset:6;opacity:0}
.pm-lit .pm-ray{animation:pm-ray 1.1s ease-out .45s forwards}
@keyframes pm-ray{0%{stroke-dashoffset:6;opacity:1}40%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:-6;opacity:0}}
.pm-lit .pm-fil{animation:pm-flick .45s steps(2) 2}
@keyframes pm-flick{50%{opacity:.2}}
.pm-go .pm-draw{animation:pm-draw .5s ease-out forwards}
.pm-go .pm-draw.pm-d2{animation-delay:.45s}
@keyframes pm-draw{to{stroke-dashoffset:0}}
.pm-hand{transform-origin:24px 25px}
.pm-go .pm-hand{animation:pm-spin 1.2s cubic-bezier(.4,0,.2,1)}
.pm-go .pm-hand.pm-m{animation-name:pm-spin3}
@keyframes pm-spin{to{transform:rotate(360deg)}}
@keyframes pm-spin3{to{transform:rotate(1080deg)}}
.pm-ln{transform:scaleX(0);transform-origin:left;transform-box:fill-box}
.pm-go .pm-ln{animation:pm-type .35s steps(4) forwards}
.pm-go .pm-ln:nth-child(2){animation-delay:.35s}
.pm-go .pm-ln:nth-child(3){animation-delay:.7s}
@keyframes pm-type{to{transform:scaleX(1)}}
@media (prefers-reduced-motion:reduce){.pm-mark *{animation:none!important;transition:none!important}}
`;

function ensureStyle() {
  if (typeof document === 'undefined' || document.getElementById('pm-mark-css')) return;
  const el = document.createElement('style');
  el.id = 'pm-mark-css';
  el.textContent = CSS;
  document.head.appendChild(el);
}

export const TodayMark = memo(function TodayMark({ size = 34 }: { size?: number }) {
  const t = useTheme();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ensureStyle();
    const el = root.current;
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const views = Array.from(el.querySelectorAll<SVGSVGElement>(':scope > svg'));
    const hg = el.querySelector<SVGGElement>('.pm-hg');
    const sd = el.querySelector<SVGPathElement>('.pm-sd');
    if (views.length !== 5 || !hg || !sd) return;

    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (fn: () => void, ms: number) => {
      const h = setTimeout(() => {
        timers.delete(h);
        fn();
      }, ms);
      timers.add(h);
    };
    const show = (i: number) => views.forEach((v, j) => v.classList.toggle('pm-on', j === i));
    const restart = (node: Element, c: string) => {
      node.classList.remove(c);
      void node.getBoundingClientRect(); // restart the CSS animation
      node.classList.add(c);
    };

    let n = 0;
    const step = () => {
      later(step, GAP);
      if (reduce?.matches || document.hidden) return;
      const k = n++ % 5;
      if (k === 0) {
        restart(hg, 'pm-flip');
        restart(sd, 'pm-pour');
        later(() => {
          hg.classList.remove('pm-flip');
          sd.classList.remove('pm-pour');
        }, FLIP);
      } else {
        const v = views[k];
        show(k);
        restart(v, k === 1 ? 'pm-lit' : 'pm-go');
        later(() => {
          show(0);
          v.classList.remove('pm-lit', 'pm-go');
        }, SHOWN);
      }
    };
    later(step, FIRST);
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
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
        <path className="pm-ray" d="M24 1v4M5 20h4M39 20h4M10 7l3 3M38 7l-3 3" />
      </svg>
      {/* tick: circle and check draw themselves */}
      <svg viewBox="0 0 48 48">
        <circle className="pm-draw" cx="24" cy="24" r="18" style={{ strokeDasharray: 114, strokeDashoffset: 114 }} />
        <path className="pm-draw pm-d2" d="M16 24.5l6 6 11-12" style={{ strokeDasharray: 28, strokeDashoffset: 28 }} />
      </svg>
      {/* clock: hands spin */}
      <svg viewBox="0 0 48 48">
        <circle cx="24" cy="25" r="17" />
        <path d="M19 4h10" />
        <path className="pm-hand" d="M24 25v-8" />
        <path className="pm-hand pm-m" d="M24 25h9" />
      </svg>
      {/* laptop: lines type in */}
      <svg viewBox="0 0 48 48">
        <rect x="8" y="9" width="32" height="22" rx="2" />
        <path d="M4 39h40l-4-5H8z" />
        <g>
          <path className="pm-ln" d="M13 16h14" />
          <path className="pm-ln" d="M13 21h20" />
          <path className="pm-ln" d="M13 26h9" />
        </g>
      </svg>
    </div>
  );
});
