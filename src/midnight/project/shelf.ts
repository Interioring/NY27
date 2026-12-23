/**
 * Lit Shelf: a wall of deep green lacquer holds a built-in unit of oak-lined niches. Its oak
 * frame draws itself in and the niches open into depth, twelve styled objects waiting in the
 * dark. Each hour one niche's LED strip comes on, clockwise round the unit and then in towards
 * the middle, washing its oak and lighting what stands in it. At midnight the candles are lit,
 * the brass year in the wide middle niche is halo-lit from behind, every niche brightens a step
 * and light spills onto the ledge below. A studio's logo takes the year's place, halo-lit on a
 * plate.
 */
import {
  DURATION,
  E,
  FONT_DISPLAY,
  HOURS,
  INTRO,
  TAU,
  additive,
  appear,
  backdrop,
  clamp01,
  css,
  drawArt,
  drawYear,
  edges,
  glow,
  grain,
  ground,
  hGrad,
  layer,
  lerp,
  lit,
  logoBox,
  mix,
  motes,
  mulberry32,
  noShadow,
  partial,
  pool,
  poly,
  rgb,
  rgba,
  rr,
  seg,
  vGrad,
  yearLeft,
  type Colour,
  type LogoArt,
  type Pt,
  type Room,
  type RoomEnv,
  type Stops,
} from "./kit.ts";

/** The year's glow behind its letters, and the logo plate's halo. */
const GLOW = "#ffb24a";
/** The LED strips' light. */
const LED = "#ffe2b4";
/** Their warmth, on the oak and thrown back onto the lacquer. */
const WARM = "#ffbd6c";
/** The room's dark, over whatever the light hasn't reached. */
const DARK = "#060b08";
/** The lacquered wall, top to foot. */
const WALL: Stops = [
  [0, "#0b1711"],
  [0.2, "#0f1f17"],
  [0.42, "#162d21"],
  [0.6, "#1a3326"],
  [0.82, "#132619"],
  [1, "#0c1812"],
];

// ——— The unit, in frame units ———

/** The oak surround's outer edges, and its width. */
const UX0 = 96;
const UX1 = 984;
const UY0 = 142;
const UY1 = 1070;
const FR = 12;
/** The niches' inner edges, the oak between them, a niche's width and height, and the wide one's height. */
const IX0 = 124;
const IX1 = 956;
const D = 20;
const CW = 264;
const HS = 146;
const HW = 208;
/** The four rows' tops; the wide niche sits between the second and the third. */
const ROWY = [170, 336, 730, 896];
/** Where the niches' depth runs to, how far back their backs sit, and the lipping's width. */
const VP = [540, 606] as const;
const KD = 0.915;
const LIP = 5;

type Thing = "amphora" | "art" | "plant" | "coral" | "hourglass" | "sphere" | "bonsai" | "candles" | "bowl" | "books" | "orb" | "cloche";

interface Opening {
  x: number;
  y: number;
  w: number;
  h: number;
  /** When its lipping starts to draw in. */
  start: number;
  /** The lipping's path round the opening. */
  lip: Array<[number, number]>;
  /** The wide middle niche: lined in ebonised reeds, holding the year. */
  wide?: boolean;
  obj?: Thing;
}
interface Niche extends Opening {
  obj: Thing;
  /** The hour its strip comes on, and when its object is set down. */
  hour: number;
  objAt: number;
}

/** A niche at one moment. */
interface Light {
  /** How far back its back sits (1 flush, KD open). */
  k: number;
  /** How far the recess has opened. */
  tex: number;
  /** The room's own light in it. */
  amb: number;
  /** Its strip's light. */
  L: number;
  /** How far the room has brightened since midnight. */
  step: number;
  /** The object fading in, and how far it still has to drop to stand. */
  objA: number;
  drop: number;
}

type Clock = Pick<RoomEnv, "ft" | "t">;

const rectPts = (x: number, y: number, w: number, h: number): Array<[number, number]> => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
  [x, y],
];
/** A point on a niche's face carried back to depth k, towards the vanishing point. */
const proj = (x: number, y: number, k: number): [number, number] => [VP[0] + (x - VP[0]) * k, VP[1] + (y - VP[1]) * k];

/** What stands in each niche, by row and column. */
const OBJ: ReadonlyArray<readonly [Thing, Thing, Thing]> = [
  ["amphora", "art", "plant"],
  ["coral", "hourglass", "sphere"],
  ["bonsai", "candles", "bowl"],
  ["books", "orb", "cloche"],
];
/** The hours: clockwise round the unit from the top left, then in to the two beside the year. */
const ORDER: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0, 1],
  [0, 2],
  [1, 2],
  [2, 2],
  [3, 2],
  [3, 1],
  [3, 0],
  [2, 0],
  [1, 0],
  [1, 1],
  [2, 1],
];
const NICHES: Niche[] = ORDER.map(([row, col], hour) => {
  const x = IX0 + col * (CW + D);
  const y = ROWY[row];
  return { x, y, w: CW, h: HS, hour, obj: OBJ[row][col], objAt: 1.95 + hour * 0.1, start: 0, lip: rectPts(x + LIP / 2, y + LIP / 2, CW - LIP, HS - LIP) };
});
// the build opens them from the middle outwards
NICHES.slice()
  .sort((a, b) => Math.hypot(a.x + CW / 2 - VP[0], a.y + HS / 2 - VP[1]) - Math.hypot(b.x + CW / 2 - VP[0], b.y + HS / 2 - VP[1]))
  .forEach((n, rank) => {
    n.start = 0.72 + rank * 0.085;
  });
const WIDE: Opening = { x: IX0, y: 502, w: IX1 - IX0, h: HW, wide: true, start: 0.5, lip: rectPts(IX0 + LIP / 2, 502 + LIP / 2, IX1 - IX0 - LIP, HW - LIP) };
const FRAME = rectPts(UX0 + FR / 2, UY0 + FR / 2, UX1 - UX0 - FR, UY1 - UY0 - FR);

// ——— Materials, painted once ———

function paintOak(c: CanvasRenderingContext2D, w: number, h: number) {
  const r = mulberry32(97);
  c.fillStyle = "#a77a4e";
  c.fillRect(0, 0, w, h);
  const wave = (x: number, f: number, ph: number, amp: number) => Math.sin((x / w) * TAU * f + ph) * amp;
  for (let i = 0; i < 20; i++) {
    const y = r() * h;
    const th = 6 + r() * 24;
    const a = 0.05 + r() * 0.1;
    const light = r() > 0.5;
    const amp = 2 + r() * 6;
    const ph = r() * TAU;
    const f = 1 + Math.floor(r() * 3);
    c.fillStyle = light ? `rgba(218,172,118,${a})` : `rgba(88,52,26,${a})`;
    for (let dy = -h; dy <= h; dy += h) {
      c.beginPath();
      for (let x = 0; x <= w; x += 8) c.lineTo(x, y + dy + wave(x, f, ph, amp));
      for (let x = w; x >= 0; x -= 8) c.lineTo(x, y + dy + th + wave(x, f, ph + 0.5, amp));
      c.closePath();
      c.fill();
    }
  }
  for (let j = 0; j < 150; j++) {
    const y0 = r() * h;
    const amp = 1 + r() * 4;
    const ph = r() * TAU;
    const f = 1 + Math.floor(r() * 3);
    c.strokeStyle = r() > 0.25 ? `rgba(74,42,20,${0.1 + r() * 0.26})` : `rgba(232,192,138,${0.08 + r() * 0.16})`;
    c.lineWidth = 0.5 + r() * 1.3;
    for (let dy = -h; dy <= h; dy += h) {
      c.beginPath();
      for (let x = 0; x <= w; x += 6) c.lineTo(x, y0 + dy + wave(x, f, ph, amp));
      c.stroke();
    }
  }
  // oak's ray flecks
  for (let k = 0; k < 130; k++) {
    c.fillStyle = `rgba(236,200,150,${0.08 + r() * 0.14})`;
    c.fillRect(r() * w, r() * h, 3 + r() * 11, 0.8 + r() * 1.1);
  }
  grain(c, 16, 5);
}

