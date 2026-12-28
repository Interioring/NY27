import type { WishStyle } from "./greeting.ts";

/**
 * The studio's wishes, in groups named for who they are for (the user's request, 21 Dec 2026:
 * more choices, and words more people like: plain, warm and short, not poetic). Each group
 * saves as one of the four wish styles a greeting stores (`style`), so nothing on the server
 * changed. The groups are not shown: picking who a greeting is for brings that group's wish
 * (`AUDIENCE_WISHES` in business.ts; the user's request, 28 Dec 2026).
 *
 * Rules every wish keeps (tested in tests/business.test.ts):
 * - The film's closing already says "Happy New Year 2027" and signs off "Warm New Year
 *   wishes from <business>", so no wish says "Happy New Year", "Happy 2027" or "from all of us"
 *   (the user asked for no repetition, 8 Dec 2026).
 * - Soothing and heartfelt, never techy (10 Dec 2026).
 * - At most 180 characters (LIMITS.messageMax).
 */
export type WishGroupId = "clients" | "homeowners" | "architects" | "partners" | "site" | "team" | "simple";

export interface WishGroup {
  id: WishGroupId;
  /** What the greeting stores. */
  style: WishStyle;
  wishes: readonly string[];
}

export const WISH_GROUPS: readonly WishGroup[] = [
  {
    id: "clients",
    style: "warm",
    wishes: [
      "Thank you for trusting us this year. Wishing you good health, steady growth and plenty of reasons to smile in 2027.",
      "It has been a privilege to work with you. May the year ahead bring you success, peace and time with the people you love.",
      "Your trust means a great deal to us. May 2027 be kind to you, your family and your business.",
      "Thank you for being with us. Here’s to a year of fresh ideas, good partnerships and great results together.",
      "Wishing you a year of good news, new beginnings and many happy moments, at home and at work.",
    ],
  },
  {
    id: "homeowners",
    style: "warm",
    wishes: [
      "Thank you for letting us be part of your home. May it be full of warmth, laughter and good company all year.",
      "May your home be your favourite place to come back to, every single day of 2027.",
      "Wishing your family a year of happy mornings, cosy evenings and celebrations under your own roof.",
      "May every room in your home hold good light, good food and the people you love most.",
      "Here’s to a peaceful, joyful year in the home we made together.",
    ],
  },
  {
    id: "architects",
    style: "family",
    wishes: [
      "Thank you for the ideas, the patience and the teamwork. Here’s to more beautiful projects together in 2027.",
      "Working with you turns good spaces into great ones. Wishing you a creative and rewarding year.",
      "May 2027 bring you inspiring briefs, smooth sites and clients who love what you create.",
      "Grateful for every project we shaped together, and looking forward to many more.",
    ],
  },
  {
    id: "partners",
    style: "family",
    wishes: [
      "Thank you for being a partner we can count on. Wishing you steady growth and good health in 2027.",
      "We couldn’t do what we do without you. Here’s to another year of working well together.",
      "Wishing you and your team a year of good business, smooth days and peace of mind.",
      "Thank you for your support and your quality all year. May the year ahead bring you every success.",
    ],
  },
  {
    id: "site",
    style: "cheerful",
    wishes: [
      "Your skill turns plans into real homes. Thank you, and may 2027 bring you and your family good health and good fortune.",
      "Thank you for the hard work, the early starts and the careful finishing. Wishing you a safe and prosperous year.",
      "Every home we hand over carries your craft. May the year ahead reward you well.",
      "Wishing you safe sites, steady work and happy times with your family this year.",
    ],
  },
  {
    id: "team",
    style: "playful",
    wishes: [
      "Thank you for everything you gave this year. Rest well, celebrate well, and let’s make 2027 our best yet.",
      "Proud of what we built together this year. Here’s to new challenges, new wins and more good times as a team.",
      "Every project we finished this year carries your touch. Thank you, and may 2027 be wonderful for you.",
      "Wishing you a year of growth, good health and plenty of moments that make you proud.",
    ],
  },
  {
    id: "simple",
    style: "warm",
    wishes: [
      "Wishing you health, happiness and success in 2027.",
      "Thank you for a wonderful year. Here’s to an even better one.",
      "May the year ahead be bright, peaceful and full of good news.",
      "Cheers to new beginnings and a wonderful year ahead.",
      "Grateful for you. Wishing you a brilliant 2027.",
    ],
  },
];

export const DEFAULT_WISH_GROUP: WishGroupId = "clients";

export function wishGroup(id: string | undefined): WishGroup {
  return WISH_GROUPS.find((g) => g.id === id) ?? WISH_GROUPS[0];
}

/** Is this one of ours, word for word, and not a wish written by hand? */
export function isReadyWish(message: string): boolean {
  return WISH_GROUPS.some((g) => g.wishes.includes(message));
}

/** The group a saved wish came from, or the first group that stores its style (a wish written by hand). */
export function groupOfWish(message: string, style: WishStyle): WishGroup {
  return WISH_GROUPS.find((g) => g.wishes.includes(message)) ?? WISH_GROUPS.find((g) => g.style === style) ?? WISH_GROUPS[0];
}

/**
 * The same wishes by the style they store: what older code and the tests read.
 * Every style has at least three.
 */
export const BUSINESS_WISHES: Record<WishStyle, string[]> = {
  warm: WISH_GROUPS.filter((g) => g.style === "warm").flatMap((g) => g.wishes),
  family: WISH_GROUPS.filter((g) => g.style === "family").flatMap((g) => g.wishes),
  cheerful: WISH_GROUPS.filter((g) => g.style === "cheerful").flatMap((g) => g.wishes),
  playful: WISH_GROUPS.filter((g) => g.style === "playful").flatMap((g) => g.wishes),
};
