// Handover Day at midnight: the linen on the wall is let go and falls behind the sofa, and the brass 2027 is there. Path-traced poses of a simulated
// sheet of heavy linen in the light of all the lamps, one for each frame of the video (1/30 s apart), blurred as a camera would. The glow behind the
// year (`halo`) comes up in them as smoothstep(5.66, 6.25): draw it the same. They are clear wherever the linen and its shadow are not: lay them
// over `year` and its `halo`. Pose 0 is the linen still on the wall, exactly as in the lit room; the last pose is empty.
import fall from "./handover/fall.webp";
import type { Poses } from "./handoverPoses.ts";

export const FALL: Poses = { url: fall, x: 150, y: 118, w: 780, h: 632, cols: 6, n: 22, from: 5.6, to: 6.3 };