/** One reed of the fluted panel: a groove, the reed's lit shoulder, its shadowed side. */
function paintFlute(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = hGrad(c, 0, w, [
    [0, "rgba(18,9,3,0.62)"],
    [0.13, "rgba(18,9,3,0.2)"],
    [0.36, "rgba(255,228,186,0.22)"],
    [0.56, "rgba(255,228,186,0.05)"],
    [0.84, "rgba(18,9,3,0.26)"],
    [1, "rgba(18,9,3,0.62)"],
  ]);
  c.fillRect(0, 0, w, h);
}

interface Woods {
  oak: CanvasPattern | string;
  flute: CanvasPattern | string;
  oakCv: HTMLCanvasElement;
  fluteCv: HTMLCanvasElement;
}
const woods = new WeakMap<CanvasRenderingContext2D, Woods>();

/** A cached texture as a repeating fill, drawn back at its full size (it is painted smaller). */
function tile(c: CanvasRenderingContext2D, cv: HTMLCanvasElement, w: number, h: number, none: string) {
  const p = c.createPattern(cv, "repeat");
  if (!p) return none;
  p.setTransform?.({ a: w / cv.width, b: 0, c: 0, d: h / cv.height, e: 0, f: 0 });
  return p;
}

function patterns(c: CanvasRenderingContext2D): Woods {
  // the kit may let a texture go and paint it again: make the fills again then
  const oakCv = layer("shelf-oak", 420, 300, paintOak);
  const fluteCv = layer("shelf-flute", 22, 40, paintFlute, 1);
  const known = woods.get(c);
  if (known && known.oakCv === oakCv && known.fluteCv === fluteCv) return known;
  const made = { oak: tile(c, oakCv, 420, 300, "#a77a4e"), flute: tile(c, fluteCv, 22, 40, "rgba(0,0,0,0)"), oakCv, fluteCv };
  woods.set(c, made);
  return made;
}

// ——— Light on things ———

const SIL = [9, 13, 10] as const;
/** A colour at brightness b: 0 is the dark, 1 its own colour, above 1 warmer and paler. */
function tone(col: Colour, b: number) {
  b = Math.max(0, b);
  if (b <= 1) return css(mix(SIL, col, b));
  return css(mix(col, "#fff2d8", Math.min(0.45, (b - 1) * 0.7)));
}
function radial(c: CanvasRenderingContext2D, x0: number, y0: number, r0: number, x1: number, y1: number, r1: number, stops: Stops) {
  const g = c.createRadialGradient(x0, y0, r0, x1, y1, r1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}
function ell(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  c.beginPath();
  c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
}
/** A soft dark pool: a shadow on a surface. */
function shade(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, a: number) {
  if (a > 0) pool(c, x, y, rx, ry, "#000000", a);
}

/** Fills a quad with a material, then darkens it to the light it gets: b0 at y0, b1 at y1. */
function surface(c: CanvasRenderingContext2D, quad: ReadonlyArray<Pt>, fill: CanvasPattern | string, b0: number, b1: number, y0: number, y1: number, alpha: number) {
  if (Math.abs(y1 - y0) < 0.5) y1 = y0 + 0.5;
  c.beginPath();
  poly(c, quad, true);
  c.globalAlpha = alpha;
  c.fillStyle = fill;
  c.fill();
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, rgba(DARK, 1 - clamp01(b0)));
  g.addColorStop(1, rgba(DARK, 1 - clamp01(b1)));
  c.fillStyle = g;
  c.fill();
  c.globalAlpha = 1;
}

// ——— The twelve objects, drawn standing on (0, 0), in frame units ———

/** The coral's branches: [x0, y0, x1, y1, thickness, how high it reaches (0 to 1)]. */
const CORAL = (() => {
  const r = mulberry32(31);
  const out: Array<[number, number, number, number, number, number]> = [];
  const grow = (x: number, y: number, a: number, len: number, th: number, d: number) => {
    const x2 = x + Math.sin(a) * len;
    const y2 = y - Math.cos(a) * len;
    out.push([x, y, x2, y2, th, clamp01(-y2 / 105)]);
    if (d <= 0) return;
    const n = d > 2 ? 2 : r() > 0.35 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const spread = (n === 1 ? 0 : i === 0 ? -1 : 1) * (0.3 + r() * 0.28) + (r() - 0.5) * 0.22;
      grow(x2, y2, a + spread, len * (0.72 + r() * 0.12), Math.max(2.6, th * 0.72), d - 1);
    }
  };
  grow(0, -15, -0.08, 30, 9, 4);
  grow(-7, -15, -0.78, 21, 6.5, 3);
  grow(7, -15, 0.72, 21, 6.5, 3);
  return out;
})();
/** The plant's leaves, back to front: [angle, length, width, how lit]. */
const LEAVES = (() => {
  const r = mulberry32(17);
  const out: Array<[number, number, number, number]> = [];
  for (let i = 0; i < 11; i++) {
    const a = -1.2 + (i / 10) * 2.4 + (r() - 0.5) * 0.18;
    out.push([a, 50 + r() * 26 - Math.abs(a) * 12, 12 + r() * 5, r()]);
  }
  return out.sort((p, q) => p[3] - q[3]);
})();
/** The stone sphere's pits: [x, y, size, squash]. */
const PITS = (() => {
  const r = mulberry32(23);
  const out: Array<[number, number, number, number]> = [];
  for (let i = 0; i < 22; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r()) * 30;
    out.push([Math.cos(a) * d, Math.sin(a) * d, 1 + r() * 2.6, 0.5 + r() * 0.8]);
  }
  return out;
})();
/** Olive leaves along the sprig: [x, y from the vase's mouth, angle, lit side?]. */
const OLIVE: ReadonlyArray<readonly [number, number, number, number]> = [
  [14, -37, 0.9, 1],
  [16, -39, 0.15, 0],
  [8, -31, -0.7, 1],
  [5, -26, 0.8, 0],
  [-1, -18, -0.9, 1],
  [1, -12, 0.7, 0],
  [-25, -27, -0.4, 1],
  [-20, -23, -1.2, 0],
  [-12, -17, 0.5, 1],
  [29, -24, 1.4, 1],
  [22, -25, 0.6, 0],
];
/** The glaze's iron specks on the bowl: [x, y, size]. */
const SPECKS = (() => {
  const r = mulberry32(41);
  const out: Array<[number, number, number]> = [];
  for (let i = 0; i < 34; i++) out.push([(r() - 0.5) * 104, -14 - r() * 22, 0.7 + r() * 1.1]);
  return out.filter(([x, y]) => Math.abs(x) < 24 + (-y - 7) * 1.15);
})();
/** The bonsai's trunk and branches [width, points], and its pads of leaves [x, y, rx, ry]. */
const BRANCHES: ReadonlyArray<readonly [number, ReadonlyArray<Pt>]> = [
  [
    9,
    [
      [6, -30],
      [-6, -50],
      [8, -70],
      [0, -90],
    ],
  ],
  [
    5,
    [
      [-5, -48],
      [-24, -56],
      [-40, -60],
    ],
  ],
  [
    4,
    [
      [7, -68],
      [22, -76],
      [34, -80],
    ],
  ],
];
const PADS: ReadonlyArray<readonly [number, number, number, number]> = [
  [-40, -64, 26, 12],
  [34, -84, 26, 12],
  [-2, -100, 30, 13],
  [-18, -80, 17, 8],
  [14, -94, 16, 8],
];
/** The candles: [x, height, radius]. */
const CANDLES: ReadonlyArray<readonly [number, number, number]> = [
  [-31, 80, 15],
  [3, 60, 15],
  [33, 44, 13],
];
/** The stacked books, bottom up: [x, width, height, colour]. */
const BOOKS: ReadonlyArray<readonly [number, number, number, string]> = [
  [-66, 132, 17, "#7a8b6f"],
  [-61, 121, 21, "#e3d8c0"],
  [-64, 127, 14, "#9a4b2f"],
];

