// The linen over the year as it falls at midnight, in Handover Day: fall.webp, its poses in one picture, and their
// manifest, handoverFall.ts.
//
//   node scripts/handover/fall.mjs            the real thing: about 10 minutes
//   node scripts/handover/fall.mjs --quick    small and grainy, in 3 minutes
// and the options in kit.mjs. Run room.mjs first, with the same options: the poses are made to lie over its
// pictures, and its lights tell the tracer where to look. The cloth is moved first (fall-cloth.mjs), the first
// time and whenever that file or the room has changed.
//
// How it works. Each pose is rendered with every light on, blurred as a camera would, and so is the room without
// the linen, both with the very same grain. The two are compared, and what the linen changes (its own colour, and
// the light and shade it throws) is put over the film's own pictures (fall-parts.mjs). So a cell is clear wherever
// the linen changes nothing, and gives exactly the wanted picture where it does.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  FINE,
  GRADE,
  QUICK,
  ROOM,
  TO,
  WORK,
  YEAR,
  blur,
  inFrame,
  keep,
  kept,
  onACore,
  openBrowser,
  packPoses,
  poseOf,
  read,
  say,
  side,
  smooth,
  unpack,
  writeManifest,
  writePicture,
} from "./kit.mjs";
import { fallLinen } from "./fall-cloth.mjs";
import { resized } from "./fall-parts.mjs";
import { trace } from "./trace.mjs";

if (!kept("year-g0.dn") || !existsSync(join(TO, "handoverPlates.ts"))) {
  console.error("Run room.mjs first, with the same options: the falling linen is made to lie over its pictures.");
  process.exit(1);
}

// ——— What is rendered ———

const n = (fine, quick) => (QUICK ? quick : fine);
/** Where in the frame the linen falls, pixels to a frame unit in the renders, and in the picture. */
const BOX = [150, 118, 780, 632];
const SCALE = n(0.75, 0.5);
const PACKED = 0.67;
const [w, h] = [BOX[2] * SCALE, BOX[3] * SCALE];
/** Below this row of the frame nothing changes: the sofa stands there. */
const SOFA = 722;
const SAMPLES = n(68, 10);

const linen = await fallLinen();
const FROM = 5.6;
const TILL = 6.3;
const timeOf = (pose) => FROM + ((TILL - FROM) * pose) / (linen.poses - 1);
/** How much of the light behind the year is there in a pose, and how much of its picture the film shows by then (HALO in handover.ts). */
const lightAt = (pose) => smooth(5.66, 6.25, timeOf(pose));
const glowAt = (pose) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, (timeOf(pose) - 5.66) / 0.59)));

/**
 * How often each light is tried, place by place: in the share it has there in the room's own pictures, half with the
 * linen and half with the year, a little more often if it is a grainy one, and never not at all.
 */
function chances() {
  const [W, H] = [130, 106];
  const GRAINY = [1.25, 1, 1, 1, 1, 1, 1.2, 1.2, 1.4, 1.4, 1.4, 1.2, 1.4, 1.2];
  const shares = Array.from({ length: 14 }, () => new Float32Array(W * H));
  for (const [tag, view] of [
    ["room", ROOM],
    ["year", YEAR],
  ]) {
    const [wide, high] = [view[2] * FINE, view[3] * FINE].map(Math.round);
    const parts = GRAINY.map((more, light) => {
      const out = new Float32Array(W * H * 3);
      if (!kept(`${tag}-g${light}.dn`)) return out;
      const from = read(`${tag}-g${light}.dn`);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++)
          for (let k = 0; k < 9; k++) {
            const fx = BOX[0] + ((x + ((k % 3) + 0.5) / 3) * BOX[2]) / W;
            const fy = BOX[1] + ((y + (Math.floor(k / 3) + 0.5) / 3) * BOX[3]) / H;
            const px = Math.min(wide - 1, Math.max(0, Math.floor((fx - view[0]) * FINE)));
            const py = Math.min(high - 1, Math.max(0, Math.floor((fy - view[1]) * FINE)));
            const at = (py * wide + px) * 3;
            out[(y * W + x) * 3] += ((from[at] * 0.35 + from[at + 1] * 0.45 + from[at + 2] * 0.2) / 9) * GRADE.w[light] * more;
          }
      return blur(out, 2, W, H);
    });
    for (let i = 0; i < W * H; i++) {
      const all = parts.reduce((sum, part) => sum + part[i * 3], 1e-9);
      parts.forEach((part, light) => (shares[light][i] += part[i * 3] / all / 2));
    }
  }
  const out = new Float32Array(W * H * 16);
  for (let i = 0; i < W * H; i++) {
    const all = shares.reduce((sum, share) => sum + share[i], 0);
    shares.forEach((share, light) => (out[i * 16 + light] = 0.86 * (share[i] / all) + 0.01));
  }
  keep("chances.f32", out);
  return { file: "chances.f32", w: W, h: H };
}

