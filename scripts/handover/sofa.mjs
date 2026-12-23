// The linen over the sofa of Handover Day: sofa.webp, its poses in one picture; sofaRest.webp, the first of
// them sharper, because it lies there for a second and a half; and their manifest, handoverSofa.ts.
//
//   node scripts/handover/sofa.mjs            the real thing: about 10 minutes
//   node scripts/handover/sofa.mjs --quick    small and grainy, in 2 minutes
// and the options in kit.mjs. The cloth is moved first (sofa-cloth.mjs): 2 minutes, the first time and whenever
// that file has changed.
//
// How it works. Each pose is rendered in the room at dusk with the hall light on, which is how the room is when
// the linen goes, blurred as a camera would, and only round the place where it is. The room is rendered without
// it too, and a pose is what differs between the two: the linen's own picture where it covers the room, clear
// where it doesn't, and a soft darkness where its shadow falls, so the film can lay it over the room it has.
import { QUICK, inFrame, onACore, openBrowser, packPoses, poseOf, read, roomEdge, say, side, smooth, webp, writeManifest, writePicture } from "./kit.mjs";
import { sofaLinen } from "./sofa-cloth.mjs";
import { trace } from "./trace.mjs";

// ——— What is rendered ———

const n = (fine, quick) => (QUICK ? quick : fine);
/** Where in the frame the linen goes, and pixels to a frame unit. */
const MOVING = { view: [0, 440, 1170, 600], scale: n(0.5, 0.3) };
const LYING = { view: [0, 520, 1170, 500], scale: n(0.9, 0.4) };
/** Pose 0 is this moment of the film, and each pose a frame of a 30-frames-a-second video. */
const FROM = 44 / 30;

const linen = await sofaLinen();
const sizeOf = ({ view, scale }) => ({ w: Math.round(view[2] * scale), h: Math.round(view[3] * scale) });

/** The part of a picture where a pose is, with room for its shadow, in whole pixels; null once it has left the frame. */
function placeOf(pose, whole) {
  const { view, scale } = whole;
  const bytes = poseOf(linen, pose);
  const p = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
  let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9];
  for (let i = 0; i < p.length; i += 3) {
    const [x, y, far] = inFrame(p[i], p[i + 1], p[i + 2]);
    if (far < 0.4 || x > 1175) continue;
    [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
  }
  if (x0 > 1165) return null;
  const { w, h } = sizeOf(whole);
  const left = Math.max(0, Math.floor((x0 - 95 - view[0]) * scale));
  const top = Math.max(0, Math.floor((y0 - 40 - view[1]) * scale));
  const right = Math.min(w, Math.ceil((Math.max(x1, x0 + 40) + 80 - view[0]) * scale));
  const under = Math.min(h, Math.ceil((y1 + 45 - view[1]) * scale));
  return { left, top, w: right - left, h: under - top };
}

const ROOM = { year: 0, text: "2026", sheet: 1, linen: "SOFA", lights: [0, 1], guideSamples: [n(12, 4), n(12, 4), n(37, 8)] };
/** The hall light needs fewer samples than the dusk. What stands still is looked at longer. */
const LONG = { samples: n(53, 7), boost: { 1: n(23, 5) } };
const SHORT = { samples: n(37, 5), boost: { 1: n(13, 3) } };
const posed = (tag, pose, whole, how) => {
  const place = placeOf(pose, whole);
  if (!place) return null;
  const { view, scale } = whole;
  const { left, top, w, h } = place;
  return {
    ...ROOM,
    ...how,
    tag,
    scale,
    view: [view[0] + left / scale, view[1] + top / scale, w / scale, h / scale],
    off: [left, sizeOf(whole).h - top - h],
    mesh: { ...linen, pose, fine: 1, crumple: 0.0012 },
    place,
  };
};
const moving = { ...ROOM, ...LONG, tag: "sofa-room", ...MOVING };
const lying = { ...ROOM, ...LONG, tag: "lying-room", ...LYING };
/** The last one is empty: the linen is gone. */
const poses = Array.from({ length: linen.poses }, (_, k) => (k < linen.poses - 1 ? posed(`sofa-${k}`, k, MOVING, k ? SHORT : LONG) : null));
const rest = posed("lying", 0, LYING, LONG);
const jobs = [moving, lying, rest, ...poses].filter(Boolean);

await trace(jobs.map(({ place, ...job }) => job));
await side(6, jobs, async (job) => {
  const size = { ...sizeOf(job), scale: job.scale };
  for (const light of job.lights) await onACore("denoise", { tag: job.tag, light: `g${light}`, ...size });
  await onACore("develop", { name: job.tag, parts: job.lights.map((light) => [job.tag, light]), ...size });
});
say(`developed ${jobs.length} pictures`);