/** Draws an object at brightness b (and, for the two that move, at the film's moment). */
type Paint = (c: CanvasRenderingContext2D, b: number, clock: Clock) => void;

const DRAW: Record<Thing, Paint> = {
  amphora(c, b) {
    const CL = "#c46d44";
    const CD = "#7a3a21";
    c.beginPath();
    c.moveTo(-13, 0);
    c.lineTo(13, 0);
    c.lineTo(11, -9);
    c.bezierCurveTo(30, -26, 41, -58, 34, -80);
    c.bezierCurveTo(30, -93, 15, -96, 10, -103);
    c.lineTo(10, -112);
    c.lineTo(15, -116);
    c.lineTo(15, -121);
    c.lineTo(-15, -121);
    c.lineTo(-15, -116);
    c.lineTo(-10, -112);
    c.lineTo(-10, -103);
    c.bezierCurveTo(-15, -96, -30, -93, -34, -80);
    c.bezierCurveTo(-41, -58, -30, -26, -11, -9);
    c.closePath();
    c.fillStyle = radial(c, -13, -80, 3, -4, -62, 64, [
      [0, tone(CL, b * 1.15)],
      [0.5, tone(CL, b * 0.8)],
      [1, tone(CD, b * 0.48)],
    ]);
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = tone(CD, b * 0.8);
    for (const y of [-57, -65]) {
      c.beginPath();
      c.moveTo(-37, y);
      c.quadraticCurveTo(0, y + 6, 37, y);
      c.stroke();
    }
    c.lineWidth = 4.5;
    c.strokeStyle = tone(CD, b * 0.85);
    c.beginPath();
    c.moveTo(-31, -86);
    c.bezierCurveTo(-47, -92, -41, -111, -11, -108);
    c.stroke();
    c.beginPath();
    c.moveTo(31, -86);
    c.bezierCurveTo(47, -92, 41, -111, 11, -108);
    c.stroke();
    c.fillStyle = tone(CL, b * 1.1);
    c.fillRect(-15, -121, 30, 4);
    c.strokeStyle = rgba("#ffe8cc", 0.24 * Math.min(1, b));
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-25, -38);
    c.quadraticCurveTo(-34, -62, -27, -84);
    c.stroke();
  },
  art(c, b) {
    c.save();
    c.rotate(-0.05);
    const w = 98;
    const h = 116;
    shade(c, 10, -h / 2 + 6, 62, 70, 0.4 * Math.min(1, b));
    c.fillStyle = tone("#2b2420", b * 0.95);
    c.fillRect(-w / 2, -h, w, h);
    c.fillStyle = tone("#efe7d6", b * 0.95);
    c.fillRect(-w / 2 + 6, -h + 6, w - 12, h - 12);
    const px = -w / 2 + 17;
    const py = -h + 17;
    const pw = w - 34;
    const ph = h - 34;
    c.fillStyle = tone("#d9c4a1", b);
    c.fillRect(px, py, pw, ph);
    c.fillStyle = tone("#d79f45", b);
    c.beginPath();
    c.arc(px + pw * 0.68, py + ph * 0.3, 11, 0, TAU);
    c.fill();
    c.fillStyle = tone("#b0583a", b);
    c.beginPath();
    c.moveTo(px + 9, py + ph);
    c.lineTo(px + 9, py + ph * 0.56);
    c.arc(px + 25, py + ph * 0.56, 16, Math.PI, 0);
    c.lineTo(px + 41, py + ph);
    c.closePath();
    c.fill();
    c.fillStyle = tone("#5d6b52", b);
    c.fillRect(px + 44, py + ph * 0.72, pw - 44, ph * 0.28);
    c.strokeStyle = tone("#2b2520", b);
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(px, py + ph * 0.72);
    c.lineTo(px + pw, py + ph * 0.72);
    c.stroke();
    c.fillStyle = vGrad(c, -h, 0, [
      [0, "rgba(0,0,0,0)"],
      [1, "rgba(0,0,0,0.3)"],
    ]);
    c.fillRect(-w / 2, -h, w, h);
    c.fillStyle = rgba("#fff1dc", 0.3 * Math.min(1, b));
    c.fillRect(-w / 2, -h, w, 1.6);
    c.restore();
  },
  plant(c, b) {
    const cols = ["#3b5636", "#5f7f4a", "#7c9a5d"];
    for (const [a, len, wd, k] of LEAVES) {
      const bx = 0;
      const by = -46;
      const tx = Math.sin(a) * len;
      const ty = by - Math.cos(a) * len;
      const nx = -(ty - by) / len;
      const ny = (tx - bx) / len;
      const mx = (bx + tx) / 2;
      const my = (by + ty) / 2;
      const col = k < 0.4 ? cols[0] : k < 0.75 ? cols[1] : cols[2];
      c.beginPath();
      c.moveTo(bx, by);
      c.quadraticCurveTo(mx + nx * wd, my + ny * wd, tx, ty);
      c.quadraticCurveTo(mx - nx * wd, my - ny * wd, bx, by);
      c.fillStyle = vGrad(c, ty, by, [
        [0, tone(col, b * (0.85 + 0.3 * k))],
        [1, tone(col, b * 0.45)],
      ]);
      c.fill();
      c.strokeStyle = tone("#a8bf86", b * (0.55 + 0.3 * k));
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(bx, by);
      c.quadraticCurveTo(mx + nx * 2, my + ny * 2, tx, ty);
      c.stroke();
    }
    const CR = "#e3dac7";
    c.beginPath();
    c.moveTo(-31, -48);
    c.lineTo(31, -48);
    c.lineTo(23, 0);
    c.lineTo(-23, 0);
    c.closePath();
    c.fillStyle = hGrad(c, -31, 31, [
      [0, tone(CR, b * 0.5)],
      [0.36, tone(CR, b * 1.05)],
      [1, tone(CR, b * 0.45)],
    ]);
    c.fill();
    c.fillStyle = hGrad(c, -33, 33, [
      [0, tone(CR, b * 0.62)],
      [0.36, tone(CR, b * 1.15)],
      [1, tone(CR, b * 0.55)],
    ]);
    c.fillRect(-33, -50, 66, 8);
  },
  coral(c, b) {
    c.fillStyle = tone("#22211f", b * 0.9);
    c.fillRect(-21, -15, 42, 15);
    c.fillStyle = tone("#45433f", b);
    c.fillRect(-21, -15, 42, 3);
    c.lineCap = "round";
    for (const [x0, y0, x1, y1, th, high] of CORAL) {
      c.strokeStyle = tone("#efe5d6", b * (0.55 + 0.5 * high));
      c.lineWidth = th;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    }
    c.strokeStyle = rgba("#fff9ef", 0.4 * Math.min(1, b));
    for (const [x0, y0, x1, y1, th] of CORAL) {
      c.lineWidth = th * 0.32;
      c.beginPath();
      c.moveTo(x0 - th * 0.2, y0 - th * 0.15);
      c.lineTo(x1 - th * 0.2, y1 - th * 0.15);
      c.stroke();
    }
    c.lineCap = "butt";
  },
  hourglass(c, b, { ft, t }) {
    const top = -118;
    const bulbs = () => {
      c.beginPath();
      c.moveTo(-18, top + 9);
      c.bezierCurveTo(-21, -84, -3, -68, -2.4, -63);
      c.bezierCurveTo(-3, -58, -21, -42, -18, -9);
      c.lineTo(18, -9);
      c.bezierCurveTo(21, -42, 3, -58, 2.4, -63);
      c.bezierCurveTo(3, -68, 21, -84, 18, top + 9);
      c.closePath();
    };
    // the sand, running through the whole film
    const f = 0.22 + 0.6 * seg(ft, 0, 14);
    const SAND = "#dcb579";
    c.save();
    bulbs();
    c.clip();
    c.fillStyle = tone(SAND, b * 0.95);
    const lvl = lerp(-100, -70, f);
    c.beginPath();
    c.moveTo(-22, lvl + 3);
    c.quadraticCurveTo(0, lvl - 3, 22, lvl + 3);
    c.lineTo(22, -60);
    c.lineTo(-22, -60);
    c.closePath();
    c.fill();
    const mh = lerp(6, 30, f);
    c.beginPath();
    c.moveTo(-20, -9);
    c.quadraticCurveTo(-8, -9 - mh * 0.4, 0, -9 - mh);
    c.quadraticCurveTo(8, -9 - mh * 0.4, 20, -9);
    c.closePath();
    c.fillStyle = vGrad(c, -9 - mh, -9, [
      [0, tone(SAND, b * 1.1)],
      [1, tone(SAND, b * 0.7)],
    ]);
    c.fill();
    c.restore();
    c.strokeStyle = tone(SAND, b);
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(0, -61);
    c.lineTo(0, -9 - mh);
    c.stroke();
    c.fillStyle = tone("#f0d39a", b * 1.1);
    for (let i = 0; i < 4; i++) c.fillRect(-1, -61 + ((t * 70 + i * 13) % (52 - mh)), 2, 2.4);
    // the glass
    bulbs();
    c.fillStyle = rgba("#d8efe6", 0.09 * Math.min(1, b));
    c.fill();
    c.strokeStyle = rgba("#e6f4ee", 0.12 + 0.36 * Math.min(1, b));
    c.lineWidth = 1.6;
    c.stroke();
    c.strokeStyle = rgba("#ffffff", 0.35 * Math.min(1, b));
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(-12, -102);
    c.quadraticCurveTo(-15, -86, -8, -74);
    c.stroke();
    c.beginPath();
    c.moveTo(-12, -48);
    c.quadraticCurveTo(-15, -32, -12, -16);
    c.stroke();
    // the frame: oak plates, brass posts
    const OAK = "#8c5b33";
    const BR = "#c9a35e";
    c.fillStyle = hGrad(c, -27, 27, [
      [0, tone(BR, b * 0.55)],
      [0.3, tone(BR, b * 1.1)],
      [1, tone(BR, b * 0.5)],
    ]);
    c.fillRect(-27, top + 8, 3.5, 102);
    c.fillRect(23.5, top + 8, 3.5, 102);
    c.fillStyle = tone(OAK, b);
    c.beginPath();
    rr(c, -32, top, 64, 9, 3);
    c.fill();
    c.beginPath();
    rr(c, -32, -9, 64, 9, 3);
    c.fill();
    c.fillStyle = tone("#c79563", b * 1.05);
    c.fillRect(-31, top, 62, 2);
  },
  sphere(c, b) {
    const BR = "#c9a35e";
    c.fillStyle = hGrad(c, -15, 15, [
      [0, tone(BR, b * 0.5)],
      [0.35, tone(BR, b * 1.15)],
      [1, tone(BR, b * 0.45)],
    ]);
    c.fillRect(-15, -22, 30, 22);
    ell(c, 0, -22, 15, 3.2);
    c.fillStyle = tone("#f1dca6", b * 1.05);
    c.fill();
    const r = 37;
    const cy = -22 - r + 5;
    c.beginPath();
    c.arc(0, cy, r, 0, TAU);
    c.fillStyle = radial(c, -12, cy - 15, 2, 0, cy, r, [
      [0, tone("#efe3cb", b * 1.15)],
      [0.55, tone("#d2c2a4", b * 0.85)],
      [1, tone("#857558", b * 0.42)],
    ]);
    c.fill();
    c.save();
    c.beginPath();
    c.arc(0, cy, r, 0, TAU);
    c.clip();
    c.strokeStyle = rgba("#7a6648", 0.22 * Math.min(1, b));
    c.lineWidth = 1.4;
    [-14, -3, 9, 19].forEach((dy, i) => {
      c.beginPath();
      c.moveTo(-r, cy + dy);
      c.quadraticCurveTo(0, cy + dy + 5 - i * 2, r, cy + dy - 2);
      c.stroke();
    });
    for (const [x, y, size, squash] of PITS) {
      c.fillStyle = rgba("#5d4c34", 0.3 * Math.min(1, b));
      ell(c, x, cy + y, size * 1.4, size * squash);
      c.fill();
    }
    c.restore();
  },
  bonsai(c, b) {
    const POT = "#34413f";
    c.fillStyle = tone(POT, b * 0.7);
    c.fillRect(-44, -5, 12, 5);
    c.fillRect(32, -5, 12, 5);
    c.beginPath();
    c.moveTo(-56, -27);
    c.lineTo(56, -27);
    c.lineTo(49, -5);
    c.lineTo(-49, -5);
    c.closePath();
    c.fillStyle = hGrad(c, -56, 56, [
      [0, tone(POT, b * 0.55)],
      [0.35, tone(POT, b * 1.15)],
      [1, tone(POT, b * 0.5)],
    ]);
    c.fill();
    c.fillStyle = tone("#5a6b68", b * 1.05);
    c.beginPath();
    poly(
      c,
      [
        [-56, -27],
        [56, -27],
        [52, -33],
        [-52, -33],
      ],
      true,
    );
    c.fill();
    c.fillStyle = tone("#2b2119", b);
    c.beginPath();
    poly(
      c,
      [
        [-50, -29],
        [50, -29],
        [47, -32],
        [-47, -32],
      ],
      true,
    );
    c.fill();
    c.lineCap = "round";
    c.strokeStyle = tone("#5f4532", b * 0.95);
    for (const [w, pts] of BRANCHES) {
      c.lineWidth = w;
      c.beginPath();
      poly(c, pts, false);
      c.stroke();
    }
    c.lineCap = "butt";
    PADS.forEach(([x, y, rx, ry], i) => {
      ell(c, x, y, rx, ry);
      c.fillStyle = tone("#36522f", b * 0.7);
      c.fill();
      ell(c, x - 2, y - ry * 0.35, rx * 0.8, ry * 0.62);
      c.fillStyle = tone("#69884f", b * (1.0 + (i % 2) * 0.1));
      c.fill();
    });
  },
  candles(c, b, { ft, t }) {
    ell(c, 0, -4, 66, 10);
    c.fillStyle = hGrad(c, -66, 66, [
      [0, tone("#8f6c35", b * 0.6)],
      [0.4, tone("#e3c27e", b * 1.1)],
      [1, tone("#8f6c35", b * 0.55)],
    ]);
    c.fill();
    ell(c, 0, -6, 60, 7.5);
    c.fillStyle = tone("#b8924f", b * 0.9);
    c.fill();
    const IV = "#f0e7d5";
    CANDLES.forEach(([x, h, r], j) => {
      const y = -6;
      const top = y - h;
      const fl = E.back(seg(ft, 5.62 + j * 0.13, 5.95 + j * 0.13));
      c.beginPath();
      c.moveTo(x - r, top);
      c.lineTo(x - r, y);
      c.ellipse(x, y, r, r * 0.26, 0, Math.PI, 0, true);
      c.lineTo(x + r, top);
      c.ellipse(x, top, r, r * 0.26, 0, 0, Math.PI, true);
      c.closePath();
      c.fillStyle = hGrad(c, x - r, x + r, [
        [0, tone(IV, b * 0.55)],
        [0.38, tone(IV, b * 1.05)],
        [1, tone(IV, b * 0.5)],
      ]);
      c.fill();
      // wax lit through from the flame
      if (fl > 0) {
        c.fillStyle = vGrad(c, top, top + 30, [
          [0, rgba("#ffcf8a", 0.42 * fl)],
          [1, rgba("#ffcf8a", 0)],
        ]);
        c.fill();
      }
      ell(c, x, top, r, r * 0.26);
      c.fillStyle = tone(IV, b * 1.12);
      c.fill();
      ell(c, x, top + 0.6, r * 0.62, r * 0.15);
      c.fillStyle = tone("#d9ccb4", b);
      c.fill();
      c.strokeStyle = tone("#2a241e", 1);
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(x, top);
      c.lineTo(x + 0.8, top - 7);
      c.stroke();
      if (fl > 0) {
        const fk = fl * (1 + 0.07 * Math.sin(t * 13 + j * 2.1) + 0.05 * Math.sin(t * 7.3 + j));
        const fx = x + 0.8 + Math.sin(t * 5.1 + j) * 0.8;
        const fy = top - 6;
        additive(c, () => {
          glow(c, fx, fy - 8, 70 * fl, WARM, 0.35 * fl);
          glow(c, fx, fy - 8, 22 * fl, "#ffe7b8", 0.7 * fl);
        });
        c.beginPath();
        c.moveTo(fx, fy - 24 * fk);
        c.bezierCurveTo(fx + 7 * fk, fy - 11 * fk, fx + 6 * fk, fy + 1, fx, fy + 2);
        c.bezierCurveTo(fx - 6 * fk, fy + 1, fx - 7 * fk, fy - 11 * fk, fx, fy - 24 * fk);
        c.fillStyle = radial(c, fx, fy - 4, 1, fx, fy - 9, 16 * fk, [
          [0, "rgba(255,252,236,1)"],
          [0.45, "rgba(255,214,128,0.95)"],
          [1, "rgba(255,150,60,0)"],
        ]);
        c.fill();
      }
    });
  },
  bowl(c, b) {
    const GL = "#dacfbb";
    const yr = -40;
    const rx = 64;
    const ry = 12;
    c.fillStyle = tone("#a99c84", b * 0.7);
    c.beginPath();
    rr(c, -22, -8, 44, 8, 2);
    c.fill();
    c.beginPath();
    c.moveTo(-rx, yr);
    c.bezierCurveTo(-rx + 4, -15, -31, -8, -22, -8);
    c.lineTo(22, -8);
    c.bezierCurveTo(31, -8, rx - 4, -15, rx, yr);
    c.ellipse(0, yr, rx, ry, 0, 0, Math.PI, false);
    c.closePath();
    c.fillStyle = hGrad(c, -rx, rx, [
      [0, tone(GL, b * 0.5)],
      [0.36, tone(GL, b * 1.08)],
      [1, tone(GL, b * 0.45)],
    ]);
    c.fill();
    for (const [x, y, s] of SPECKS) {
      c.fillStyle = rgba("#5b4a36", 0.35 * Math.min(1, b));
      c.fillRect(x, y, s, s);
    }
    ell(c, 0, yr, rx, ry);
    c.fillStyle = radial(c, 0, yr + 4, 2, 0, yr, rx, [
      [0, tone("#b3a68e", b * 0.62)],
      [0.7, tone("#cfc3ad", b * 0.85)],
      [1, tone("#ece3d2", b * 1.1)],
    ]);
    c.fill();
    // two river stones in it
    for (const [x, y, sx, sy] of [
      [-14, yr + 1.5, 13, 5.2],
      [11, yr - 0.5, 9.5, 4.2],
    ] as const) {
      ell(c, x, y, sx, sy);
      c.fillStyle = tone("#4d4a45", b * 0.9);
      c.fill();
      ell(c, x - 2, y - 1.4, sx * 0.6, sy * 0.4);
      c.fillStyle = tone("#7d7a73", b);
      c.fill();
    }
    c.strokeStyle = tone("#f3ebdc", b * 1.15);
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(0, yr, rx, ry, 0, Math.PI, TAU);
    c.stroke();
  },
  books(c, b) {
    let y = 0;
    BOOKS.forEach(([x0, w, h, col], i) => {
      const x = x0 + i * 2;
      c.fillStyle = vGrad(c, y - h, y, [
        [0, tone(col, b * 1.08)],
        [1, tone(col, b * 0.68)],
      ]);
      c.fillRect(x, y - h, w, h);
      c.fillStyle = rgba(i === 1 ? "#7a5b2e" : "#e2c27e", 0.7 * Math.min(1, b));
      c.fillRect(x + 12, y - h / 2 - 1, 30, 1.6);
      c.fillRect(x + w - 26, y - h / 2 - 1, 14, 1.6);
      c.fillStyle = rgba("#000", 0.25 * Math.min(1, b));
      c.fillRect(x, y - 1.2, w, 1.2);
      y -= h;
    });
    c.fillStyle = tone("#a84f31", b * 1.15);
    c.beginPath();
    poly(
      c,
      [
        [-62 + 4, y],
        [62 + 4, y],
        [58 + 4, y - 5],
        [-58 + 4, y - 5],
      ],
      true,
    );
    c.fill();
    // on top, a small sculpture: a brass ring on a black block
    c.fillStyle = tone("#211f1d", b * 0.9);
    c.fillRect(-14, y - 14, 28, 12);
    c.fillStyle = tone("#47443f", b);
    c.fillRect(-14, y - 14, 28, 2.5);
    const ry = y - 14 - 23;
    c.lineWidth = 6.5;
    c.strokeStyle = vGrad(c, ry - 23, ry + 23, [
      [0, tone("#f3dca0", b * 1.15)],
      [0.5, tone("#b8904c", b * 0.8)],
      [1, tone("#e6c47e", b)],
    ]);
    c.beginPath();
    c.arc(0, ry, 20, 0, TAU);
    c.stroke();
    c.strokeStyle = rgba("#fff3d2", 0.5 * Math.min(1, b));
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(0, ry, 22, Math.PI * 1.1, Math.PI * 1.55);
    c.stroke();
  },
  orb(c, b) {
    // a round celadon vase with a sprig of olive
    const r = 38;
    const cy = -r - 1;
    const GZ = "#9db8a6";
    const mouth = cy - r + 4;
    c.lineCap = "round";
    c.strokeStyle = tone("#7d6a4c", b * 0.95);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-1, mouth);
    c.bezierCurveTo(-4, mouth - 16, 4, mouth - 27, 15, mouth - 38);
    c.stroke();
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-2, mouth - 10);
    c.quadraticCurveTo(-17, mouth - 18, -26, mouth - 28);
    c.stroke();
    c.beginPath();
    c.moveTo(3, mouth - 22);
    c.quadraticCurveTo(21, mouth - 26, 30, mouth - 23);
    c.stroke();
    for (const [x, y, a, sunlit] of OLIVE) {
      c.save();
      c.translate(x, mouth + y);
      c.rotate(a);
      ell(c, 0, -6, 2.4, 7);
      c.fillStyle = tone(sunlit ? "#8a9c6c" : "#5f7350", b * (sunlit ? 1.05 : 0.85));
      c.fill();
      c.restore();
    }
    c.lineCap = "butt";
    c.beginPath();
    c.arc(0, cy, r, 0, TAU);
    c.fillStyle = radial(c, -14, cy - 16, 2, 0, cy, r, [
      [0, tone("#e4efe6", b * 1.12)],
      [0.42, tone(GZ, b * 0.92)],
      [1, tone("#44594c", b * 0.5)],
    ]);
    c.fill();
    c.strokeStyle = rgba("#e7a865", 0.22 * Math.min(1, b));
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, cy, r - 2, Math.PI * 0.22, Math.PI * 0.78);
    c.stroke();
    ell(c, -14, cy - 17, 7, 4);
    c.fillStyle = rgba("#ffffff", 0.6 * Math.min(1, b));
    c.fill();
    // the short neck and its lip
    c.fillStyle = hGrad(c, -11, 11, [
      [0, tone(GZ, b * 0.6)],
      [0.4, tone("#cfe0d3", b * 1.05)],
      [1, tone(GZ, b * 0.55)],
    ]);
    c.fillRect(-10, mouth - 6, 20, 8);
    ell(c, 0, mouth - 6, 10, 3);
    c.fillStyle = tone("#2c3a31", b * 0.8);
    c.fill();
  },
  cloche(c, b) {
    const OAK = "#8c5b33";
    c.scale(0.88, 0.88);
    c.fillStyle = hGrad(c, -52, 52, [
      [0, tone(OAK, b * 0.55)],
      [0.35, tone(OAK, b)],
      [1, tone(OAK, b * 0.5)],
    ]);
    c.fillRect(-52, -11, 104, 11);
    ell(c, 0, -11, 52, 8);
    c.fillStyle = tone("#b98758", b * 1.05);
    c.fill();
    // the house model under the glass
    const HY = -13;
    const WHITE = "#f0ece2";
    c.fillStyle = hGrad(c, -22, 22, [
      [0, tone(WHITE, b * 1.02)],
      [1, tone(WHITE, b * 0.68)],
    ]);
    c.fillRect(-22, HY - 30, 44, 30);
    c.fillStyle = tone("#e8e1d3", b * 1.1);
    c.beginPath();
    poly(
      c,
      [
        [-27, HY - 29],
        [27, HY - 29],
        [0, HY - 55],
      ],
      true,
    );
    c.fill();
    c.strokeStyle = tone("#bfb6a4", b);
    c.lineWidth = 1.4;
    c.beginPath();
    poly(
      c,
      [
        [-27, HY - 29],
        [0, HY - 55],
        [27, HY - 29],
      ],
      false,
    );
    c.stroke();
    c.fillStyle = tone("#6d5b48", b);
    c.fillRect(-5, HY - 16, 10, 16);
    // its window glows once the niche is lit
    const wk = clamp01((b - 0.3) * 1.3);
    c.fillStyle = wk > 0 ? css(mix("#3a342e", "#ffcf86", wk)) : tone("#3a342e", b);
    c.fillRect(9, HY - 25, 8, 8);
    // the dome
    c.beginPath();
    c.moveTo(-45, -13);
    c.lineTo(-45, -72);
    c.bezierCurveTo(-45, -106, -23, -119, 0, -119);
    c.bezierCurveTo(23, -119, 45, -106, 45, -72);
    c.lineTo(45, -13);
    c.fillStyle = rgba("#d6ece3", 0.08 * Math.min(1, b));
    c.fill();
    c.strokeStyle = rgba("#eaf6f0", 0.14 + 0.36 * Math.min(1, b));
    c.lineWidth = 1.8;
    c.stroke();
    c.beginPath();
    c.arc(0, -125, 6, 0, TAU);
    c.fillStyle = rgba("#e8f4ee", 0.18 + 0.32 * Math.min(1, b));
    c.fill();
    c.strokeStyle = rgba("#ffffff", 0.42 * Math.min(1, b));
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-35, -26);
    c.lineTo(-35, -76);
    c.quadraticCurveTo(-34, -100, -18, -110);
    c.stroke();
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(34, -40);
    c.lineTo(34, -78);
    c.stroke();
    c.strokeStyle = rgba("#eaf6f0", 0.3 * Math.min(1, b));
    c.lineWidth = 1.4;
    c.beginPath();
    c.ellipse(0, -13, 45, 6, 0, 0, Math.PI);
    c.stroke();
  },
};