/** Every light at its strength; the one behind the year at `halo` of it. */
const lights = (halo) => Array.from({ length: 14 }, (_, light) => GRADE.w[light] * (light === 12 ? halo : 1));
const EVERY = { view: BOX, scale: SCALE, lights: ["all"], linen: "WALL", samples: SAMPLES, chances: chances(), year: 1, text: "2027" };
const cloth = (pose) => ({ file: linen.file, pose, W: linen.W, H: linen.H, s: linen.s });
/** The first row a pose changes: its shadow reaches a little above it. */
function firstRow(pose) {
  const bytes = poseOf(linen, pose);
  const p = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
  let top = SOFA;
  for (let i = 0; i < p.length; i += 3) top = Math.min(top, inFrame(p[i], p[i + 1], p[i + 2])[1]);
  return Math.max(0, Math.floor((top - 72 - BOX[1]) * SCALE));
}

// the room without the linen, with the light behind the year and without it; and the linen's own colour, from a small look at one pose
await trace([
  { ...EVERY, tag: "dark", w: lights(0) },
  { ...EVERY, tag: "bright", w: lights(1), guides: false },
  { ...EVERY, tag: "colour", scale: 0.25, lights: [], w: lights(0), mesh: cloth(3) },
]);
const colour = [0, 0, 0];
{
  const [albedo, depth] = [read("colour-albedo.f32"), read("colour-depth.f32")];
  let count = 0;
  for (let i = 0; i < depth.length; i += 3)
    if (depth[i + 2] > 0.999) {
      count++;
      for (let q = 0; q < 3; q++) colour[q] += albedo[i + q];
    }
  for (let q = 0; q < 3; q++) colour[q] /= count;
}

const all = Array.from({ length: linen.poses }, (_, pose) => pose);
await side(6, all, (pose) => onACore("cover", { pose, cloth: linen, view: BOX, w, h, colour }, "./fall-parts.mjs"));
/** The poses that show: the last ones are behind the sofa. Pose 0 is the film's own room, not rendered. */
const showing = all.filter((pose) => read(`cover-${pose}.f32`).some((c, i) => c > 0.004 && i < (SOFA - BOX[1]) * SCALE * w));
const rendered = showing.filter((pose) => pose > 0);
say(`worked out what the linen covers in ${showing.length} poses`);

const last = Math.round((SOFA - BOX[1]) * SCALE);
await trace(
  rendered.map((pose) => {
    const from = firstRow(pose);
    const view = [BOX[0], BOX[1] + from / SCALE, BOX[2], (last - from) / SCALE];
    // until the figures of the wall have turned under it, the old year is there
    const year = pose < 5 ? { year: 0, text: "2026" } : {};
    return { ...EVERY, ...year, tag: `fall-${pose}`, view, off: [0, h - last], w: lights(lightAt(pose)), mesh: cloth(pose), guides: false };
  }),
);

// ——— What the linen changes ———

/** The film's own room beyond the box, for the light that spreads in the lens: every light but the one behind the year, then that one alone. */
const AROUND = [62, 46, 960, 744];
{
  const [W, H] = [AROUND[2] * SCALE, AROUND[3] * SCALE];
  const [wide, high] = [YEAR[2] * FINE, YEAR[3] * FINE].map(Math.round);
  const out = new Float32Array(W * H * 6);
  for (let light = 0; light < 14; light++) {
    const from = read(`year-g${light}.dn`);
    const strength = GRADE.w[light] * GRADE.ex;
    const to = light === 12 ? W * H * 3 : 0;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const u = Math.min(wide - 1.001, Math.max(0, (AROUND[0] + (x + 0.5) / SCALE - YEAR[0]) * FINE - 0.5));
        const v = Math.min(high - 1.001, Math.max(0, (AROUND[1] + (y + 0.5) / SCALE - YEAR[1]) * FINE - 0.5));
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const at = (j * wide + i) * 3;
        for (let q = 0; q < 3; q++) {
          const row = (o) => from[o + q] * (1 - u + i) + from[o + 3 + q] * (u - i);
          out[to + (y * W + x) * 3 + q] += strength * (row(at) * (1 - v + j) + row(at + wide * 3) * (v - j));
        }
      }
  }
  keep("around.f32", out);
}
const around = [AROUND[2] * SCALE, AROUND[3] * SCALE, (BOX[0] - AROUND[0]) * SCALE, (BOX[1] - AROUND[1]) * SCALE];

const [dark, bright] = [read("dark-all.f32"), read("bright-all.f32")];
await side(6, rendered, async (pose) => {
  const without = dark.map((v, i) => v + (bright[i] - v) * lightAt(pose));
  const picture = Float32Array.from(without);
  picture.set(read(`fall-${pose}-all.f32`), firstRow(pose) * w * 3);
  keep(`with-${pose}-all.f32`, picture);
  keep(`without-${pose}-all.f32`, without);
  await onACore("denoise", { tag: `with-${pose}`, light: "all", w, h });
  await onACore("denoise", { tag: `without-${pose}`, light: "all", guides: "dark", w, h });
  await onACore("takeApart", { pose, w, h, scale: SCALE, around, halo: lightAt(pose) }, "./fall-parts.mjs");
});
await side(6, rendered, (pose) => onACore("steady", { pose, poses: rendered, cloth: linen, view: BOX, w, h, scale: SCALE }, "./fall-parts.mjs"));
say("took the poses apart");

