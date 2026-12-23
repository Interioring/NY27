// The pictures of the Handover Day room (src/midnight/project/handover/*.webp, all but the three of the
// linen) and their manifest, handoverPlates.ts, made from scene.glsl and grade.json alone.
//
//   node scripts/handover/room.mjs            the real thing: about 35 minutes, most of it the graphics chip's
//   node scripts/handover/room.mjs --quick    half the size and grainy, in 3 minutes
// and the options in kit.mjs. A light that is already rendered is not rendered again, so after a change
// to grade.json alone this takes a few minutes; a change to scene.glsl renders everything anew.
//
// How it works. Light adds up: the room is rendered under each of its fourteen lights alone, and any
// moment of the film is a sum of them, put through one tone curve (`develop` in kit.mjs). `room` is dusk
// and the hall light; each hour of the film turns on one more light, and l0 to l10 hold what each adds,
// so that drawing them one after the other with "lighter" gives the fully lit room.
import { ceilingOf } from "./ceiling.mjs";
import { FINE, QUICK, ROOM, YEAR, blur, foot, onACore, openBrowser, read, roomEdge, say, side, smooth, webp, writeManifest, writePicture } from "./kit.mjs";
import { trace } from "./trace.mjs";

// ——— What is rendered ———

/** The whole room far wider, for the sides of a desktop screen, which can be soft. */
const WIDE = [-1000, -60, 3080, 1240];
const SOFT = 0.3;
/** The eleven lights in the order the hours turn them on (l0 to l10). */
const ORDER = [2, 8, 9, 10, 13, 6, 7, 11, 3, 4, 5];
const MIDNIGHT = 12;
const upTo = (hour) => [0, 1, ...ORDER.slice(0, hour)];
const all = [...upTo(11), MIDNIGHT];
const n = (fine, quick) => (QUICK ? quick : fine);

const JOBS = {
  room: {
    view: ROOM,
    scale: FINE,
    samples: n(37, 11),
    boost: { 0: n(61, 13), 1: n(43, 11), 2: n(43, 11), 9: n(31, 11), 10: n(31, 11) },
    year: 0,
    text: "2026",
    sheet: 1,
    lights: upTo(11),
  },
  glow: { view: ROOM, scale: FINE, samples: n(23, 11), year: 1, lights: [MIDNIGHT] },
  year: { view: YEAR, scale: FINE, samples: n(37, 11), boost: { [MIDNIGHT]: n(73, 23) }, year: 1, lights: all },
  wall: { view: YEAR, scale: FINE, samples: n(23, 11), year: 0, lights: all },
  dusk: { view: WIDE, scale: SOFT, samples: n(43, 13), year: 0, text: "2026", sheet: 1, lights: upTo(0) },
  lit: { view: WIDE, scale: SOFT, samples: n(23, 7), year: 1, lights: all },
};
/** The light behind the year is the hardest to get clean, so there it is looked at once more, and longer. */
const CLOSE = { tag: "close", view: [180, 230, 730, 420], scale: 0.9, samples: 293, year: 1, lights: [MIDNIGHT], guides: false };

const sizeOf = (tag) => ({ w: Math.round(JOBS[tag].view[2] * JOBS[tag].scale), h: Math.round(JOBS[tag].view[3] * JOBS[tag].scale), scale: JOBS[tag].scale });

/** The samples a light's picture is made of, if they aren't its own alone (`together` in kit.mjs). */
function setsOf(tag, light) {
  const file = (from) => `${from}-g${light}.f32`;
  if (tag === "year" && light === MIDNIGHT && !QUICK) {
    const [x, y, w, h] = CLOSE.view;
    const box = [(x - YEAR[0]) * FINE, (y - YEAR[1]) * FINE, w * FINE, h * FINE].map(Math.round);
    return [
      { file: file("year"), weight: 0.2 },
      { file: file("close"), weight: 0.8, box },
    ];
  }
  // Above the figures the wall is the same with the year on it or without (to 2% at y 290), so there the two share their samples.
  if (light === MIDNIGHT || !["year", "wall"].includes(tag)) return undefined;
  const other = tag === "year" ? "wall" : "year";
  const weight = { year: 0.62, wall: 0.38 };
  return [
    { file: file(tag), weight: weight[tag] },
    { file: file(other), weight: weight[other], rows: [290, 330].map((y) => (y - YEAR[1]) * FINE) },
  ];
}