/** How lit a niche's strip is: on at its hour, with a soft swell as it warms up. */
function led(ft: number, i: number) {
  const k = seg(ft, HOURS[i], HOURS[i] + 0.55);
  return E.out(k) + 0.14 * Math.sin(Math.PI * k);
}

// ——— One niche ———

function niche(c: CanvasRenderingContext2D, n: Opening, st: Light, P: Woods, clock: Clock, inner?: () => void) {
  const x0 = n.x;
  const y0 = n.y;
  const x1 = n.x + n.w;
  const y1 = n.y + n.h;
  const { k, L, amb, tex: a } = st;
  const tl = proj(x0, y0, k);
  const tr = proj(x1, y0, k);
  const br = proj(x1, y1, k);
  const bl = proj(x0, y1, k);
  if (a > 0) {
    c.save();
    c.beginPath();
    c.rect(x0, y0, n.w, n.h);
    c.clip();
    // the recess opens: its back, then the ceiling, floor and sides, lined in oak; the wide
    // one is lined in ebonised oak, reeded, so its brass can be halo-lit
    const M = n.wide ? 0.5 : 1;
    surface(c, [tl, tr, br, bl], P.oak, amb * 1.25 + L * 0.98 * M, amb * 0.8 + L * 0.34 * M, tl[1], bl[1], a);
    if (n.wide) {
      c.globalAlpha = a;
      c.fillStyle = "rgba(16,9,5,0.66)";
      c.fillRect(tl[0], tl[1], tr[0] - tl[0], bl[1] - tl[1]);
      c.fillStyle = P.flute;
      c.fillRect(tl[0], tl[1], tr[0] - tl[0], bl[1] - tl[1]);
      c.globalAlpha = 1;
    }
    surface(c, [[x0, y0], [x1, y0], tr, tl], P.oak, amb * 0.6 + L * 0.24 * M, amb * 0.7 + L * 0.38 * M, y0, tl[1], a);
    surface(c, [bl, br, [x1, y1], [x0, y1]], P.oak, amb * 0.9 + L * 0.66 * M, amb + L * 0.86 * M, bl[1], y1, a);
    surface(c, [[x0, y0], tl, bl, [x0, y1]], P.oak, amb + L * 0.74 * M, amb * 0.75 + L * 0.3 * M, y0, y1, a);
    surface(c, [tr, [x1, y0], [x1, y1], br], P.oak, amb + L * 0.74 * M, amb * 0.75 + L * 0.3 * M, y0, y1, a);
    // the strip's warmth on the oak, and the hot spot under it
    if (L > 0)
      additive(c, () => {
        c.fillStyle = vGrad(c, y0, y1, [
          [0, rgba(WARM, 0.14 * L * a * M)],
          [0.6, rgba(WARM, 0.03 * L * a * M)],
          [1, rgba(WARM, 0)],
        ]);
        c.fillRect(x0, y0, n.w, n.h);
        pool(c, (tl[0] + tr[0]) / 2, tl[1] + 2, n.w * 0.5, n.h * 0.36, LED, 0.24 * Math.min(1.2, L) * a * M);
      });
    // what stands in it, with its shadows
    if (st.objA > 0 && n.obj) {
      const km = (1 + KD) / 2;
      const base = proj((x0 + x1) / 2, y1, km);
      const Lo = amb * 0.5 + L * (1 + 0.06 * st.step);
      c.save();
      c.globalAlpha = st.objA;
      if (L > 0) {
        const sa = Math.min(1, L) * st.objA;
        shade(c, base[0] + 4, base[1] - 34, 64, 46, 0.32 * sa);
        shade(c, base[0], base[1] - 1, 58, 8, 0.55 * sa);
      }
      c.translate(base[0], base[1] - st.drop);
      c.scale(km, km);
      DRAW[n.obj](c, Lo, clock);
      c.restore();
    }
    inner?.();
    // the LED strip, set just inside the top
    const ceil = tl[1] - y0;
    const sy = y0 + (ceil > 4 ? ceil * 0.32 : 1.5);
    if (ceil > 4) {
      c.fillStyle = rgba("#24221e", a);
      c.fillRect(x0 + 12, sy - 2, n.w - 24, 4);
    }
    if (L > 0)
      additive(c, () => {
        c.fillStyle = rgba(LED, Math.min(1, L) * (ceil > 4 ? 0.95 : 0.5) * a);
        c.fillRect(x0 + 12, sy - 1, n.w - 24, 2);
        c.fillStyle = vGrad(c, sy - 8, sy + 30, [
          [0, rgba(LED, 0)],
          [0.25, rgba(LED, 0.3 * Math.min(1.2, L) * a)],
          [1, rgba(LED, 0)],
        ]);
        c.fillRect(x0 + 4, sy - 8, n.w - 8, 38);
      });
    c.restore();
  }
  // the oak lipping round the opening, drawn in first, as if routed
  const lk = seg(clock.ft, n.start, n.start + 0.5);
  if (lk <= 0) return;
  const lb = 0.24 + 0.22 * Math.min(1, L);
  c.save();
  c.lineWidth = LIP;
  c.lineJoin = "miter";
  c.lineCap = "square";
  if (n.wide) {
    c.strokeStyle = tone("#c9a35e", 0.55 + 0.6 * Math.min(1, L));
    const head = partial(c, n.lip, E.inOut(lk));
    if (head) additive(c, () => glow(c, head[0], head[1], 34, LED, 0.9));
  } else {
    c.strokeStyle = P.oak;
    const head = partial(c, n.lip, E.inOut(lk));
    c.strokeStyle = rgba(DARK, 1 - lb);
    partial(c, n.lip, E.inOut(lk));
    if (head) additive(c, () => glow(c, head[0], head[1], 26, LED, 0.85));
  }
  if (lk >= 1) {
    // the lower lip catches the strip's light; a hairline of room light along the top
    if (L > 0) {
      c.fillStyle = rgba(LED, 0.45 * Math.min(1, L));
      c.fillRect(x0 + LIP, y1 - LIP, n.w - LIP * 2, 1.6);
    }
    c.fillStyle = rgba("#efd3a6", n.wide ? 0.35 : 0.16);
    c.fillRect(x0, y0, n.w, 1.2);
  }
  c.restore();
}

