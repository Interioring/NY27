/**
 * A studio's own numbers, for the film that shows them (the Full House, "sky:milestones"; the
 * user's request, 22 Dec 2026: designers "wanted their film to be like their no of homes served,
 * total customers satisfied … and also some other minute details"). One to four numbers, each
 * with what it counts, and an optional line about the studio ("Hyderabad · Since 2014").
 *
 * Shared by the studio (the fields and their errors), the Worker (which checks and keeps them)
 * and the film (which counts them up). A number is kept as the words the studio typed, tidied:
 * nothing here works one out, rounds one or makes one up.
 */
import { cleanText } from "./greeting.ts";

export const MILESTONE_LIMITS = {
  /** The house has four rooms. */
  max: 4,
  valueMax: 12,
  labelMax: 24,
  noteMax: 40,
} as const;

export interface Milestone {
  /** "148", "1,200", "250+", "1.5 lakh", "98%". */
  value: string;
  /** What it counts: "Homes finished". */
  label: string;
}

export interface Milestones {
  items: Milestone[];
  /** A line about the studio, at the foot of the house. */
  note?: string;
}

/** What the studio offers to count; anything else can be written in. */
export const MILESTONE_LABELS = [
  "Homes finished",
  "Happy homeowners",
  "Years of design",
  "Cities we work in",
  "Sq ft designed",
  "Rooms designed",
  "People on our team",
  "Five-star reviews",
  "Repeat clients",
] as const;

/** What each of the four rooms counts until the studio changes it. */
export const FIRST_LABELS: readonly string[] = MILESTONE_LABELS.slice(0, MILESTONE_LIMITS.max);

/**
 * Stand-ins, only for the studio's own preview while it has no numbers yet, where they are
 * named as samples. Never saved, and never in a greeting or a video.
 */
export const SAMPLE_MILESTONES: Milestones = {
  items: [
    { value: "148", label: FIRST_LABELS[0]! },
    { value: "132", label: FIRST_LABELS[1]! },
    { value: "12", label: FIRST_LABELS[2]! },
    { value: "5", label: FIRST_LABELS[3]! },
  ],
  note: "Your city · Since 2014",
};

export const VALUE_ERROR = "Use a number, like 148, 250+ or 1.5 lakh.";

const VALUE = /^(\d[\d,]*)(\.\d{1,2})?\s?(k|m|l|cr|lakhs?|crores?|million)?\s?([+%])?$/i;
/** A label that names a year, whose number takes no commas ("Since 2014"). */
const YEAR_LABEL = /\b(since|founded|established|estd?|started|year)\b/i;

/** 1234567 → "12,34,567", the way it is written in India. */
function groupIndian(digits: string): string {
  if (digits.length <= 3) return digits;
  const head = digits.slice(0, -3).replace(/\B(?=(\d\d)+$)/g, ",");
  return `${head},${digits.slice(-3)}`;
}
/** 1234567 → "1,234,567", for a studio that typed it so. */
const groupThrees = (digits: string) => digits.replace(/\B(?=(\d{3})+$)/g, ",");

interface Parts {
  digits: string;
  decimals: string;
  /** "lakh", "K": set after the figure. */
  word: string;
  /** "+" or "%". */
  tail: string;
  group: (digits: string) => string;
}

function parse(value: string, label: string): Parts | null {
  const m = VALUE.exec(value.trim());
  if (!m) return null;
  const raw = m[1]!;
  const digits = raw.replace(/,/g, "").replace(/^0+(?=\d)/, "");
  const plain = (d: string) => d;
  const year = !raw.includes(",") && /^(19|20)\d\d$/.test(digits) && !m[2] && !m[3] && YEAR_LABEL.test(label);
  // six digits or more written in threes ("120,000") stay in threes; everything else is grouped the Indian way
  const threes = raw.includes(",") && raw === groupThrees(digits) && raw !== groupIndian(digits);
  return { digits, decimals: m[2] ?? "", word: (m[3] ?? "").trim(), tail: m[4] ?? "", group: year ? plain : threes ? groupThrees : groupIndian };
}

