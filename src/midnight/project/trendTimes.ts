/**
 * When things happen in the four trend films that the score sounds too. Only numbers, so the score
 * doesn't pull a film's drawing in with it.
 */
import { MIDNIGHT, hourTimes } from "../timeline.ts";

/** Six, Seven: when the 6 and the 7 trade places. Twice slowly, then once an hour from the second hour; the last is midnight. */
export const SWINGS: readonly number[] = [1.35, 2.35, ...hourTimes().slice(1, 11)];

/** A Year in Rooms: when the camera is through each of the twelve pictures. Slowly at first, then quicker, then it settles at the wall. */
export const PASSES: readonly number[] = [1.35, 1.95, 2.45, 2.88, 3.25, 3.58, 3.89, 4.19, 4.49, 4.8, 5.14, MIDNIGHT - 0.02];

/** Colour Drench: the tape comes off between these. */
export const PEEL = [5.78, 6.75] as const;
