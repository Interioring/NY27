/**
 * What lives in the Handover Day room. The room itself is a set of pictures (handoverPlates.ts); these
 * three make it breathe: the room running on beyond the frame on a wide screen, the front door letting
 * the hall light in, and afterwards the small things: the lamp's breath, dust in the light, a sweep and
 * rare glints on the brass year, the keys on the table, and a grain too fine to see.
 */
import { PLATES } from "./handoverPlates.ts";
import type { Picture } from "./pictures.ts";
import { E, FONT_DISPLAY, TAU, W, additive, clamp01, edges, glow, layer, lerp, mulberry32, pool, rgba, seg, type RoomEnv } from "./kit.ts";

/** How lit the room is: the eleven hour lights 0..1 in the order of l0..l10 (they may go a touch over 1 as they come on), the glow behind 2027, the hall light from the front door. */
export interface Lights {
  readonly hours: readonly number[];
  readonly halo: number;
  readonly hall: number;
}

type C = CanvasRenderingContext2D;
const smooth = (x: number) => x * x * (3 - 2 * x);

/** How far beyond the frame's side a place is: 0 where the crisp pictures end, 1 where the room is lost, on the left where the curtain ends, on the right along the bare wall. */
const beyond = (x: number) => clamp01(x < W / 2 ? (-90 - x) / 480 : (x - W - 90) / 740);
/**
 * How much of the room is there, for a column of it: all of it in the frame, less and less of it beyond,
 * until it is lost in the film's own night. Its foot fades as the pictures' does, and climbs towards the sides.
 */
function there(x: number) {
  const out = beyond(x);
  const most = 1 - smooth(out);
  const climb = 330 * Math.pow(out, 1.4);
  return (y: number) => most * (1 - smooth(clamp01((y - 985 + climb) / (105 + 0.7 * climb))));
}

// ——— Beyond the frame ———

/** What each of the eleven lights gives the picture's left and right edge, as a share of all they give it (measured on the pictures). */
const LEFT = [0.578, 0.012, 0.011, 0.007, 0.038, 0.013, 0.011, 0.187, 0.07, 0.044, 0.029] as const;
const RIGHT = [0.158, 0.067, 0.065, 0.06, 0.256, 0.012, 0.028, 0.129, 0.03, 0.051, 0.144] as const;
const share = (of: readonly number[], hours: readonly number[]) => clamp01(of.reduce((sum, w, i) => sum + w * (hours[i] ?? 0), 0));

/** What the crisp pictures show along their left and right edge with every light on, 120 units of height to a colour, from the top of the frame down (measured on them). */
const EDGE = [["b18f70", "ad8d72", "9d7f6a", "a38570", "a38165", "b18d64", "a9835b", "8f5d39"], ["946c4e", "7f5a43", "8c654b", "946b4f", "9a7052", "8c6244", "7b4f31", "754122"]] as const;
/** What the wide picture has less of (or more) at those edges: the crisp ones keep the light the white linen throws about. */
function missing({ data, width, height }: ImageData, side: 0 | 1) {
  const { x, y, w, h } = PLATES.wideDusk;
  const from = Math.round((((side ? W - 40 : 0) - x) / w) * width);
  const to = Math.round((((side ? W : 40) - x) / w) * width);
  const row = (Y: number) => Math.round(((Y - y) / h) * height);
  return EDGE[side].map((colour, k) => {
    const sum = [0, 0, 0];
    const n = (to - from) * (row(120 * k + 120) - row(120 * k));
    for (let j = row(120 * k); j < row(120 * k + 120); j++) for (let i = from; i < to; i++) for (let q = 0; q < 3; q++) sum[q]! += data[(j * width + i) * 4 + q]!;
    return sum.map((v, q) => parseInt(colour.slice(2 * q, 2 * q + 2), 16) - v / n);
  });
}

