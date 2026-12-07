import React from 'react';
import { Icon } from '../ui';

/** Native (iOS) version: the plain icons. The web version, with the drawn tick, is TickCircle.web.tsx. */
export function TickCircle({ checked, size = 26, color, ring }: { checked: boolean; size?: number; color: string; ring: string }) {
  return <Icon name={checked ? 'checkmark-circle' : 'ellipse-outline'} size={size} color={checked ? color : ring} />;
}
