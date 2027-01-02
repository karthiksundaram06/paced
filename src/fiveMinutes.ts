/**
 * "Just 5 minutes": for a task you keep putting off, Paced asks for a tiny first step and only 5 minutes.
 *
 * To take this out: revert the commit that added this file. `putOff` and `goalMin` then just aren't read.
 */
import { duration } from './format';
import { putOffChoices } from './pace';
import { MIN } from './scheduler';
import type { RunningTimer, Settings, Task } from './types';

export const GOAL_MIN = 5;
/** Ran on past this: part of it may not have been work, so Paced asks. */
const ASK_MIN = 10;
export const TINY_STEPS = ['Open it', 'Read it once', 'Write one line'];

/** "Not now": later, and one more time. Starting its timer clears the count. */
export const putOff = (task: Task, until: number): Partial<Task> => ({ notBefore: until, putOff: (task.putOff ?? 0) + 1 });
export const isStuck = (task: Task): boolean => (task.putOff ?? 0) >= 2;

const elapsed = (timer: RunningTimer, now: number) => Math.max(0, now - timer.startedAt) / MIN;

/** Where a 5-minute timer is: still going, done, or so long done that it needs a question. Null for a normal timer. */
export function fiveStage(timer: RunningTimer | null, now: number): 'going' | 'reached' | 'ask' | null {
  if (!timer?.goalMin) return null;
  const min = elapsed(timer, now);
  return min < timer.goalMin ? 'going' : min <= ASK_MIN ? 'reached' : 'ask';
}
export const minutesLeft = (timer: RunningTimer, now: number): number => Math.max(0, Math.ceil((timer.goalMin ?? 0) - elapsed(timer, now)));
/** 1 = all of it still to go, 0 = done. */
export const circleLeft = (timer: RunningTimer, now: number): number => Math.max(0, 1 - elapsed(timer, now) / (timer.goalMin || 1));

/** When the rest is planned after "Enough for now": tomorrow, or the last moment before it's due. */
export const comeBack = (now: number, settings: Settings, deadline?: number): number | undefined => putOffChoices(now, settings, deadline).pop()?.until;

export const doneWords = (min: number, title: string): string => (min < GOAL_MIN ? `You started ${title}.` : `${min < 60 ? `${min} minutes` : duration(min)} on ${title}.`);