/** Takes out the single bright specks a rendered picture keeps on the plain walls: beyond the frame nothing outshines all that is round it. */
function unspeck({ data, width, height }: ImageData) {
  const { x, w } = PLATES.wideDusk;
  const round = [4, -4, 4 * width, -4 * width, 3 * width + 3, 3 * width - 3, 3 - 3 * width, -3 - 3 * width];
  const light = new Float32Array(width * height);
  for (let i = 0; i < light.length; i++) light[i] = data[i * 4]! * 0.3 + data[i * 4 + 1]! * 0.59 + data[i * 4 + 2]! * 0.11;
  for (let j = 4; j < height - 4; j++) {
    for (const [from, to] of [[4, Math.round((-x / w) * width)], [Math.round(((W - x) / w) * width), width - 4]] as const) {
      for (let i = j * width + from; i < j * width + to; i++) {
        const own = light[i]!;
        let most = 0;
        for (let n = 0; n < 8 && most < own; n++) most = Math.max(most, light[i + round[n]!]!);
        if (own > most) for (let q = i * 4; q < i * 4 + 3; q++) data[q] = (data[q]! * most) / own;
      }
    }
  }
}

/** The wide picture as the sides show it, lost in the night; with `lit`, what the lights add to it, brought to the crisp pictures where they meet. */
const sides = (dusk: Picture, lit?: Picture) => {
  const { x, y, w, h } = PLATES.wideDusk;
  return layer(`handoverLife:${lit ? "lit" : "dusk"}`, w, h, (c) => {
    const read = (im: Picture) => {
      c.clearRect(0, 0, w, h);
      c.drawImage(im, 0, 0, w, h);
      return c.getImageData(0, 0, c.canvas.width, c.canvas.height);
    };
    try {
      const under = read(dusk);
      const over = lit && read(lit);
      if (over) unspeck(over);
      const short = over && [missing(over, 0), missing(over, 1)];
      const im = over ?? under;
      const a = under.data;
      const d = im.data;
      const columns = Array.from({ length: im.width }, (_, k) => {
        const X = x + ((k + 0.5) * w) / im.width;
        const side = X < W / 2 ? 0 : 1;
        return {
          side,
          there: there(X),
          // where the crisp picture fades in over it, only as much as that leaves open
          crisp: smooth(clamp01((side ? W + 90 - X : X + 90) / 80)),
          near: 1 - smooth(clamp01((side ? X - W : -X) / 520)),
        };
      });
      for (let j = 0, i = 0; j < im.height; j++) {
        const Y = y + ((j + 0.5) * h) / im.height;
        const top = smooth(clamp01((Y - y) / 60));
        const v = Math.min(7, Math.max(0, Y / 120 - 0.5));
        const less = short?.map((of) => of[Math.floor(v)]!.map((from, q) => lerp(from, of[Math.min(7, Math.floor(v) + 1)]![q]!, v % 1)));
        for (let k = 0; k < im.width; k++, i += 4) {
          const { side, there, crisp, near } = columns[k]!;
          const all = crisp < 1 ? there(Y) : 0;
          const keep = (top * all * (1 - crisp)) / (1 - crisp * all);
          if (less) {
            const by = less[side]!;
            for (let q = 0; q < 3; q++) d[i + q] = keep && Math.max(0, d[i + q]! - a[i + q]! + near * by[q]!) * keep;
            d[i + 3] = 255;
          } else d[i + 3] = 255 * keep;
        }
      }
      c.putImageData(im, 0, 0);
    } catch {
      // no pixels to read here: the sides stay night
      c.clearRect(0, 0, w, h);
    }
  }, 0.3);
};

/** Wide screens: the room beyond the frame. Film calls it first, under the crisp picture. */
export function beside(env: RoomEnv, on: Lights, dusk: Picture | undefined, lit: Picture | undefined): void {
  // the renderer's edges have 40 units to spare: on a phone nothing shows beyond the frame
  if (!dusk || (env.left > -41 && env.right < W + 41)) return;
  const { c } = env;
  const { x, y, w, h } = PLATES.wideDusk;
  const half = (im: HTMLCanvasElement, from: number, to: number) => c.drawImage(im, ((from - x) / w) * im.width, 0, ((to - from) / w) * im.width, im.height, from, y, to - from, h);
  const both = (im: HTMLCanvasElement, left: number, right: number) => {
    const base = c.globalAlpha;
    c.globalAlpha = base * left;
    if (left > 0) half(im, x, 0);
    c.globalAlpha = base * right;
    if (right > 0) half(im, W, x + w);
    c.globalAlpha = base;
  };
  both(sides(dusk), 1, 1);
  if (lit) additive(c, () => both(sides(dusk, lit), share(LEFT, on.hours), share(RIGHT, on.hours)));
}

// ——— The front door ———

