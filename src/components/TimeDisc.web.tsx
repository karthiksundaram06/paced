import React, { useEffect, useRef } from 'react';
import { circleLeft } from '../fiveMinutes';
import type { RunningTimer } from '../types';
import { motionReduced } from '../ui';

const ROUND = 2 * Math.PI * 24;

/** The time left as a filled circle that empties, like a kitchen timer. Drawn from JavaScript: Safari doesn't reliably animate inside an SVG with CSS. */
export function TimeDisc({ timer, size, color }: { timer: RunningTimer; size: number; color: string }) {
  const pie = useRef<SVGCircleElement>(null);
  useEffect(() => {
    const paint = () => pie.current?.setAttribute('stroke-dasharray', `${circleLeft(timer, Date.now()) * ROUND} ${ROUND}`);
    paint();
    const h = setInterval(paint, motionReduced() ? 1000 : 100);
    return () => clearInterval(h);
  }, [timer]);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ display: 'block' }} aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill={color} fillOpacity={0.2} />
      <circle ref={pie} cx="50" cy="50" r="24" fill="none" stroke={color} strokeWidth={48} strokeDasharray={`${ROUND} ${ROUND}`} transform="rotate(-90 50 50)" />
    </svg>
  );
}