// ——— Over the film's own pictures ———

const browser = await openBrowser();
const page = await browser.newPage();
{
  const places = Object.fromEntries(
    [...readFileSync(join(TO, "handoverPlates.ts"), "utf8").matchAll(/(\w+): at\(\w+, ([-\d.]+), ([-\d.]+), ([-\d.]+), ([-\d.]+)\)/g)].map(([, name, ...box]) => [
      name,
      box.map(Number),
    ]),
  );
  /** One of them on the renders' grid, its colour already times its alpha. */
  const plate = async (name) => {
    const { data, w: W, h: H } = await unpack(page, readFileSync(join(TO, "handover", `${name}.webp`)));
    const [bx, by, bw, bh] = places[name];
    const [kx, ky] = [W / bw, H / bh];
    const [rx, ry] = [Math.max(1, kx / SCALE), Math.max(1, ky / SCALE)];
    const out = new Float32Array(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const sx = (BOX[0] + (x + 0.5) / SCALE - bx) * kx - 0.5;
        const sy = (BOX[1] + (y + 0.5) / SCALE - by) * ky - 0.5;
        const o = (y * w + x) * 4;
        let sum = 0;
        for (let j = Math.ceil(sy - ry); j <= sy + ry; j++)
          for (let i = Math.ceil(sx - rx); i <= sx + rx; i++) {
            const m = Math.max(0, 1 - Math.abs(i - sx) / rx) * Math.max(0, 1 - Math.abs(j - sy) / ry);
            if (m <= 0) continue;
            sum += m;
            if (i < 0 || j < 0 || i >= W || j >= H) continue;
            const at = (j * W + i) * 4;
            const a = data[at + 3] / 255;
            for (let q = 0; q < 3; q++) out[o + q] += data[at + q] * a * m;
            out[o + 3] += a * m;
          }
        if (sum) for (let q = 0; q < 4; q++) out[o + q] /= sum;
      }
    return out;
  };
  const lit = new Float32Array(w * h * 3);
  for (const name of ["room", ...Array.from({ length: 11 }, (_, hour) => `l${hour}`)]) {
    const more = await plate(name);
    for (let i = 0; i < lit.length; i++) lit[i] = Math.min(255, lit[i] + more[Math.floor(i / 3) * 4 + (i % 3)]);
  }
  const [year, halo] = [await plate("year"), await plate("halo")];
  const alpha = (i) => year[i * 4 + 3];
  keep("lit.f32", lit);
  keep(
    "there.f32",
    Float32Array.from({ length: w * h }, (_, i) => alpha(i)),
  );
  keep(
    "year.f32",
    lit.map((v, i) => v * (1 - alpha(Math.floor(i / 3))) + year[Math.floor(i / 3) * 4 + (i % 3)]),
  );
  keep(
    "halo.f32",
    lit.map((_, i) => halo[Math.floor(i / 3) * 4 + (i % 3)]),
  );
}

const size = [Math.round(BOX[2] * PACKED), Math.round(BOX[3] * PACKED)];
await side(6, showing, (pose) =>
  onACore("cell", { pose, view: BOX, w, h, scale: SCALE, size, glow: glowAt(pose), from: pose ? firstRow(pose) + 1 : 0 }, "./fall-parts.mjs"),
);
const cells = all.map((pose) => (showing.includes(pose) ? Buffer.from(read(`cell-${pose}.f32`)) : null));
const { bytes, cols } = await packPoses(page, cells, size[0], size[1], { quality: 0.62, most: 195 * 1024 });
await browser.close();
writePicture("fall", bytes);
say(`fall.webp: ${showing.length} poses of ${size[0]} × ${size[1]}, ${(bytes.length / 1024).toFixed(0)} KB`);

writeManifest(
  "handoverFall.ts",
  `// Handover Day at midnight: the linen on the wall is let go and falls behind the sofa, and the brass 2027 is there. Written here by scripts/handover/fall.mjs:
// path-traced poses of a simulated sheet of heavy linen in the light of all the lamps, one for each frame of the video (1/30 s apart), blurred as a camera
// would. The glow behind the year (\`halo\`) comes up in them as smoothstep(5.66, 6.25): draw it the same. They are clear wherever the linen and its shadow
// are not: lay them over \`year\` and its \`halo\`. Pose 0 is the linen still on the wall, exactly as in the lit room; the last pose is empty.
import fall from "./handover/fall.webp";
import type { Poses } from "./handoverPoses.ts";

export const FALL: Poses = { url: fall, x: ${BOX[0]}, y: ${BOX[1]}, w: ${BOX[2]}, h: ${BOX[3]}, cols: ${cols}, n: ${linen.poses}, from: ${FROM}, to: ${TILL} };
`,
);