// ——— The moments of the film they make: each a sum of [job, light] ———

const by = (job, lights) => lights.map((light) => [job, light]);
const MOMENTS = [
  ...Array.from({ length: 12 }, (_, hour) => ({ name: `S${hour}`, of: "room", parts: by("room", upTo(hour)) })),
  { name: "S11glow", of: "room", parts: [...by("room", upTo(11)), ["glow", MIDNIGHT]] },
  { name: "year", of: "year", parts: by("year", upTo(11)) },
  { name: "yearLit", of: "year", parts: by("year", all) },
  { name: "wall", of: "wall", parts: by("wall", all) },
  { name: "wideDusk", of: "dusk", parts: by("dusk", upTo(0)) },
  { name: "wideLit", of: "lit", parts: by("lit", all) },
];

await trace([...Object.entries(JOBS).map(([tag, job]) => ({ tag, ...job })), ...(QUICK ? [] : [CLOSE])]);

const pictures = Object.entries(JOBS).flatMap(([tag, job]) => job.lights.map((light) => [tag, light]));
await side(6, pictures, async ([tag, light]) => {
  await onACore("denoise", { tag, light: `g${light}`, sets: setsOf(tag, light), lift: true, ...sizeOf(tag) });
  if (JOBS[tag].view !== YEAR) await onACore("calm", { tag, light, view: JOBS[tag].view, wide: JOBS[tag].view === WIDE, ...sizeOf(tag) }, "./ceiling.mjs");
});
say(`took the grain out of ${pictures.length} pictures`);

await side(5, MOMENTS, ({ name, of, parts }) => onACore("develop", { name, parts, ...sizeOf(of) }));
say(`developed ${MOMENTS.length} moments`);

// ——— Packing ———

/** The edges of the pictures that aren't the room itself (its own is `roomEdge` in kit.mjs). */
const wideEdge = (x, y) => smooth(-1000, -820, x) * (1 - smooth(1900, 2080, x)) * foot(y);
/**
 * The year (and the bare wall) lie over the room in this box, with soft edges but for the top one, which is where the
 * wall meets the ceiling: without the linen the ceiling gets far less light back from the wall, and a soft edge would
 * draw a dark band across it.
 */
const YEAR_BOX = [130, 160, 820, 560];
const yearEdge = (x, y) => smooth(132, 190, x) * (1 - smooth(884, 948, x)) * (y > 169.8 ? 1 : 0) * (1 - smooth(640, 718, y));

const QUALITY = { room: 0.92, l0: 0.93, l5: 0.92, l6: 0.92, l10: 0.92, year: 0.92, halo: 0.93, wall: 0.88, wideDusk: 0.9, wideLit: 0.92, light: 0.88 };
/** A light that reaches the whole room faintly is cut where it adds less than this (of 255); what is left out goes into the next one's picture. */
const FAINT = { l1: 4, l2: 4, l3: 4, l4: 3, l8: 3.5, l9: 3.5 };
/**
 * The plain ceiling shows every small loss of the packing, and the losses of eleven pictures add up to a weave. So
 * only the lights that matter there carry it, and the others leave their part to the next of these, a tenth of a
 * second or two later.
 */
const CEILING = ["l0", "l5", "l6", "l10", "halo"];

const browser = await openBrowser();
const page = await browser.newPage();
const packed = [];
/** Packs one picture (0 to 255, with an alpha of 0 to 1 or none) and gives back what it looks like once unpacked. */
async function pack(name, rgb, alpha, w, h, box) {
  const rgba = Buffer.alloc(w * h * 4, 255);
  for (let i = 0; i < w * h; i++) {
    for (let q = 0; q < 3; q++) rgba[i * 4 + q] = Math.min(255, Math.max(0, Math.round(rgb[i * 3 + q])));
    if (alpha) rgba[i * 4 + 3] = Math.round(255 * alpha[i]);
  }
  const { bytes, back } = await webp(page, rgba, w, h, QUALITY[name] ?? QUALITY.light);
  writePicture(name, bytes);
  packed.push({ name, box, w, h, size: bytes.length });
  return back;
}
const moment = (name) => read(`${name}.dev`);
/** A fade as one number a pixel. */
function edgeOf(fade, [x, y], w, h, scale) {
  const out = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out[j * w + i] = fade(x + (i + 0.5) / scale, y + (j + 0.5) / scale);
  return out;
}

