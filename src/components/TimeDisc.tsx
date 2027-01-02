import React from 'react';
import { circleLeft } from '../fiveMinutes';
import { useStore } from '../store';
import type { RunningTimer } from '../types';
import { Progress } from '../ui';

/** Native (iOS) version: a bar that empties. The web version, a circle, is TimeDisc.web.tsx. */
export function TimeDisc({ timer, color }: { timer: RunningTimer; size: number; color: string }) {
  const { now } = useStore();
  return <Progress value={circleLeft(timer, now)} color={color} />;
}
