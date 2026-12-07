import React from 'react';

/** Task checkbox: ticking fills the circle and the check draws itself. Still with Reduce Motion on. */
const CSS = `
.pc-tick{display:block;overflow:visible}
.pc-tick circle{fill:transparent;stroke-width:2;transition:fill .25s ease,stroke .25s ease}
.pc-tick.pc-on circle{fill:currentColor}
.pc-tick path{fill:none;stroke:#fff;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:16;stroke-dashoffset:16;transition:stroke-dashoffset .3s ease .12s}
.pc-tick.pc-on path{stroke-dashoffset:0}
@media (prefers-reduced-motion:reduce){.pc-tick *{transition:none!important}}
`;

function ensureStyle() {
  if (typeof document === 'undefined' || document.getElementById('pc-tick-css')) return;
  const el = document.createElement('style');
  el.id = 'pc-tick-css';
  el.textContent = CSS;
  document.head.appendChild(el);
}

export function TickCircle({ checked, size = 26, color, ring }: { checked: boolean; size?: number; color: string; ring: string }) {
  ensureStyle();
  return (
    <svg className={checked ? 'pc-tick pc-on' : 'pc-tick'} width={size} height={size} viewBox="0 0 26 26" style={{ color }} aria-hidden="true">
      <circle cx="13" cy="13" r="11" style={{ stroke: checked ? color : ring }} />
      <path d="M8 13.5l3.2 3.2L18 10" />
    </svg>
  );
}