// ——— Resting niches, painted once ———

/*
 * A niche that has finished building, holds a still object and whose strip is off or fully on
 * is a function of its light alone, so it is painted once as a picture and then copied: the
 * unit's niches would otherwise cost the most of any film to draw every frame. A missing picture
 * is painted in the frame that first needs it, never put off to a later one, so a frame is the
 * same whatever was drawn before it. Pictures are keyed by all that is in them: the niche, its
 * light and their resolution, which steps by a sixteenth of a doubling at or above the canvas's,
 * so the camera's slow settle as the film opens reuses a picture instead of painting one a frame.
 */
const STEPS = 16;
const PAD = 2;
const MAX_PICTURES = 40;
const pictures = new Map<string, HTMLCanvasElement>();
/** Any moment after a niche has settled: what a picture is painted at. */
const SETTLED: Clock = { ft: DURATION, t: 0 };

/** The pictures' resolution step for this canvas (canvas pixels per frame unit, rounded up), or null to draw directly. */
function resolution(env: RoomEnv): number | null {
  const m = typeof env.c.getTransform === "function" ? env.c.getTransform() : undefined;
  const px = m ? Math.hypot(m.a, m.b) : env.s;
  return px > 0.05 && px <= 4 ? Math.ceil(Math.log2(px) * STEPS - 1e-6) : null;
}