// The room at dusk; then, on top of it, what each hour's light adds. Two sums are kept as the pictures go
// on: `meant` is the room they should show together, `shown` what they do show once packed. Whatever a
// picture loses in the packing over a wide area, the next one brings, so the fully lit room comes out true.
const { w, h } = sizeOf("room");
const N = w * h;
const edge = edgeOf(roomEdge, ROOM, w, h, FINE);
const ceiling = ceilingOf(read("room-normal.f32"), ROOM, w, h, FINE, 171);
const meant = new Float32Array(N * 3);
const shown = new Float32Array(N * 3);
{
  const dusk = moment("S0");
  const back = await pack("room", dusk, edge, w, h, ROOM);
  for (let i = 0; i < N; i++)
    for (let q = 0; q < 3; q++) {
      meant[i * 3 + q] = dusk[i * 3 + q] * edge[i];
      shown[i * 3 + q] = back[i * 4 + q] * (back[i * 4 + 3] / 255);
    }
}

/** What the packing has lost so far over wide areas: worked out at a third of the size, and soft. */
function lostSoFar() {
  const [W, H] = [Math.ceil(w / 3), Math.ceil(h / 3)];
  const small = new Float32Array(W * H * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let q = 0; q < 3; q++) small[(Math.floor(y / 3) * W + Math.floor(x / 3)) * 3 + q] += (meant[(y * w + x) * 3 + q] - shown[(y * w + x) * 3 + q]) / 9;
  const calm = blur(small, 1, W, H);
  const out = new Float32Array(N * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = Math.min(W - 1.001, Math.max(0, (x + 0.5) / 3 - 0.5));
      const v = Math.min(H - 1.001, Math.max(0, (y + 0.5) / 3 - 0.5));
      const [a, b] = [Math.floor(u), Math.floor(v)];
      const [fx, fy] = [u - a, v - b];
      const at = (b * W + a) * 3;
      for (let q = 0; q < 3; q++)
        out[(y * w + x) * 3 + q] = (calm[at + q] * (1 - fx) + calm[at + 3 + q] * fx) * (1 - fy) + (calm[at + W * 3 + q] * (1 - fx) + calm[at + W * 3 + 3 + q] * fx) * fy;
    }
  return out;
}

/** Pictures are cut on a grid of 10 frame units, so their places are whole numbers. */
const CELL = Math.round(10 * (QUICK ? 2 : 1) * FINE);
const COLS = w / CELL;
const ROWS = Math.ceil(h / CELL);