// ——— A pose, cut out ———

/** A soft blur, r pixels wide, in which each place counts for its `weight`: where there is none, it is filled from what lies round it. */
function soft(image, weight, r, w, h) {
  const k = Array.from({ length: 4 * r + 1 }, (_, i) => Math.exp(-((i - 2 * r) ** 2) / (2 * r * r)));
  let from = [image, weight];
  for (const [step, at, end] of [
    [1, (i) => i % w, w],
    [w, (i) => Math.floor(i / w), h],
  ]) {
    const to = [new Float32Array(w * h), new Float32Array(w * h)];
    for (let i = 0; i < w * h; i++) {
      let a = 0;
      let b = 0;
      const p = at(i);
      for (let d = Math.max(-2 * r, -p); d <= Math.min(2 * r, end - 1 - p); d++) {
        const q = k[d + 2 * r] * from[1][i + d * step];
        a += q * from[0][i + d * step];
        b += q;
      }
      to[0][i] = b > 1e-6 ? a / b : 0;
      to[1][i] = b;
    }
    from = to;
  }
  return from[0];
}

const picture = (name) => read(`${name}.dev`).map((v) => v / 255);

/** Its colour and how much it hides, 0 to 1, over the whole picture's pixels. `alone`: without its shadow. */
function cutOut(job, whole, room, alone = false) {
  const { view, scale } = whole;
  const { w, h } = sizeOf(whole);
  const N = w * h;
  const { place } = job;
  // the room with the linen in it, how much of each pixel the linen covers, and which pixels were rendered
  const seen = Float32Array.from(room);
  const cover = new Float32Array(N);
  const rendered = new Float32Array(N);
  const colour = picture(job.tag);
  const depth = read(`${job.tag}-depth.f32`);
  for (let y = 0; y < place.h; y++)
    for (let x = 0; x < place.w; x++) {
      const from = (y * place.w + x) * 3;
      const i = (y + place.top) * w + x + place.left;
      for (let q = 0; q < 3; q++) seen[i * 3 + q] = colour[from + q];
      cover[i] = depth[from + 2];
      rendered[i] = 1;
    }
  // what the linen darkens round itself, taken only where it doesn't cover anything
  const level = (image, i) => image[i * 3] * 0.3 + image[i * 3 + 1] * 0.59 + image[i * 3 + 2] * 0.11;
  const clear = Float32Array.from(cover, (c, i) => (rendered[i] && c < 0.004 ? 1 : 0));
  const everywhere = new Float32Array(N).fill(1);
  const share = new Float32Array(N);
  const levels = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const [now, before] = [level(seen, i), level(room, i)];
    share[i] = Math.max(0, 1 - now / Math.max(before, 0.02));
    levels[i] = Math.max(0, before - now) * 255;
  }
  const shadowOf = (r) => {
    const by = soft(levels, clear, r, w, h);
    return soft(share, clear, r, w, h).map((v, i) => v * smooth(1.5, 5, by[i]));
  };
  // near the linen as it is, carried on under it; further away, and beyond what was rendered, softer and softer
  const wide = Math.round(20 * scale);
  const [near, far] = [shadowOf(Math.max(1, Math.round(4.5 * scale))), shadowOf(wide)];
  const close = soft(cover, everywhere, Math.round(34 * scale), w, h);
  const known = soft(rendered, everywhere, wide, w, h);
  // the linen and one pixel round it
  const grown = new Float32Array(N);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++)
        for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++)
          grown[y * w + x] = Math.max(grown[y * w + x], cover[j * w + i] * (i !== x && j !== y ? 0.7 : 1));
  // bright linen throws light back on what stands round it, which the film's room doesn't have: off the edge with it, or it shows as a thin line
  for (let q = 0; q < 3; q++) {
    const back = soft(
      Float32Array.from(share, (_, i) => seen[i * 3 + q] - room[i * 3 + q]),
      clear,
      Math.max(1, Math.round(4.5 * scale)),
      w,
      h,
    );
    for (let i = 0; i < N; i++) if (grown[i] > 0) seen[i * 3 + q] -= (1 - Math.min(1, cover[i])) * Math.max(0, back[i]);
  }
  const out = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const by = rendered[i] ? smooth(0.004, 0.08, close[i]) : 0;
    const shadow = alone ? 0 : (near[i] * by + far[i] * (1 - by)) * smooth(0, 0.5, known[i]);
    let a = shadow;
    if (grown[i] >= 0.004) {
      a = cover[i] > 0.985 ? 1 : Math.max(smooth(0, 0.028, grown[i]), shadow);
      // the colour that, laid over the room this much, gives what was rendered
      for (let q = 0; q < 3; q++) out[i * 4 + q] = Math.min(1, Math.max(0, (seen[i * 3 + q] - (1 - a) * room[i * 3 + q]) / a));
    }
    const x = view[0] + ((i % w) + 0.5) / scale;
    const y = view[1] + (Math.floor(i / w) + 0.5) / scale;
    out[i * 4 + 3] = Math.max(0, a - 12 / 255) * (255 / 243) * roomEdge(x, y);
  }
  return out;
}