function resting(n: Niche, st: Light, ft: number) {
  if (n.obj === "hourglass" || n.obj === "candles") return false;
  if (seg(ft, n.start, n.start + 0.5) < 1 || st.tex < 1 || st.objA < 1 || st.drop > 0) return false;
  if (st.step !== 0 && st.step !== 1) return false;
  return st.L === 0 || Math.abs(st.L - (1 + 0.2 * st.step)) < 1e-6;
}

function drawNiche(c: CanvasRenderingContext2D, n: Niche, i: number, st: Light, P: Woods, env: RoomEnv, res: number | null) {
  if (res === null || !resting(n, st, env.ft)) return niche(c, n, st, P, env);
  const L = st.L === 0 ? 0 : 1 + 0.2 * st.step;
  const k = 2 ** (res / STEPS);
  const key = `${i}|${L}|${st.step}|${res}`;
  let cv = pictures.get(key);
  if (cv) pictures.delete(key);
  else {
    cv = document.createElement("canvas");
    cv.width = Math.ceil((n.w + PAD * 2) * k);
    cv.height = Math.ceil((n.h + PAD * 2) * k);
    const pc = cv.getContext("2d");
    if (pc) {
      pc.scale(k, k);
      pc.translate(PAD - n.x, PAD - n.y);
      niche(pc, n, { k: lerp(1, KD, 1), tex: 1, amb: 0.17, L, step: st.step, objA: 1, drop: 0 }, patterns(pc), SETTLED);
    }
    if (pictures.size >= MAX_PICTURES) pictures.delete(pictures.keys().next().value!);
  }
  pictures.set(key, cv);
  c.drawImage(cv, n.x - PAD, n.y - PAD, cv.width / k, cv.height / k);
}