/** Packs what brings `meant` up to `target`. The `last` picture also makes good every small thing the others lost. */
async function addPicture(name, target, { faint, last = false } = {}) {
  const more = new Float32Array(N * 3);
  for (let i = 0; i < more.length; i++) more[i] = target[i] - meant[i];
  const spared = CEILING.includes(name) ? null : ceiling;
  if (spared) for (let i = 0; i < N; i++) if (spared[i]) for (let q = 0; q < 3; q++) more[i * 3 + q] *= 1 - spared[i];
  // where it adds anything to speak of
  const cells = new Float32Array(COLS * ROWS * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      cells[(Math.floor(y / CELL) * COLS + Math.floor(x / CELL)) * 3] += Math.max(more[i], more[i + 1], more[i + 2]) / (CELL * CELL);
    }
  const calm = blur(cells, 1, COLS, ROWS);
  let [left, top, right, foot] = [COLS, ROWS, 0, 0];
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++)
      if (calm[(y * COLS + x) * 3] > (faint ?? 0.6)) {
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        top = Math.min(top, y);
        foot = Math.max(foot, y + 1);
      }
  const margin = faint ? 5 : 1;
  left = Math.max(0, left - margin);
  top = Math.max(0, top - margin);
  right = Math.min(COLS, right + margin);
  foot = Math.min(ROWS, foot + margin);
  const [x0, y0] = [left * CELL, top * CELL];
  const W = right * CELL - x0;
  const H = Math.min(h, foot * CELL) - y0;
  // a picture cut through faint light ends softly there
  const soft = Math.round(60 * FINE);
  const fade = (x, y) =>
    !faint
      ? 1
      : (left ? smooth(0, soft, x + 0.5) : 1) *
        (right < COLS ? smooth(0, soft, W - x - 0.5) : 1) *
        (top ? smooth(0, soft, y + 0.5) : 1) *
        (foot < ROWS ? smooth(0, soft, H - y - 0.5) : 1);
  const lost = last ? meant.map((v, i) => v - shown[i]) : lostSoFar();
  const rgb = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const m = Math.fround(fade(x, y));
      const i = (y + y0) * w + x + x0;
      const back = m * (spared ? 1 - spared[i] : 1) * Math.min(1, edge[i]);
      for (let q = 0; q < 3; q++) {
        const adds = Math.max(0, more[i * 3 + q]) * m;
        rgb[(y * W + x) * 3 + q] = adds + lost[i * 3 + q] * back;
        meant[i * 3 + q] += adds;
      }
    }
  const back = await pack(name, rgb, null, W, H, [ROOM[0] + x0 / FINE, ROOM[1] + y0 / FINE, W / FINE, H / FINE]);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      for (let q = 0; q < 3; q++) {
        const i = ((y + y0) * w + x + x0) * 3 + q;
        shown[i] = Math.min(255, shown[i] + back[(y * W + x) * 4 + q]);
      }
}

for (let hour = 0; hour < 11; hour++) {
  const lit = moment(`S${hour + 1}`);
  for (let i = 0; i < N; i++) for (let q = 0; q < 3; q++) lit[i * 3 + q] *= edge[i];
  await addPicture(`l${hour}`, lit, { faint: FAINT[`l${hour}`] });
}
say("packed the room and its lights");

// Midnight: the brass year over the linen, the bare wall for a studio's logo, and the glow behind the year,
// which also lifts the whole room a little.
const brightest = moment("S11glow");
{
  const size = sizeOf("year");
  const [cx, cy] = [Math.round((YEAR_BOX[0] - YEAR[0]) * FINE), Math.round((YEAR_BOX[1] - YEAR[1]) * FINE)];
  const [W, H] = [Math.round(YEAR_BOX[2] * FINE), Math.round(YEAR_BOX[3] * FINE)];
  const inBox = (name) => {
    const from = moment(name);
    const out = new Float32Array(W * H * 3);
    for (let y = 0; y < H; y++) out.set(from.subarray(((y + cy) * size.w + cx) * 3, ((y + cy) * size.w + cx + W) * 3), y * W * 3);
    return out;
  };
  const fade = edgeOf(yearEdge, YEAR_BOX, W, H, FINE);
  const year = inBox("year");
  const glowing = inBox("yearLit");
  const back = await pack("year", year, fade, W, H, YEAR_BOX);
  await pack("wall", inBox("wall"), fade, W, H, YEAR_BOX);
  const target = Float32Array.from(brightest, (v, i) => v * edge[Math.floor(i / 3)]);
  const [px, py] = [Math.round((YEAR_BOX[0] - ROOM[0]) * FINE), Math.round((YEAR_BOX[1] - ROOM[1]) * FINE)];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = ((y + py) * w + x + px) * 3;
      const o = y * W + x;
      const a = fade[o];
      const b = back[o * 4 + 3] / 255;
      for (let q = 0; q < 3; q++) {
        target[i + q] = target[i + q] * (1 - a) + glowing[o * 3 + q] * a;
        meant[i + q] = meant[i + q] * (1 - a) + year[o * 3 + q] * a;
        shown[i + q] = shown[i + q] * (1 - b) + back[o * 4 + q] * b;
      }
    }
  await addPicture("halo", target, { last: true });
}

// The whole room far wider and softer, for the sides of a desktop screen.