/** The smallest box round everything that shows in these pictures, with a clear border for the cells to fade in. */
function boxOf(pictures, w, h, border) {
  let [x0, x1, y0, y1] = [w, 0, h, 0];
  for (const p of pictures)
    for (let i = 0; i < w * h; i++)
      if (p[i * 4 + 3] > 0.02) {
        const [x, y] = [i % w, Math.floor(i / w)];
        [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x + 1), Math.min(y0, y), Math.max(y1, y + 1)];
      }
  [x0, y0] = [Math.max(0, x0 - border), Math.max(0, y0 - border)];
  return { x0, y0, w: Math.min(w, x1 + border) - x0, h: Math.min(h, y1 + border) - y0 };
}
/** That box of one of them as bytes, its border clear, so nothing of it shows at a neighbour's edge. */
function cellOf(p, width, { x0, y0, w, h }) {
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const from = ((y + y0) * width + x + x0) * 4;
      const a = p[from + 3] * smooth(0, 16, Math.min(x, y, w - 1 - x, h - 1 - y));
      if (a <= 0.002) continue;
      for (let q = 0; q < 3; q++) out[(y * w + x) * 4 + q] = Math.round(255 * p[from + q]);
      out[(y * w + x) * 4 + 3] = Math.round(255 * a);
    }
  return out;
}

// ——— Packing ———

const browser = await openBrowser();
const page = await browser.newPage();
const num = (v, places = 3) => String(Number(v.toFixed(places)));
const at = ({ view, scale }, box) => `x: ${num(view[0] + box.x0 / scale)}, y: ${num(view[1] + box.y0 / scale)}, w: ${num(box.w / scale)}, h: ${num(box.h / scale)}`;

let sheet;
{
  const { w, h } = sizeOf(MOVING);
  const room = picture("sofa-room");
  const cut = poses.map((job) => job && cutOut(job, MOVING, room));
  const box = boxOf(cut.filter(Boolean), w, h, 17);
  const { bytes, cols } = await packPoses(
    page,
    cut.map((p) => p && cellOf(p, w, box)),
    box.w,
    box.h,
    { quality: 0.74, most: 260 * 1024 },
  );
  writePicture("sofa", bytes);
  sheet = `${at(MOVING, box)}, cols: ${cols}, n: ${linen.poses}, from: ${num(FROM, 6)}, to: ${num(FROM + (linen.poses - 1) / 30, 6)}`;
  say(`sofa.webp: ${linen.poses} poses of ${box.w} × ${box.h}, ${(bytes.length / 1024).toFixed(0)} KB`);
}
let single;
{
  const { w, h } = sizeOf(LYING);
  const cut = cutOut(rest, LYING, picture("lying-room"), true);
  const box = boxOf([cut], w, h, 17);
  const { bytes } = await webp(page, cellOf(cut, w, box), box.w, box.h, 0.78);
  writePicture("sofaRest", bytes);
  single = at(LYING, box);
  say(`sofaRest.webp: ${box.w} × ${box.h}, ${(bytes.length / 1024).toFixed(0)} KB`);
}
await browser.close();

writeManifest(
  "handoverSofa.ts",
  `// The linen drawn off the sofa in Handover Day, written here by scripts/handover/sofa.mjs: moved as cloth, then path traced in the room at dusk with
// the hall light on, one pose for every frame of a 30-a-second video. Pose 0 lies at rest; the last is empty.
import sofa from "./handover/sofa.webp";
import sofaRest from "./handover/sofaRest.webp";
import type { Plate } from "./handoverPlates.ts";
import type { Poses } from "./handoverPoses.ts";

export const SOFA: Poses = { url: sofa, ${sheet} };

/** Pose 0, the linen at rest, sharper: it lies there for the film's first second and a half. The cloth alone: its shadow is pose 0's. */
export const SOFA_REST: Plate = { url: sofaRest, ${single} };
`,
);
