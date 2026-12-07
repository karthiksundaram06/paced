import React, { useLayoutEffect, useRef } from 'react';

/**
 * Task checkbox: ticking fills the circle and the check draws itself. Still with Reduce Motion on.
 * Driven frame by frame from JavaScript (SVG attributes): Safari doesn't reliably animate
 * elements inside an SVG with CSS.
 */
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export function TickCircle({ checked, size = 26, color, ring }: { checked: boolean; size?: number; color: string; ring: string }) {
  const circle = useRef<SVGCircleElement>(null);
  const check = useRef<SVGPathElement>(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    const c = circle.current;
    const k = check.current;
    if (!c || !k) return;
    const paint = (fill: number, draw: number) => {
      c.setAttribute('fill-opacity', String(fill));
      c.setAttribute('stroke', fill > 0 ? color : ring);
      k.setAttribute('stroke-dashoffset', String(16 * (1 - draw)));
    };
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (first.current || !checked || reduce) {
      first.current = false;
      paint(checked ? 1 : 0, checked ? 1 : 0);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const ms = now - start;
      paint(easeOut(clamp01(ms / 250)), easeOut(clamp01((ms - 120) / 300)));
      if (ms < 420) raf = requestAnimationFrame(tick);
    };
    paint(0, 0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [checked, color, ring]);

  return (
    <svg width={size} height={size} viewBox="0 0 26 26" style={{ display: 'block', overflow: 'visible' }} aria-hidden="true">
      <circle ref={circle} cx="13" cy="13" r="11" fill={color} fillOpacity={checked ? 1 : 0} stroke={checked ? color : ring} strokeWidth={2} />
      <path
        ref={check}
        d="M8 13.5l3.2 3.2L18 10"
        fill="none"
        stroke="#fff"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="16"
        strokeDashoffset={checked ? 0 : 16}
      />
    </svg>
  );
}
