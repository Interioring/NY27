/// <reference types="vite/client" />
/** A studio's own numbers (the user's request, 22 Dec 2026): how they are read, shown and counted up. */
import { describe, expect, it } from "vitest";
import { validateBrandingInput } from "../shared/business.ts";
import {
  FIRST_LABELS,
  MILESTONE_LABELS,
  MILESTONE_LIMITS,
  SAMPLE_MILESTONES,
  VALUE_ERROR,
  cleanValue,
  countAt,
  milestonesLine,
  validateMilestones,
} from "../shared/milestones.ts";
import { blankBusinessDraft, businessDraftFrom, draftMilestones, numberRows } from "../src/lib/business.ts";
import { STAND, interior } from "../src/midnight/project/milestonesRooms.ts";

const whole = (value: string, label = "") => {
  const f = countAt(value, label, 1);
  return `${f.figure}${f.word ? ` ${f.word}` : ""}${f.tail}`;
};

describe("a studio's number", () => {
  it("is kept as it was typed, tidied", () => {
    for (const [typed, shown] of [
      ["148", "148"],
      [" 1200 ", "1,200"],
      ["250 +", "250+"],
      ["1.5 Lakh", "1.5 lakh"],
      ["2 crores+", "2 crores+"],
      ["98%", "98%"],
      ["10k+", "10K+"],
      ["4.9", "4.9"],
      ["007", "7"],
      ["1250000", "12,50,000"],
      // a studio that writes in thousands keeps its thousands
      ["1,250,000", "1,250,000"],
      ["12,50,000+", "12,50,000+"],
    ] as const) {
      expect(cleanValue(typed), typed).toBe(shown);
      // tidying twice changes nothing, and the count ends on exactly that
      expect(cleanValue(shown), shown).toBe(shown);
      expect(whole(shown), shown).toBe(shown);
    }
  });

  it("has no commas when it is a year", () => {
    expect(cleanValue("2014", "Since")).toBe("2014");
    expect(cleanValue("1998", "Founded in")).toBe("1998");
    expect(cleanValue("2014", "Homes finished")).toBe("2,014");
    expect(countAt("2014", "Since", 0.5).figure).toBe("1007");
    expect(whole("2014", "Since")).toBe("2014");
  });

  it("is nothing else", () => {
    for (const bad of ["", "many", "0", "0.0", "-4", "12 homes", "1/2", "₹5", "1.234", "<b>1</b>", "123456789012345", null, 148, {}]) expect(cleanValue(bad), String(bad)).toBeNull();
  });

  it("counts up from nothing without passing itself, keeping its decimals", () => {
    let last = -1;
    for (let k = 0; k <= 1; k += 0.02) {
      const n = Number(countAt("1,480+", "", k).figure.replace(/,/g, ""));
      expect(n).toBeGreaterThanOrEqual(last);
      expect(n).toBeLessThanOrEqual(1480);
      last = n;
    }
    expect(countAt("4.9", "", 0.5).figure).toMatch(/^\d\.\d$/);
    expect(countAt("1.5 lakh", "", 0.5)).toMatchObject({ word: "lakh" });
  });
});