// ——— The year and the logo, in the wide niche ———

const BRASS: Stops = [
  [0, "#fbebbd"],
  [0.18, "#e2bf78"],
  [0.42, "#b08744"],
  [0.58, "#e8c882"],
  [0.8, "#bf9450"],
  [1, "#93703a"],
];
function brassAt(p: number) {
  for (let i = 1; i < BRASS.length; i++) {
    if (p <= BRASS[i][0]) {
      const [p0, a] = BRASS[i - 1];
      const [p1, b] = BRASS[i];
      return mix(a, b, (p - p0) / (p1 - p0));
    }
  }
  return rgb(BRASS[BRASS.length - 1][1]);
}
/** The metal's bands down the letters, each with a fine streak from the brushing. */
const BANDS = (() => {
  const r = mulberry32(77);
  return Array.from({ length: 37 }, (_, i) => {
    const p = i / 36;
    const col = brassAt(p);
    const j = 1 + (r() - 0.5) * 0.16;
    return [p, [Math.min(255, col[0] * j), Math.min(255, col[1] * j), Math.min(255, col[2] * j)]] as const;
  });
})();
/** Brushed brass from y0 to y1, at brightness b. */
function brass(c: CanvasRenderingContext2D, y0: number, y1: number, b: number) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  for (const [p, col] of BANDS) g.addColorStop(p, tone(col, b));
  return g;
}

function year(env: RoomEnv, halo: number, wideL: number) {
  const { c, ft, s } = env;
  const ya = appear(ft, 2.4, 3.3) * yearLeft(env);
  if (ya <= 0) return;
  const size = 160;
  c.save();
  c.font = `700 ${size}px ${FONT_DISPLAY}`;
  const asc = c.measureText("2026").actualBoundingBoxAscent || size * 0.7;
  c.restore();
  const rise = (1 - appear(ft, 2.4, 3.3)) * 18;
  const baseY = VP[1] + asc / 2 + rise;
  // the halo: light thrown back onto the reeded panel round the letters
  if (halo > 0)
    additive(c, () => {
      pool(c, 540, VP[1], 390, 104, WARM, 0.3 * halo * ya);
      pool(c, 540, VP[1], 260, 66, LED, 0.18 * halo * ya);
    });
  const b = lerp(0.68, 1.12, Math.max(halo, wideL * 0.6));
  // the letters stand off the panel: first their dark returns, throwing the halo (or, before
  // midnight, a soft shadow), then the brushed faces, a touch up and to the left
  c.save();
  c.shadowOffsetY = lerp(6, 0, halo) * s;
  drawYear(c, ft, 544, baseY + 5, size, {
    alpha: ya,
    color: "#1c1108",
    glow: mix("#000000", GLOW, halo),
    glowA: lerp(0.6, 1, halo),
    glowR: lerp(12, 52, halo),
    s,
  });
  c.restore();
  drawYear(c, ft, 540, baseY, size, { alpha: ya, paint: brass(c, baseY - asc, baseY, b) });
}