/** The room before the hall light: what is left of its red, on a grid over the whole of it (0 to z: 0.20 to 0.90), measured on the pictures' own two lights. Green and blue keep more of theirs, so it is cool, and darkest far from the window. */
const DUSK = "359aadutroljgecaggeb97359aadvusqnligedggeb97359aacrvusqnkihghgeb9726aabcalsromkiiljheca826bcdeablmjgdafmkifdb938ddfgdjonkheagmligecb3chijljiomjgd9fnljhfdc3fllnomknjkia8bmmkigfd4gmnnmenrpkgea8ilkjhgf4hmjegqsrspc579beijihg4ccakrspnkhc978899chhg";
const GRID = { x: -700, y: -280, dx: 120, dy: 140, cols: 22, rows: 11 } as const;
/** The room's pictures and their wide sides, in small squares: the light on it is worked out for each. */
const ROOM = { x: -1000, y: -280, w: 3080, h: 1390, step: 10 } as const;

/**
 * When the hall light gets to a place, in the door's own measure. The front door is behind us to the right, so
 * its wedge of light swings from there to the left, over the floor first and then up the walls: we look along
 * the line of sight (metres; the camera the pictures were made with) to the floor, ceiling or wall it meets,
 * and take that place's angle at the door, and its height.
 */
function order(x: number, y: number) {
  const dx = (x - 540) / 1085.6;
  const dy = (517 - y) / 1085.6;
  const far = Math.min(4.6, dy < 0 ? -1.2 / dy : 1.42 / dy, 1.9 / Math.abs(dx));
  return Math.max(-0.12, -Math.atan2(far * dx - 1.25, 0.3 + far)) + 0.105 * (1.2 + far * dy);
}

/** The dusk over a part of the room (a run of columns of its squares): its colour, how much of it there is, and when the light comes; `open` is how far the door was open when it was painted last. */
interface Dim {
  open: number;
  readonly there: Float32Array;
  readonly when: Float32Array;
  readonly last: number;
  readonly dusk: C;
  readonly crest: C;
  readonly dark: ImageData;
  readonly warm: ImageData;
}
/** One for each width the film is drawn at: the page plays it while its video is being made. */
const dims = new Map<string, Dim>();
const ROWS = ROOM.h / ROOM.step;

/** A cloth's weights: four neighbours of a place between two points of the grid. */
const cloth = (f: number) => [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6] as const;

function dimOver(from: number, to: number): Dim | null {
  const key = `${from}-${to}`;
  const known = dims.get(key);
  if (known) return known;
  if (typeof document === "undefined") return null;
  const cols = to - from;
  const small = () => {
    const cv = document.createElement("canvas");
    cv.width = cols;
    cv.height = ROWS;
    return cv.getContext("2d");
  };
  const dusk = small();
  const crest = small();
  const dark = dusk?.createImageData(cols, ROWS);
  const warm = crest?.createImageData(cols, ROWS);
  if (!dusk || !crest || !dark?.data || !warm?.data) return null;
  const share = Array.from(DUSK, (d) => 0.2 + 0.02 * parseInt(d, 36));
  const cooler = Array.from({ length: 256 }, (_, i) => [255 * Math.pow(i / 255, 0.69), 255 * Math.pow(i / 255, 0.31)] as const);
  const amount = new Float32Array(cols * ROWS);
  const when = new Float32Array(cols * ROWS);
  const row = new Float32Array(GRID.cols);
  /** A place on the grid: the four points round it and their weights. */
  const on = (at: number, n: number) => [cloth(at - Math.floor(at)), [-1, 0, 1, 2].map((k) => Math.min(n - 1, Math.max(0, Math.floor(at) + k)))] as const;
  const columns = Array.from({ length: cols }, (_, k) => {
    const x = ROOM.x + (from + k + 0.5) * ROOM.step;
    return { x, there: there(x), on: on((x - GRID.x) / GRID.dx, GRID.cols), night: lerp(0.2, 0.5, beyond(x)) };
  });
  let last = 0;
  for (let j = 0, i = 0; j < ROWS; j++) {
    const y = ROOM.y + (j + 0.5) * ROOM.step;
    const [by, rows] = on((y - GRID.y) / GRID.dy, GRID.rows);
    for (let m = 0; m < GRID.cols; m++) row[m] = by.reduce((sum, k, n) => sum + k * share[rows[n]! * GRID.cols + m]!, 0);
    for (let k = 0; k < cols; k++, i++) {
      const at = columns[k]!;
      const [w, m] = at.on;
      const red = Math.round(255 * (w[0] * row[m[0]!]! + w[1] * row[m[1]!]! + w[2] * row[m[2]!]! + w[3] * row[m[3]!]!));
      dark.data[i * 4] = red;
      dark.data[i * 4 + 1] = cooler[red]![0];
      dark.data[i * 4 + 2] = cooler[red]![1];
      warm.data[i * 4] = 92;
      warm.data[i * 4 + 1] = 58;
      warm.data[i * 4 + 2] = 26;
      // where the room is half gone the night shows through it, and that is not to be dimmed
      const keep = at.there(y);
      amount[i] = (255 * keep) / (keep + at.night * (1 - keep));
      when[i] = order(at.x, y);
      if (keep > 0.02 && when[i]! > last) last = when[i]!;
    }
  }
  if (dims.size > 2) dims.clear();
  const d = { open: -1, there: amount, when, last, dusk, crest, dark, warm };
  dims.set(key, d);
  return d;
}

