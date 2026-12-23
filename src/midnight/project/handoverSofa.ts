// The linen drawn off the sofa in Handover Day: simulated as cloth, path traced in the room at dusk with the hall light on, one pose for every frame of the 30-a-second video.
// Pose 0 lies at rest; the last is empty.
import sofa from "./handover/sofa.webp";
import sofaRest from "./handover/sofaRest.webp";
import type { Plate } from "./handoverPlates.ts";
import type { Poses } from "./handoverPoses.ts";

export const SOFA: Poses = { url: sofa, x: 26, y: 440, w: 1144, h: 600, cols: 5, n: 37, from: 1.466667, to: 2.666667 };

/** Pose 0, the linen at rest, sharper: it lies there for the film's first second and a half. The cloth alone: its shadow is pose 0's. */
export const SOFA_REST: Plate = { url: sofaRest, x: 54.444, y: 585.556, w: 918.889, h: 368.889 };
