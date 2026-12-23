/** Handover Day's two pieces of linen: the one drawn off the sofa, and the one that falls from the year at midnight. */
import { FALL } from "./handoverFall.ts";
import { SOFA } from "./handoverSofa.ts";
import type { Poses } from "./handoverPoses.ts";

export const LINEN: Readonly<Record<"sofa" | "fall", Poses>> = { sofa: SOFA, fall: FALL };
