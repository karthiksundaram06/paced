import type { RefObject } from 'react';

/** Native: rows just take their new places. The web version glides them there (flip.web.ts). */
export function useFlip(_root: RefObject<unknown>): void {}

/** Marks a row to glide (web only). */
export const flipProps = (_id: string): object => ({});