/** The wide picture, height by height as bright as the crisp one where the two meet, at each side. */
function asBright(wide, size) {
  const gains = [
    [-88, 3.4],
    [1092, 3.3],
  ].map(([from, step]) => {
    const sums = new Float32Array(size.h * 3);
    for (let y = 0; y < size.h; y++) {
      const row = Math.min(h - 1, Math.floor((WIDE[1] + (y + 0.5) / size.scale - ROOM[1]) * FINE));
      for (let i = 0; i < 24; i++) {
        const x = from + i * step;
        const fine = (row * w + Math.min(w - 1, Math.floor((x - ROOM[0]) * FINE))) * 3;
        const soft = (y * size.w + Math.floor((x - WIDE[0]) * size.scale)) * 3;
        sums[y * 3] += brightest[fine] + brightest[fine + 1] + brightest[fine + 2];
        sums[y * 3 + 1] += wide[soft] + wide[soft + 1] + wide[soft + 2];
      }
    }
    const calm = blur(sums, 9, 1, size.h);
    return Array.from({ length: size.h }, (_, y) => Math.min(1.25, Math.max(0.85, calm[y * 3] / Math.max(1, calm[y * 3 + 1]))));
  });
  return wide.map((v, i) => {
    const [x, y] = [Math.floor(i / 3) % size.w, Math.floor(i / 3 / size.w)];
    const right = smooth(0, 1080, WIDE[0] + (x + 0.5) / size.scale);
    return Math.min(255, v * (gains[0][y] * (1 - right) + gains[1][y] * right));
  });
}
/** The film shows it only beyond the frame, and looks 40 units into it to match the two: the rest is left out of focus, so the sides get the bytes. */
function softMiddle(wide, size) {
  const soft = blur(wide, 14, size.w, size.h);
  return wide.map((v, i) => {
    const x = WIDE[0] + ((Math.floor(i / 3) % size.w) + 0.5) / size.scale;
    return v + (soft[i] - v) * smooth(48, 90, x) * (1 - smooth(990, 1032, x));
  });
}
for (const [name, job] of [
  ["wideDusk", "dusk"],
  ["wideLit", "lit"],
]) {
  const size = sizeOf(job);
  const wide = name === "wideLit" ? asBright(moment(name), size) : moment(name);
  await pack(name, softMiddle(wide, size), edgeOf(wideEdge, WIDE, size.w, size.h, size.scale), size.w, size.h, WIDE);
}
await browser.close();

// ——— The manifest ———

const names = ["room", ...Array.from({ length: 11 }, (_, k) => `l${k}`), "year", "halo", "wall", "wideDusk", "wideLit"];
const boxOf = (name) =>
  packed
    .find((p) => p.name === name)
    .box.map((v) => Math.round(v * 100) / 100)
    .join(", ");
writeManifest(
  "handoverPlates.ts",
  `// The pictures of the Handover Day room, rendered one light at a time and written here by scripts/handover/room.mjs: where each one goes, in frame units.
// \`room\` is the room at dusk with the hall light on and the linen on the wall; \`l0\` to \`l10\` are what each of the eleven lights adds to it, drawn
// in order with "lighter"; \`year\` lies over that once the linen is gone, \`halo\` is the light behind it ("lighter": the glow on the wood, and the
// little it lifts the whole room), \`wall\` the bare walnut; \`wideDusk\` and \`wideLit\` are the whole room far wider and softer, for the sides of a wide screen.
${names.map((name) => `import ${name} from "./handover/${name}.webp";`).join("\n")}

/** A picture and its place in the frame. */
export interface Plate { readonly url: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number }

const at = (url: string, x: number, y: number, w: number, h: number): Plate => ({ url, x, y, w, h });

export const PLATES = {
${names.map((name) => `  ${name}: at(${name}, ${boxOf(name)}),`).join("\n")}
} as const satisfies Readonly<Record<string, Plate>>;
`,
);
for (const { name, w, h, size } of packed)
  console.log(`        ${name.padEnd(9)} ${String(w).padStart(4)} × ${String(h).padEnd(4)}  ${(size / 1024).toFixed(1).padStart(6)} KB`);
say(`packed ${packed.length} pictures, ${(packed.reduce((sum, p) => sum + p.size, 0) / 1024).toFixed(0)} KB together`);
