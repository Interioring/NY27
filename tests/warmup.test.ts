import { describe, expect, it } from "vitest";
import { WARM_UP_STEPS, warmUpKey, warmUpToday } from "../scripts/lib/warmup.ts";

describe("the bulk sender's warm-up", () => {
  it("starts a new number at the first step", () => {
    expect(warmUpToday(undefined, "2026-12-28")).toEqual({ day: 1, sent: 0, limit: 20, next: 36 });
  });

  it("keeps today's limit while today's sends add up, and raises it the next day", () => {
    expect(warmUpToday({ "2026-12-28": 20 }, "2026-12-28")).toEqual({ day: 1, sent: 20, limit: 20, next: 36 });
    expect(warmUpToday({ "2026-12-28": 20 }, "2026-12-29")).toEqual({ day: 2, sent: 0, limit: 36, next: 65 });
  });

  it("doesn't move up on days without a send", () => {
    expect(warmUpToday({ "2026-12-28": 20, "2026-12-29": 0 }, "2027-01-03")).toMatchObject({ day: 2, limit: 36 });
  });

  it("ends after the last step", () => {
    const days = Object.fromEntries(WARM_UP_STEPS.map((n, i) => [`2027-01-0${i + 1}`, n]));
    expect(warmUpToday(days, "2027-01-07")).toMatchObject({ day: 7, limit: 680, next: 0 });
    expect(warmUpToday(days, "2027-01-08")).toMatchObject({ day: 8, limit: 0, next: 0 });
  });

  it("keeps each number apart without writing it down", () => {
    expect(warmUpKey("919999999999")).not.toBe(warmUpKey("918888888888"));
    expect(warmUpKey("919999999999")).not.toContain("9999");
    expect(warmUpKey(null)).toBe("unknown");
  });
});