/** How soft the light's front is, in the door's measure: about 450 units on the wall. */
const SOFT = 0.36;

/** The front door: dusk before 0.5, the hall light sweeping in until 1.15 (a multiply layer over the picture and the sides). Film calls it after the sofa's linen. */
export function door(env: RoomEnv, on: Lights): void {
  const open = clamp01(on.hall);
  if (open >= 1) return;
  const { c } = env;
  const e = edges(env);
  const from = Math.max(0, Math.floor((e.left - ROOM.x) / ROOM.step));
  const to = Math.min(ROOM.w / ROOM.step, Math.ceil((e.right - ROOM.x) / ROOM.step));
  const d = to > from ? dimOver(from, to) : null;
  if (!d) return;
  // the front: behind it the light is there, and for a moment a touch more of it than stays
  const front = lerp(-0.12 - SOFT, d.last, Math.pow(open, 0.8));
  const swell = 90 * smooth(clamp01(open / 0.12)) * smooth(clamp01((1 - open) / 0.45));
  if (d.open !== open) {
    d.open = open;
    const dusk = d.dark.data;
    const crest = d.warm.data;
    for (let i = 0, k = 3; i < d.when.length; i++, k += 4) {
      const ahead = (d.when[i]! - front) / SOFT;
      const dark = ahead >= 1 ? 1 : ahead <= 0 ? 0 : smooth(ahead);
      dusk[k] = d.there[i]! * dark;
      crest[k] = ahead >= 1 || ahead < -1.6 ? 0 : (d.there[i]! / 255) * swell * (1 - dark) * smooth(clamp01(1 + ahead / 1.6));
    }
    d.dusk.putImageData(d.dark, 0, 0);
    d.crest.putImageData(d.warm, 0, 0);
  }
  const x = ROOM.x + from * ROOM.step;
  const w = (to - from) * ROOM.step;
  c.save();
  c.imageSmoothingQuality = "high";
  for (const [by, layer] of [["multiply", d.dusk], ["color-dodge", d.crest]] as const) {
    // empty until the door opens, but laid all the same: its way of drawing is then ready before anything moves
    if (layer === d.crest && swell <= 0 && open > 0) continue;
    c.globalCompositeOperation = by;
    c.drawImage(layer.canvas, x, ROOM.y, w, ROOM.h);
    // a very tall phone sees above the pictures, where the ceiling runs on
    if (e.top < ROOM.y) c.drawImage(layer.canvas, 0, 0, to - from, 1, x, e.top, w, ROOM.y - e.top);
  }
  c.restore();
}

// ——— The small things ———

const LAMP = { x: 161, top: 414, y: 454, foot: 493, floor: 833 } as const;
/** The brass figures as the pictures have them: each one's middle, their line and size. */
const FIGURES = [["2", 296], ["0", 463.2], ["2", 631.4], ["7", 784]] as const;
const YEAR_Y = 557.7;
const YEAR_FONT = `700 254.4px ${FONT_DISPLAY}`;

/** A slow, uneven breath, 0 to 1. */
const breath = (t: number, at: number) => 0.5 + 0.32 * Math.sin(t * 0.83 + at) + 0.18 * Math.sin(t * 1.37 + at * 2.3);

/** Something that shines now and then: once in `every` seconds, for `long` of them, first at `at`. */
const now = (t: number, every: number, at: number, long: number) => {
  const k = (((t - at) % every) + every) % every;
  return k < long ? Math.pow(Math.sin((k / long) * Math.PI), 2) : 0;
};