describe("the numbers a greeting carries", () => {
  it("skip the rooms left empty, and need at least one", () => {
    const r = validateMilestones({ items: [{ value: "148", label: " Homes  finished " }, { value: " ", label: "" }, { value: "5", label: "Cities" }], note: "  Pune  " });
    expect(r).toEqual({ ok: true, value: { items: [{ value: "148", label: "Homes finished" }, { value: "5", label: "Cities" }], note: "Pune" } });
    for (const none of [undefined, {}, { items: [] }, { items: [{ value: "", label: "Homes" }] }, { items: "148" }]) expect(validateMilestones(none)).toMatchObject({ ok: false, index: 0, field: "value" });
  });

  it("say which one is wrong, and how", () => {
    const good = { value: "148", label: "Homes" };
    expect(validateMilestones({ items: [good, { value: "lots", label: "Cities" }] })).toMatchObject({ ok: false, index: 1, field: "value", error: VALUE_ERROR });
    expect(validateMilestones({ items: [good, good, { value: "3", label: "" }] })).toMatchObject({ ok: false, index: 2, field: "label" });
    expect(validateMilestones({ items: [{ value: "3", label: "x".repeat(MILESTONE_LIMITS.labelMax + 1) }] })).toMatchObject({ ok: false, field: "label" });
    expect(validateMilestones({ items: [good], note: "x".repeat(MILESTONE_LIMITS.noteMax + 1) })).toMatchObject({ ok: false, field: "note" });
    expect(validateMilestones({ items: Array(5).fill(good) }).ok).toBe(false);
  });

  it("come through the business's branding, and stop it when they are wrong", () => {
    const base = { leadToken: "a".repeat(43), businessName: "Apex" };
    const ok = validateBrandingInput({ ...base, milestones: { items: [{ value: "1200", label: "Homes finished" }] } });
    expect(ok.ok && ok.value.milestones).toEqual({ items: [{ value: "1,200", label: "Homes finished" }] });
    const none = validateBrandingInput(base);
    expect(none.ok && "milestones" in none.value).toBe(false);
    expect(validateBrandingInput({ ...base, milestones: { items: [{ value: "x", label: "Homes" }] } })).toMatchObject({ ok: false, error: VALUE_ERROR });
  });

  it("read as a sentence", () => {
    expect(milestonesLine({ items: [{ value: "148", label: "Homes finished" }, { value: "12", label: "Years of design" }] })).toBe("148 homes finished, 12 years of design");
  });

  it("have ready-made labels and samples that pass their own rules", () => {
    for (const label of MILESTONE_LABELS) expect(label.length, label).toBeLessThanOrEqual(MILESTONE_LIMITS.labelMax);
    expect(validateMilestones(SAMPLE_MILESTONES)).toEqual({ ok: true, value: SAMPLE_MILESTONES });
  });
});

describe("the rooms on the wall behind them", () => {
  // a room's width is half of the house, all of it, or (one number) the whole house drawn larger
  const SIZES = [[212.5, 230, false], [240, 474 / 1.8, false], [432, 230, true]] as const;
  it("leave the number clear: no lamp, print or shelf comes within 8 units of the figures", () => {
    for (const kind of ["living", "dining", "study", "balcony", "kitchen", "bedroom", "drafting", "nook"] as const)
      for (const [half, height, wide] of SIZES) {
        const { shapes, text } = interior(kind, half, -(height - STAND - 11), wide);
        const bottom = 99 - (height - STAND);
        for (const { p } of shapes) {
          const inWay = Math.min(...p.map(([, y]) => y)) < bottom && Math.min(...p.map(([x]) => x)) < text.x + text.w / 2 + 8 && Math.max(...p.map(([x]) => x)) > text.x - text.w / 2 - 8;
          expect(inWay, `${kind} ${half}: a shape from ${p[0]}`).toBe(false);
        }
      }
  });
});

describe("the studio's draft", () => {
  it("has four rooms, empty at first: nothing is claimed until it is typed", () => {
    const d = blankBusinessDraft();
    expect(d.numbers.map((n) => n.label)).toEqual(FIRST_LABELS);
    expect(d.numbers.every((n) => n.value === "")).toBe(true);
    expect(draftMilestones(d)).toBeUndefined();
  });

  it("shows what is right so far while the rest is being typed", () => {
    const numbers = numberRows([{ value: "148", label: "Homes finished" }, { value: "12 ye", label: "Years of design" }]);
    expect(draftMilestones({ numbers, numbersNote: " Pune " })).toEqual({ items: [{ value: "148", label: "Homes finished" }], note: "Pune" });
  });

  it("carries a greeting's numbers back for Edit and for the next one, and fills the other rooms", () => {
    const milestones = { items: [{ value: "36", label: "Villas" }, { value: "12", label: "Years of design" }], note: "Pune" };
    const g = { id: "a", createdAt: 0, recipientName: "Asha", message: "Hi", style: "warm" as const, seed: 1, look: "sky:milestones", branding: { businessName: "Apex", milestones } };
    for (const mode of ["edit", "another"] as const) {
      const d = businessDraftFrom(g, mode);
      expect(d.filmStyle).toBe("milestones");
      expect(d.numbers).toHaveLength(4);
      expect(draftMilestones(d)).toEqual(milestones);
      expect(new Set(d.numbers.map((n) => n.label)).size).toBe(4);
    }
  });
});