function logo(env: RoomEnv, art: LogoArt) {
  const { c, ft, s } = env;
  const k = seg(ft, INTRO, 7.3);
  if (k <= 0) return;
  const box = logoBox(art, 440, 126);
  const pw = box.w + 64;
  const ph = box.h + 44;
  const a = E.out(k);
  const sc = lerp(0.9, 1, E.out(k));
  const lh = appear(ft, 6.85, 7.9);
  c.save();
  c.translate(540, VP[1]);
  c.scale(sc, sc);
  additive(c, () => {
    pool(c, 0, 0, pw * 0.82, ph * 0.95, WARM, 0.42 * lh * a);
    pool(c, 0, 0, pw * 0.62, ph * 0.72, LED, 0.3 * lh * a);
  });
  c.globalAlpha = a;
  c.shadowColor = rgba(GLOW, 0.95 * lh);
  c.shadowBlur = 42 * s;
  // the plate continues the logo's own background, so no box shows inside it
  c.fillStyle = ground(c, art, 0, box.h);
  c.fillRect(-pw / 2, -ph / 2, pw, ph);
  noShadow(c);
  c.fillStyle = vGrad(c, -ph / 2, ph / 2, [
    [0, "rgba(255,250,236,0.1)"],
    [0.5, "rgba(60,40,20,0)"],
    [1, "rgba(60,40,20,0.2)"],
  ]);
  c.fillRect(-pw / 2, -ph / 2, pw, ph);
  c.lineWidth = 3;
  c.strokeStyle = brass(c, -ph / 2, ph / 2, 1);
  c.strokeRect(-pw / 2, -ph / 2, pw, ph);
  drawArt(c, art, 0, 0, box.w, box.h, appear(ft, 6.8, 7.35));
  // a sheen of light crossing the plate as it lands
  const sw = seg(ft, 7.0, 7.9);
  if (sw > 0 && sw < 1) {
    c.save();
    c.beginPath();
    c.rect(-pw / 2, -ph / 2, pw, ph);
    c.clip();
    const sx = lerp(-pw * 0.8, pw * 0.8, E.inOut(sw));
    c.globalAlpha = a * Math.sin(sw * Math.PI) * 0.55;
    c.fillStyle = hGrad(c, sx - 60, sx + 60, [
      [0, "rgba(255,248,230,0)"],
      [0.5, "rgba(255,248,230,0.8)"],
      [1, "rgba(255,248,230,0)"],
    ]);
    c.fillRect(-pw / 2, -ph / 2, pw, ph);
    c.restore();
  }
  c.restore();
}

export const shelf: Room = {
  stars: { share: 0, to: 0 },
  draw(env) {
    const { c, ft, t } = env;
    const P = patterns(c);
    const step = lit(ft, 1.0);
    const halo = appear(ft, 5.6, 6.5) * yearLeft(env);
    const wideOn = lit(ft, 0.8);
    const e = edges(env);

    // the lacquered wall, to every edge of the canvas
    backdrop(env, WALL);
    // its gloss: the soft reflection of a window, and a fainter one opposite
    c.fillStyle = hGrad(c, 690, 900, [
      [0, "rgba(205,232,214,0)"],
      [0.5, "rgba(205,232,214,0.05)"],
      [1, "rgba(205,232,214,0)"],
    ]);
    c.fillRect(690, e.top, 210, e.bottom - e.top);
    c.fillStyle = hGrad(c, 140, 250, [
      [0, "rgba(205,232,214,0)"],
      [0.5, "rgba(205,232,214,0.028)"],
      [1, "rgba(205,232,214,0)"],
    ]);
    c.fillRect(140, e.top, 110, e.bottom - e.top);
    // the room is dark at first
    const dark = 1 - (0.45 + 0.55 * appear(ft, 0, 1.1));
    if (dark > 0) {
      c.fillStyle = rgba("#000000", dark);
      c.fillRect(e.left, e.top, e.right - e.left, e.bottom - e.top);
    }

    // the niches' states
    const states = NICHES.map((n): Light => {
      const ex = E.out(seg(ft, n.start + 0.3, n.start + 1.05));
      const on = led(ft, n.hour);
      const oa = seg(ft, n.objAt, n.objAt + 0.45);
      return { k: lerp(1, KD, ex), tex: ex, amb: 0.17 * ex, L: on * (1 + 0.2 * step), step, objA: E.out(oa), drop: (1 - E.out(oa)) * 14 };
    });
    const wex = E.out(seg(ft, WIDE.start + 0.3, WIDE.start + 1.05));
    const wst: Light = { k: lerp(1, KD, wex), tex: wex, amb: 0.17 * wex, L: wideOn * 0.85, step, objA: 0, drop: 0 };

    // light thrown back onto the lacquer round each lit niche
    additive(c, () => {
      NICHES.forEach((n, i) => {
        const L = states[i].L;
        if (L > 0) glow(c, n.x + n.w / 2, n.y + n.h / 2, n.w * 0.95, WARM, 0.07 * Math.min(1.2, L));
      });
      if (halo + wideOn > 0) pool(c, 540, VP[1], 620, 300, WARM, 0.08 * wideOn + 0.07 * halo);
    });

    // the unit's oak surround, with the shadow it throws on the wall
    const fk = seg(ft, 0.3, 1.25);
    if (fk > 0) {
      c.save();
      if (fk >= 1) {
        c.strokeStyle = "rgba(0,0,0,0.35)";
        c.lineWidth = 10;
        c.strokeRect(UX0 - 4, UY0 - 2, UX1 - UX0 + 8, UY1 - UY0 + 10);
      }
      c.lineWidth = FR;
      c.lineJoin = "miter";
      c.strokeStyle = P.oak;
      const head = partial(c, FRAME, E.inOut(fk));
      c.strokeStyle = rgba(DARK, 0.62 - 0.2 * step);
      partial(c, FRAME, E.inOut(fk));
      if (head) additive(c, () => glow(c, head[0], head[1], 40, LED, 0.9));
      if (fk >= 1) {
        c.fillStyle = rgba("#f0d3a4", 0.22);
        c.fillRect(UX0, UY0, UX1 - UX0, 1.4);
      }
      c.restore();
    }

    // the twelve niches, and the wide one with the year
    const res = resolution(env);
    NICHES.forEach((n, i) => drawNiche(c, n, i, states[i], P, env, res));
    niche(c, WIDE, wst, P, env, () => {
      year(env, halo, wideOn);
      if (env.art) logo(env, env.art);
      if (ft > 5.7) motes(c, "#ffd9a0", t, [170, 910, 520, 700], 16, 0.4 * Math.max(wideOn, step), 9);
    });

    // the ledge below, and the light that spills onto it at midnight
    const la = appear(ft, 1.0, 2.0);
    if (la > 0) {
      c.save();
      c.globalAlpha = la;
      c.fillStyle = P.oak;
      c.fillRect(72, 1083, 936, 17);
      c.fillStyle = vGrad(c, 1083, 1100, [
        [0, rgba(DARK, 0.5 - 0.35 * step)],
        [0.28, rgba(DARK, 0.62 - 0.2 * step)],
        [1, rgba(DARK, 0.8)],
      ]);
      c.fillRect(72, 1083, 936, 17);
      c.fillStyle = rgba("#efd0a0", 0.2 + 0.45 * step);
      c.fillRect(72, 1083, 936, 1.5);
      // its shadow on the wall, gone by the line the words keep below
      c.fillStyle = vGrad(c, 1100, 1110, [
        [0, "rgba(0,0,0,0.45)"],
        [1, "rgba(0,0,0,0)"],
      ]);
      c.fillRect(72, 1100, 936, 10);
      c.restore();
    }
    if (step > 0)
      additive(c, () => {
        c.fillStyle = vGrad(c, UY1, 1083, [
          [0, rgba(WARM, 0.34 * step)],
          [1, rgba(WARM, 0.1 * step)],
        ]);
        c.fillRect(UX0 + 14, UY1, UX1 - UX0 - 28, 1083 - UY1);
        c.fillStyle = rgba(LED, 0.55 * step);
        c.fillRect(UX0 + 14, 1083, UX1 - UX0 - 28, 2);
        pool(c, 540, 1086, 470, 22, WARM, 0.24 * step);
      });
  },
};