/** A glint on metal as a camera sees it: a small soft bright point, a faint bloom round it and the last trace of a streak. */
const point = () =>
  layer("handoverLife:glint", 96, 96, (c, w) => {
    const im = c.createImageData(w, w);
    if (!im?.data) return;
    for (let i = 0; i < w * w; i++) {
      const x = ((i % w) + 0.5) / (w / 2) - 1;
      const y = (Math.floor(i / w) + 0.5) / (w / 2) - 1;
      const r = Math.hypot(x, y);
      const light = (1.1 * Math.exp(-((r / 0.06) ** 2)) + 0.26 * Math.exp(-((r / 0.17) ** 2)) + 0.13 * Math.exp(-r / 0.24) + 0.08 * Math.exp(-Math.abs(x) / 0.3 - (y / 0.02) ** 2)) * smooth(clamp01((1 - r) * 2));
      im.data.set([255, lerp(206, 248, clamp01(light)), lerp(132, 226, clamp01(light)), 255 * clamp01(light)], i * 4);
    }
    c.putImageData(im, 0, 0);
  }, 1);
/** A glint, its bloom `r` units in reach. */
function glint(c: C, x: number, y: number, r: number, a: number) {
  if (a <= 0.01 || typeof document === "undefined") return;
  const base = c.globalAlpha;
  c.globalAlpha = base * Math.min(1, a);
  c.drawImage(point(), x - r, y - r, 2 * r, 2 * r);
  c.globalAlpha = base;
}

/** A light's cone, where dust shows: which light (-1: the hall's), from where to where, how wide at each end, how strongly and with how many specks. */
interface Cone {
  readonly light: number;
  readonly x: number;
  readonly y0: number;
  readonly y1: number;
  readonly near: number;
  readonly far: number;
  readonly a: number;
  readonly n: number;
}
const CONES: readonly Cone[] = [
  ...[311, 535, 759].map((x, i) => ({ light: 8 + i, x, y0: 172, y1: 440, near: 5, far: 112, a: 0.8, n: 8 })),
  // over and under the lamp's shade
  { light: 0, x: LAMP.x, y0: LAMP.top - 4, y1: 190, near: 40, far: 150, a: 0.5, n: 7 },
  { light: 0, x: LAMP.x, y0: LAMP.foot + 4, y1: 790, near: 48, far: 170, a: 0.45, n: 7 },
  // down to the table, in front of everything
  { light: 7, x: 593, y0: -20, y1: 860, near: 20, far: 190, a: 0.3, n: 12 },
  // over the sofa, before the lamps
  { light: -1, x: 560, y0: 380, y1: 860, near: 260, far: 330, a: 0.42, n: 16 },
];
interface Mote {
  readonly cone: Cone;
  readonly side: number;
  readonly at: number;
  readonly speed: number;
  readonly size: number;
  readonly ph: number;
  readonly a: number;
}
let dust: readonly Mote[] | null = null;
function specks(): readonly Mote[] {
  if (dust) return dust;
  const r = mulberry32(2027);
  return (dust = CONES.flatMap((cone) => Array.from({ length: cone.n }, () => ({ cone, side: r() * 2 - 1, at: r(), speed: 2.2 + r() * 4.2, size: 0.85 + r() * r() * 1.4, ph: r() * TAU, a: 0.35 + 0.65 * r() }))));
}

/** Dust, sinking slowly, seen only where a light falls; each piece of linen stirs up a little more of it. */
function dustIn(c: C, t: number, ft: number, on: Lights) {
  const base = c.globalAlpha;
  const drawn = seg(ft, 1.5, 2.2) * (1 - smooth(seg(ft, 2.6, 5)));
  const fallen = seg(ft, 5.65, 6.1) * (1 - smooth(seg(ft, 6.6, 9)));
  c.fillStyle = "#ffe6bd";
  for (const m of specks()) {
    const { cone } = m;
    const level = cone.light < 0 ? clamp01(on.hall) * drawn : clamp01(on.hours[cone.light] ?? 0) * (cone.light > 7 ? 1 + 0.7 * fallen : 1);
    if (level <= 0) continue;
    const tall = Math.abs(cone.y1 - cone.y0);
    // down through the cone and round again; over the lamp the warm air lifts it
    const k = (m.at + (t * m.speed) / tall) % 1;
    const x = cone.x + m.side * lerp(cone.near, cone.far, k) + 6 * Math.sin(t * 0.33 + m.ph);
    const y = lerp(cone.y0, cone.y1, k);
    const a = cone.a * m.a * level * Math.min(1, k * 7) * Math.pow(1 - k, 1.2) * (1 - 0.6 * m.side * m.side) * (0.6 + 0.4 * Math.sin(t * (0.7 + m.a * 0.5) + m.ph * 3));
    if (a <= 0.012) continue;
    c.globalAlpha = base * a;
    c.beginPath();
    c.arc(x, y, m.size, 0, TAU);
    c.fill();
  }
  c.globalAlpha = base;
}