const spoken = (word: string) => word.length > 2 || /^cr$/i.test(word);
const write = (p: Parts, figure: string) => `${figure}${p.word ? (spoken(p.word) ? ` ${p.word.toLowerCase()}` : p.word.toUpperCase()) : ""}${p.tail}`;

/** A number as it will be shown ("1200" → "1,200"), or null when it isn't one. */
export function cleanValue(value: unknown, label = ""): string | null {
  if (typeof value !== "string") return null;
  const p = parse(cleanText(value, 40), label);
  if (!p || !(Number(p.digits + p.decimals) > 0)) return null;
  const out = write(p, p.group(p.digits) + p.decimals);
  return out.length <= MILESTONE_LIMITS.valueMax ? out : null;
}

export interface Figure {
  /** The figure itself: "1,200", "1.5". */
  figure: string;
  /** A word set small after it: "lakh". */
  word: string;
  /** "K", "+", "%": set with the figure. */
  tail: string;
}

/** A number part-way through its count, k from 0 to 1; at 1, exactly the number that was typed. */
export function countAt(value: string, label: string, k: number): Figure {
  const p = parse(value, label);
  if (!p) return { figure: value, word: "", tail: "" };
  const places = p.decimals ? p.decimals.length - 1 : 0;
  const word = spoken(p.word) ? p.word.toLowerCase() : "";
  const tail = (word ? "" : p.word.toUpperCase()) + p.tail;
  if (k >= 1) return { figure: p.group(p.digits) + p.decimals, word, tail };
  const now = Number(p.digits + p.decimals) * Math.max(0, k);
  const [whole, part] = (places ? now.toFixed(places) : String(Math.floor(now))).split(".");
  return { figure: p.group(whole!) + (part ? `.${part}` : ""), word, tail };
}

export type MilestonesResult =
  | { ok: true; value: Milestones }
  /** `index` is the number at fault, by its place in what was sent. */
  | { ok: false; error: string; index?: number; field?: "value" | "label" | "note" };

/**
 * The numbers a greeting carries. A row left blank is skipped; a row with a number needs a name
 * for it. At least one number, since this film is made of them.
 */
export function validateMilestones(body: unknown): MilestonesResult {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const rows = Array.isArray(b.items) ? b.items : [];
  if (rows.length > MILESTONE_LIMITS.max) return { ok: false, error: `Add up to ${MILESTONE_LIMITS.max} numbers.` };
  const items: Milestone[] = [];
  for (const [index, row] of rows.entries()) {
    const r = (row && typeof row === "object" ? row : {}) as Record<string, unknown>;
    const typed = typeof r.value === "string" ? r.value.trim() : "";
    if (!typed) continue;
    const label = cleanText(r.label, 200);
    if (!label) return { ok: false, index, field: "label", error: "Say what this number counts." };
    if (label.length > MILESTONE_LIMITS.labelMax) return { ok: false, index, field: "label", error: `Keep this to ${MILESTONE_LIMITS.labelMax} characters.` };
    const value = cleanValue(typed, label);
    if (!value) return { ok: false, index, field: "value", error: VALUE_ERROR };
    items.push({ value, label });
  }
  if (!items.length) return { ok: false, index: 0, field: "value", error: "Add at least one number for this film." };
  const note = cleanText(b.note, 200);
  if (note.length > MILESTONE_LIMITS.noteMax) return { ok: false, field: "note", error: `Keep this line to ${MILESTONE_LIMITS.noteMax} characters.` };
  return { ok: true, value: { items, ...(note ? { note } : {}) } };
}

/** The numbers as a sentence, for a screen reader: "148 homes finished, 12 years of design". */
export function milestonesLine(m: Milestones): string {
  return m.items.map((i) => `${i.value} ${i.label.charAt(0).toLowerCase()}${i.label.slice(1)}`).join(", ");
}
