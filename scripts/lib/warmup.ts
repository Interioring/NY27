// The bulk sender's warm-up (--warm-up): a WhatsApp number that hasn't sent in bulk before
// starts with a few messages a day and is allowed more each day it sends. After the last
// step it's done, and only --daily-limit applies. It lowers the risk of a block; WhatsApp
// publishes no safe number, so nothing can remove it.
import { createHash } from "node:crypto";

/** The most sends on each day of the warm-up. */
export const WARM_UP_STEPS = [20, 36, 65, 117, 210, 378, 680];

/** Sends a day (YYYY-MM-DD) from one WhatsApp number while warming up. */
export type WarmUpDays = Record<string, number>;

export interface WarmUpToday {
  /** Which day of the warm-up today is, from 1. */
  day: number;
  sent: number;
  /** The most sends today; 0 once the warm-up is done. */
  limit: number;
  /** The most sends on the next day; 0 when there will be no warm-up limit. */
  next: number;
}

/**
 * Where a number is today. Only days that sent something count, so a day off (or a
 * computer left switched off) doesn't move the limit up.
 */
export function warmUpToday(days: WarmUpDays | undefined, today: string): WarmUpToday {
  const before = Object.entries(days ?? {}).filter(([d, sent]) => d < today && sent > 0).length;
  return { day: before + 1, sent: days?.[today] ?? 0, limit: WARM_UP_STEPS[before] ?? 0, next: WARM_UP_STEPS[before + 1] ?? 0 };
}

/** The name a number's days are kept under: a hash. "unknown" when WhatsApp Web didn't say which number it is. */
export function warmUpKey(number: string | null): string {
  return number ? createHash("sha256").update(number).digest("hex").slice(0, 16) : "unknown";
}