/** One soft light crosses the brass, and only the brass. */
function sweep(c: C, ft: number, a: number) {
  const k = seg(ft, 6.3, 7);
  if (k <= 0 || k >= 1 || a <= 0) return;
  const x = lerp(120, 960, E.sine(k));
  const g = c.createLinearGradient(x - 100, 425, x + 100, 495);
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, rgba("#ffe7b0", 0.3 * a * smooth(1 - Math.abs(i / 4 - 1))));
  c.font = YEAR_FONT;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.fillStyle = g;
  for (const [figure, at] of FIGURES) c.fillText(figure, at, YEAR_Y);
}

/** Edges of the figures that catch the light, one at a time. */
const EDGES = [[342, 380], [505, 382], [727, 368], [252, 379], [675, 378]] as const;

/** A still tile of the finest grain, light and dark specks a level or two strong, so the dark ceiling never bands. */
const grainTile = () =>
  layer("handoverLife:grain", 160, 160, (c, w, h) => {
    const im = c.createImageData(w, h);
    if (!im?.data) return;
    const r = mulberry32(12);
    for (let i = 0; i < w * h * 4; i += 4) {
      const v = r() - 0.5;
      im.data.set(v > 0 ? [255, 255, 255, 5 * v] : [0, 0, 0, -9 * v], i);
    }
    c.putImageData(im, 0, 0);
  }, 1);
let grains: CanvasPattern | null = null;
function tilePattern() {
  const tile = grainTile();
  return tile.getContext("2d")?.createPattern(tile, "repeat") ?? null;
}

function grain(env: RoomEnv) {
  const { c } = env;
  if (typeof document === "undefined") return;
  const e = edges(env);
  // made by the tile itself, so a frame draws the same whether it is the first or not
  const pattern = (grains ??= tilePattern());
  if (!pattern) return;
  c.save();
  c.fillStyle = pattern;
  c.fillRect(e.left, e.top, e.right - e.left, ROOM.y + ROOM.h - e.top);
  c.restore();
}

/** Everything that lives: the lamp's breath, dust in the light, the sweep and rare glints on the brass (while the year is there), the keys, the fine grain. Film calls it last. */
export function life(env: RoomEnv, on: Lights, yearLeft: number): void {
  const { c, t, ft } = env;
  const lamp = clamp01(on.hours[0] ?? 0);
  const halo = clamp01(on.halo);
  const year = clamp01(yearLeft);
  // made with the first frame, not in the middle of the film
  if (typeof document !== "undefined") point();
  additive(c, () => {
    if (lamp > 0) {
      const b = breath(t, 0) * lamp;
      glow(c, LAMP.x, LAMP.y, 230, "#ffab58", 0.055 * b);
      pool(c, LAMP.x + 6, LAMP.floor, 190, 46, "#ff9e4a", 0.05 * b);
    }
    if (halo > 0 && year > 0) pool(c, W / 2, 470, 420, 170, "#ff9c48", 0.035 * breath(t, 2.1) * halo * year);
    dustIn(c, t, ft, on);
    if (year > 0) {
      sweep(c, ft, year * halo);
      if (ft > 7.4) {
        const at = EDGES[(Math.floor((t - 0.4) / 3.7) * 2 + 1) % EDGES.length]!;
        glint(c, at[0], at[1], 26, 0.6 * year * now(t, 3.7, 0.4, 0.8));
      }
    }
    if (ft >= 6.35) {
      glint(c, 652, 872, 36, 0.95 * (ft < 7 ? Math.sin(seg(ft, 6.35, 6.9) * Math.PI) : now(t, 4.6, 0.2, 0.7)));
      glint(c, 612, 868, 22, 0.6 * now(t, 6.1, 2.4, 0.6));
    }
  });
  grain(env);
}
