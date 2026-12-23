/**
 * Concept Sketch: a page of a designer's spiral sketchbook. A living-room corner draws itself
 * in pen, in two-point perspective, its lines overshooting their corners the way designers
 * sketch: a boucle tub chair and ottoman, a brass arc lamp, a side table and vase, a
 * fiddle-leaf fig in a basket, a window with a linen sheer, a framed print, a rug. Twelve
 * marker dabs fill a test strip under the drawing, one an hour, and each colour washes into
 * its part of the drawing. At midnight the designer revises the year: the 6 struck through,
 * a 7 in ochre marker inside a revision cloud, while the lamp gets its yellow marker glow and
 * white gel-pen highlights catch every edge. A studio's logo arrives as a printed card taped
 * onto the page where the year was.
 *
 * The one light film. On a greeting page and in the video the paper is the frame, lying on the
 * night with a soft shadow round it (the page's buttons are drawn for the dark); in the maker's
 * card window it fills the window to its corners.
 */
import {
  E,
  FONT_DISPLAY,
  FONT_HAND,
  H,
  HOURS,
  INTRO,
  MIDNIGHT,
  TAU,
  W,
  appear,
  clamp01,
  drawArt,
  edges,
  grain,
  ground,
  hGrad,
  handLine,
  hour,
  layer,
  lerp,
  logoBox,
  mulberry32,
  noShadow,
  partial,
  poly,
  rgb,
  rgba,
  seg,
  shadow,
  vGrad,
  yearLeft,
  type Room,
  type RoomEnv,
  type Stops,
} from "./kit.ts";

type P = [number, number];
/** A short line, from (x0, y0) to (x1, y1). */
type Seg = [number, number, number, number];
/** A marker stroke: a line and its strength. */
type Stroke = [number, number, number, number, number];
interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const INK = "#2a2420";
const SIENNA = "#b0452a";
const OCHRE = "#d9891c";
const PAPER = "#efe7d8";
/** The printed card a studio's logo arrives on. */
const CARD = "#fbf8f1";
const FRAME: Box = { left: 0, right: W, top: 0, bottom: H };

// ——— Geometry ———

/** A Catmull-Rom spline through control points, `per` points a span. */
function cr(ctrl: readonly P[], per: number): P[] {
  const out: P[] = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)];
    const p1 = ctrl[i];
    const p2 = ctrl[i + 1];
    const p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    for (let j = 0; j < per; j++) {
      const t = j / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const at = (k: 0 | 1) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      out.push([at(0), at(1)]);
    }
  }
  const end = ctrl[ctrl.length - 1];
  out.push([end[0], end[1]]);
  return out;
}

function bez(p0: P, p1: P, p2: P, p3: P, n: number): P[] {
  const out: P[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return out;
}

/** An elliptical arc from angle a0 to a1, as n + 1 points. */
function ell(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): P[] {
  const out: P[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}

/** A pen's unsteadiness: a slow seeded wobble across the line. */
function wob(pts: readonly P[], seed: number, amp: number): P[] {
  const r = mulberry32(seed);
  const ph1 = r() * TAU;
  const ph2 = r() * TAU;
  const f1 = 1 + r() * 1.5;
  const f2 = 3 + r() * 3;
  const n = pts.length;
  const Ls = [0];
  for (let i = 1; i < n; i++) Ls.push(Ls[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const tot = Ls[n - 1] || 1;
  const out: P[] = [];
  for (let j = 0; j < n; j++) {
    const a = pts[Math.max(0, j - 1)];
    const b = pts[Math.min(n - 1, j + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1;
    const k = Ls[j] / tot;
    const off = amp * (0.65 * Math.sin(k * f1 * TAU + ph1) + 0.35 * Math.sin(k * f2 * TAU + ph2));
    out.push([pts[j][0] - (dy / d) * off, pts[j][1] + (dx / d) * off]);
  }
  return out;
}

/** Runs a line on past both ends, as a quick hand does. */
function over(pts: P[], o: number): P[] {
  const n = pts.length;
  if (n < 2 || !o) return pts;
  const [a, b, y, z] = [pts[0], pts[1], pts[n - 1], pts[n - 2]];
  const da = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
  const dz = Math.hypot(y[0] - z[0], y[1] - z[1]) || 1;
  return [[a[0] + ((a[0] - b[0]) / da) * o * 0.6, a[1] + ((a[1] - b[1]) / da) * o * 0.6], ...pts, [y[0] + ((y[0] - z[0]) / dz) * o, y[1] + ((y[1] - z[1]) / dz) * o]];
}

// ——— The room in two-point perspective ———

const CX = 600;
const CT = 575;
const CB = 845;
const SL = 0.108;
const baseL = (x: number) => CB - SL * (x - CX);
const topL = (x: number) => CT + SL * (x - CX);
const baseR = (x: number) => CB + SL * (x - CX);
const topR = (x: number) => CT - SL * (x - CX);
/** A point on the left or right wall: x across, f of the wall's height up. */
const onL = (x: number, f: number): P => {
  const b = baseL(x);
  return [x, b - f * (b - topL(x))];
};
const onR = (x: number, f: number): P => {
  const b = baseR(x);
  return [x, b - f * (b - topR(x))];
};

const RUG: P[] = [[500, 880], [850, 931.7], [448.2, 1020.8], [120, 927.9]];
// the floor's wash ends in a loose curve, as a sketch's vignette does
const FLOOR: P[] = [[80, baseL(80)], [600, 845], [1006, baseR(1006)], ...cr([[1006, 944], [968, 996], [830, 1030], [610, 1042], [380, 1040], [196, 1026], [100, 1000], [80, 962]], 6)];
const WIN = [onR(722, 0.88), onR(900, 0.88), onR(900, 0.28), onR(722, 0.28)];
const PRINT = [onL(110, 0.86), onL(250, 0.86), onL(250, 0.52), onL(110, 0.52)];
const printPt = (u: number, v: number) => onL(lerp(127, 233, u), lerp(0.565, 0.815, v));
const rodY = (x: number) => onR(x, 0.93)[1];

const CHAIR_OUT: P[] = [[246, 923], [240, 883], [238, 845], [248, 803], [276, 771], [322, 753], [372, 748], [422, 754], [464, 771], [490, 803], [500, 843], [498, 883], [492, 921]];
const CHAIR_IN: P[] = [[268, 899], [266, 865], [276, 831], [304, 811], [372, 803], [438, 811], [466, 831], [474, 863], [470, 897]];
const CHAIR_SIL = [...cr(CHAIR_OUT, 6), ...cr([[492, 921], [482, 929], [430, 940], [370, 945], [310, 940], [256, 931], [246, 923]], 6)];
const SEAT_FRONT = [...cr([[270, 877], [370, 885], [468, 875]], 8), ...cr([[466, 913], [370, 922], [272, 915]], 8)];
const SEAT_IN = [...cr(CHAIR_IN, 6), ...cr([[468, 875], [370, 885], [270, 877]], 8)];
const OTTO_SIL = [...ell(470, 1000, 56, 14, Math.PI, TAU, 18), ...cr([[526, 1000], [522, 1024], [470, 1034], [418, 1024], [414, 1000]], 6)];
const TABLE_SIL: P[] = [...ell(668, 880, 40, 10, Math.PI, TAU, 16), [708, 880], [708, 887], [673, 896], [671, 954], [692, 960], [668, 967], [644, 960], [665, 954], [663, 896], [628, 887], [628, 880]];
const VASE_L: P[] = [[656, 877], [650, 862], [653, 846], [662, 836], [663, 822], [659, 816]];
const VASE_R: P[] = [[680, 877], [686, 862], [683, 846], [674, 836], [673, 822], [677, 816]];
const VASE_SIL = [...cr(VASE_L, 5), ...cr([...VASE_R].reverse(), 5)];
const SHADE = cr([[352, 612], [360, 582], [384, 563], [410, 557], [436, 563], [460, 582], [468, 612]], 6);
const SHADE_SIL = [...SHADE, ...ell(410, 612, 58, 9, 0, Math.PI, 12)];
const ARC = bez([560, 960], [578, 600], [548, 470], [412, 556], 40);
const BASKET_SIL = [...ell(945, 930, 50, 12, Math.PI, TAU, 16), ...cr([[995, 930], [988, 975], [978, 1010], [945, 1017], [912, 1010], [902, 975], [895, 930]], 6)];
const CURTAIN_X = [670, 684, 698, 712, 726, 738];
const curtainLine = (x: number, i: number): P[] => {
  const pts: P[] = [];
  const top = rodY(x) + 4;
  const bot = baseR(x) - 6;
  const ph = mulberry32(80 + i)() * TAU;
  for (let k = 0; k <= 14; k++) {
    const s = k / 14;
    pts.push([x + Math.sin(s * 5 + ph) * 3.2 * (0.4 + s), lerp(top, bot, s)]);
  }
  return pts;
};
const CURTAIN_SIL = [...curtainLine(CURTAIN_X[0], 0), ...curtainLine(CURTAIN_X[5], 5).reverse()];

// the fiddle-leaf fig: [base x, base y, length, width, angle in degrees]
const LEAF = [
  [944, 664, 70, 46, -95], [940, 702, 72, 48, -142], [946, 716, 70, 46, -40], [916, 800, 64, 42, -168],
  [938, 760, 66, 44, -118], [968, 742, 56, 40, -24], [944, 800, 62, 40, -62], [941, 852, 62, 40, 158], [947, 870, 58, 38, 22],
] as const;
function leafPts(l: (typeof LEAF)[number]): P[] {
  const a = (l[4] * Math.PI) / 180;
  const d = [Math.cos(a), Math.sin(a)];
  const n = [-d[1], d[0]];
  const Lp: P[] = [];
  const Rp: P[] = [];
  for (let i = 0; i <= 12; i++) {
    const s = i / 12;
    const hw = l[3] * 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.9)), 0.85) * (0.72 + 0.42 * s);
    const px = l[0] + d[0] * l[2] * s;
    const py = l[1] + d[1] * l[2] * s;
    Lp.push([px + n[0] * hw, py + n[1] * hw]);
    Rp.push([px - n[0] * hw, py - n[1] * hw]);
  }
  return [...Lp, ...Rp.reverse()];
}
const LEAVES = LEAF.map(leafPts);

// ——— The pen's lines, each object in its own layer (back to front) ———

interface Line {
  a: number;
  b: number;
  w: number;
  pts: P[];
  col: string;
}
const WALL: Line[] = [];
const RUGO: Line[] = [];
const WINO: Line[] = [];
const CUR: Line[] = [];
const PRI: Line[] = [];
const PLANT: Line[] = [];
const TABLE: Line[] = [];
const LAMP: Line[] = [];
const CHAIR: Line[] = [];
const OTTO: Line[] = [];
/** Each line's wobble is seeded in the order the lines are made. */
let seed = 11;
const line = (o: Line[], a: number, b: number, w: number, pts: P[], al = 0.9) => {
  o.push({ a, b, w, pts, col: rgba(INK, al) });
};
const straight = (o: Line[], a: number, b: number, w: number, p: P, q: P, al?: number, ov = 9) => line(o, a, b, w, handLine(p[0], p[1], q[0], q[1], seed++, 1.4, ov), al);
const curve = (o: Line[], a: number, b: number, w: number, ctrl: P[], al?: number, amp = 1.2, ov = 5, per = 8) => line(o, a, b, w, over(wob(cr(ctrl, per), seed++, amp), ov), al);
const path = (o: Line[], a: number, b: number, w: number, pts: P[], al?: number, amp = 1, ov = 4) => line(o, a, b, w, over(wob(pts, seed++, amp), ov), al);
const SIDES = [[0, 1], [1, 2], [2, 3], [3, 0]] as const;

// walls: the corner, the floor lines, the skirting, a few boards
straight(WALL, 0.4, 0.95, 2.6, [600, 848], [600, 548], 0.9, 6);
straight(WALL, 0.55, 1.15, 2.6, [600, 845], [84, baseL(84)]);
straight(WALL, 0.6, 1.2, 2.6, [600, 845], [1004, baseR(1004)]);
straight(WALL, 0.85, 1.3, 1.4, onL(598, 0.045), onL(84, 0.045), 0.6);
straight(WALL, 0.9, 1.35, 1.4, onR(602, 0.045), onR(1004, 0.045), 0.6);
straight(WALL, 1.2, 1.55, 1.3, [86, 942], [222, 984], 0.42, 4);
straight(WALL, 1.25, 1.6, 1.3, [86, 984], [190, 1022], 0.42, 4);
straight(WALL, 1.3, 1.65, 1.3, [640, 1004], [830, 1030], 0.42, 4);
// the rug: outline, inner border, fringe along the near edges
SIDES.forEach(([p, q], i) => straight(RUGO, 2.1 + i * 0.1, 2.5 + i * 0.1, 2, RUG[p], RUG[q], 0.85, 6));
const RIN = RUG.map((p): P => [lerp(p[0], 474, 0.1), lerp(p[1], 940, 0.1)]);
SIDES.forEach(([p, q], i) => straight(RUGO, 2.4 + i * 0.08, 2.7 + i * 0.08, 1.3, RIN[p], RIN[q], 0.55, 2));
const FRINGE: Seg[] = [];
for (const [p, q] of [[2, 3], [1, 2]] as const) {
  for (let i = 1; i < 12; i++) {
    const k = i / 12;
    const x = lerp(RUG[p][0], RUG[q][0], k);
    const y = lerp(RUG[p][1], RUG[q][1], k);
    FRINGE.push([x, y, x - 2, y + 9]);
  }
}
// the window: frame, a second line for its depth, mullion, transom, sill
SIDES.forEach(([p, q], i) => straight(WINO, 0.9 + i * 0.1, 1.25 + i * 0.1, 2.3, WIN[p], WIN[q], 0.9, 7));
const WIN_IN = [onR(730, 0.855), onR(892, 0.855), onR(892, 0.305), onR(730, 0.305)];
SIDES.forEach(([p, q], i) => straight(WINO, 1.2 + i * 0.06, 1.45 + i * 0.06, 1.3, WIN_IN[p], WIN_IN[q], 0.6, 2));
straight(WINO, 1.35, 1.6, 1.8, onR(811, 0.855), onR(811, 0.305), 0.8, 3);
straight(WINO, 1.4, 1.65, 1.8, onR(730, 0.64), onR(892, 0.64), 0.8, 3);
straight(WINO, 1.45, 1.75, 2.2, onR(712, 0.255), onR(912, 0.255), 0.85, 5);
straight(WINO, 1.5, 1.8, 1.4, onR(714, 0.235), onR(910, 0.235), 0.6, 3);
// the curtain: rod, folds, hem
straight(CUR, 1.15, 1.45, 2.2, [664, rodY(664)], [922, rodY(922)], 0.9, 4);
CURTAIN_X.forEach((x, i) => {
  const edge = i === 0 || i === 5;
  path(CUR, 1.35 + i * 0.05, 1.8 + i * 0.05, edge ? 1.8 : 1.2, curtainLine(x, i), edge ? 0.8 : 0.5, 0.6, 2);
});
path(CUR, 1.75, 1.95, 1.4, cr([[670, baseR(670) - 6], [690, baseR(690) - 2], [710, baseR(710) - 7], [738, baseR(738) - 4]], 6), 0.7, 0.6, 2);
// the framed print: frame, mat, an arch and a sun
SIDES.forEach(([p, q], i) => straight(PRI, 1.0 + i * 0.08, 1.3 + i * 0.08, 2.2, PRINT[p], PRINT[q], 0.9, 6));
const MAT = [printPt(0, 1), printPt(1, 1), printPt(1, 0), printPt(0, 0)];
SIDES.forEach(([p, q], i) => straight(PRI, 1.25 + i * 0.05, 1.45 + i * 0.05, 1.2, MAT[p], MAT[q], 0.55, 1));
const ARCH_PTS: P[] = [printPt(0.3, 0.14)];
for (let j = 0; j <= 14; j++) {
  const a = Math.PI + (j / 14) * Math.PI;
  ARCH_PTS.push(printPt(0.5 + 0.2 * Math.cos(a), 0.52 + 0.3 * -Math.sin(a)));
}
ARCH_PTS.push(printPt(0.7, 0.14));
path(PRI, 1.45, 1.8, 1.8, ARCH_PTS, 0.85, 0.5, 2);
straight(PRI, 1.5, 1.75, 1.4, printPt(0.12, 0.14), printPt(0.88, 0.14), 0.7, 2);
const SUN: P[] = [];
for (let i = 0; i <= 18; i++) {
  const a = (i / 18) * TAU * 1.08;
  SUN.push(printPt(0.74 + 0.07 * Math.cos(a), 0.78 + 0.09 * Math.sin(a)));
}
path(PRI, 1.6, 1.85, 1.4, SUN, 0.7, 0.3, 0);
// the plant: basket, weave, stems, leaves
path(PLANT, 2.0, 2.35, 2.2, ell(945, 930, 50, 12, Math.PI * 0.95, Math.PI * 3.08, 30), 0.9, 0.6, 3);
curve(PLANT, 2.1, 2.4, 2.2, [[895, 930], [902, 975], [912, 1010], [945, 1017], [978, 1010], [988, 975], [995, 930]], 0.9, 0.8, 3);
const WEAVE: P[][] = [];
for (let y = 944; y < 1010; y += 13) WEAVE.push(ell(945, y, 49 - (y - 930) * 0.24, 10, 0.15, Math.PI - 0.15, 10));
for (let x = -40; x <= 40; x += 13) WEAVE.push([[945 + x, 940], [945 + x * 0.66, 1012]]);
curve(PLANT, 2.2, 2.6, 2.2, [[945, 925], [940, 862], [946, 792], [938, 722], [944, 664]], 0.85, 1, 2);
curve(PLANT, 2.3, 2.55, 1.8, [[942, 846], [928, 822], [916, 800]], 0.8, 0.6, 1);
curve(PLANT, 2.32, 2.58, 1.8, [[944, 772], [958, 756], [968, 742]], 0.8, 0.6, 1);
const LEAF_LINES = LEAVES.map((pts, i) => {
  const l = LEAF[i];
  const a = (l[4] * Math.PI) / 180;
  const vein: P[] = [[l[0], l[1]], [l[0] + Math.cos(a) * l[2] * 0.88, l[1] + Math.sin(a) * l[2] * 0.88]];
  return { a: 2.35 + i * 0.06, outline: over(wob([...pts, pts[0]], 300 + i, 0.7), 3), vein };
});
// the side table and vase, a branch in it
path(TABLE, 1.9, 2.2, 2.2, ell(668, 880, 40, 10, Math.PI * 0.9, Math.PI * 3.05, 26), 0.9, 0.5, 3);
path(TABLE, 2.05, 2.25, 1.6, ell(668, 887, 40, 10, 0.05, Math.PI - 0.05, 12), 0.7, 0.4, 2);
straight(TABLE, 2.1, 2.3, 1.8, [663, 896], [665, 956], 0.85, 2);
straight(TABLE, 2.12, 2.32, 1.8, [673, 896], [671, 956], 0.85, 2);
path(TABLE, 2.2, 2.4, 1.8, ell(668, 961, 24, 6, Math.PI, Math.PI * 3.05, 18), 0.85, 0.3, 2);
curve(TABLE, 2.15, 2.35, 1.8, VASE_L, 0.9, 0.4, 1, 5);
curve(TABLE, 2.18, 2.38, 1.8, VASE_R, 0.9, 0.4, 1, 5);
path(TABLE, 2.3, 2.4, 1.4, ell(668, 816, 9, 3, 0, TAU * 1.05, 12), 0.8, 0.2, 0);
curve(TABLE, 2.35, 2.6, 1.4, [[669, 816], [673, 796], [684, 776], [699, 752]], 0.8, 0.5, 2);
curve(TABLE, 2.38, 2.62, 1.4, [[667, 816], [661, 796], [649, 778]], 0.8, 0.5, 2);
const TWIGS = [[676, 790, -0.9], [686, 772, 0.5], [694, 760, -1.1], [663, 795, 2.4], [653, 783, 2.0], [698, 752, -0.4]] as const;
// the lamp: base, the arc, the dome shade, the bulb
path(LAMP, 1.6, 1.85, 2.2, ell(560, 964, 30, 8, Math.PI * 0.95, Math.PI * 3.05, 26), 0.9, 0.4, 2);
line(LAMP, 1.7, 2.35, 3, over(wob(ARC, 77, 0.8), 2), 0.92);
line(LAMP, 1.75, 2.38, 1.4, over(wob(ARC.map((p, i): P => [p[0] + 3.2 * (1 - i / 40), p[1] + 1.5]), 78, 0.6), 1), 0.5);
path(LAMP, 2.1, 2.4, 2.4, SHADE, 0.92, 0.6, 4);
path(LAMP, 2.25, 2.5, 1.8, ell(410, 612, 58, 9, -0.1, Math.PI * 2.05, 24), 0.85, 0.3, 2);
path(LAMP, 2.4, 2.55, 1.4, ell(410, 621, 8, 6, 0, Math.PI, 8), 0.7, 0.2, 0);
// the chair: outer contour, the ridge, arm fronts, cushion, plinth, legs
curve(CHAIR, 1.3, 1.95, 2.8, CHAIR_OUT, 0.92, 1.4, 6);
curve(CHAIR, 1.55, 2.05, 2.2, CHAIR_IN, 0.85, 1.1, 4);
curve(CHAIR, 1.7, 1.9, 2.4, [[246, 923], [256, 931], [268, 927], [268, 899]], 0.9, 0.4, 2);
curve(CHAIR, 1.72, 1.92, 2.4, [[492, 921], [482, 929], [470, 925], [470, 897]], 0.9, 0.4, 2);
curve(CHAIR, 1.8, 2.05, 2.2, [[270, 877], [370, 885], [468, 875]], 0.9, 0.8, 3);
curve(CHAIR, 1.85, 2.1, 2.2, [[272, 915], [370, 922], [466, 913]], 0.85, 0.8, 3);
curve(CHAIR, 1.9, 2.15, 2.4, [[256, 931], [310, 940], [370, 945], [430, 940], [482, 929]], 0.9, 0.8, 3);
straight(CHAIR, 2.0, 2.15, 2.6, [268, 939], [262, 969], 0.9, 2);
straight(CHAIR, 2.02, 2.17, 2.6, [472, 937], [478, 966], 0.9, 2);
// the ottoman: top, sides, button and creases
path(OTTO, 2.1, 2.4, 2.4, ell(470, 1000, 56, 14, Math.PI * 0.95, Math.PI * 3.06, 28), 0.9, 0.5, 3);
curve(OTTO, 2.25, 2.5, 2.4, [[414, 1000], [418, 1024], [470, 1034], [522, 1024], [526, 1000]], 0.9, 0.6, 2);
const CREASE: Seg[] = [];
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * TAU + 0.3;
  CREASE.push([470 + Math.cos(a) * 6, 1000 + Math.sin(a) * 1.6, 470 + Math.cos(a) * 24, 1000 + Math.sin(a) * 6]);
}

// ——— The marker washes ———

const MARKERS = [
  ["W2", "#cfc4b3"], ["W4", "#b3a593"], ["E33", "#d9a46a"], ["E41", "#e6d2ab"], ["B91", "#a3b6bd"], ["W00", "#d9cfba"],
  ["E08", "#cc744d"], ["Y26", "#e0aa4c"], ["G85", "#8fa478"], ["E37", "#bb8a57"], ["BG72", "#5f847e"], ["Y11", "#f5cd52"],
] as const;
/** Parallel marker strokes covering a polygon (clipped to it when drawn). */
function hatch(pts: readonly P[], ang: number, gap: number, sd: number): Stroke[] {
  const d = [Math.cos(ang), Math.sin(ang)];
  const n = [-d[1], d[0]];
  let nmin = 1e9;
  let nmax = -1e9;
  let dmin = 1e9;
  let dmax = -1e9;
  for (const p of pts) {
    const pn = p[0] * n[0] + p[1] * n[1];
    const pd = p[0] * d[0] + p[1] * d[1];
    nmin = Math.min(nmin, pn);
    nmax = Math.max(nmax, pn);
    dmin = Math.min(dmin, pd);
    dmax = Math.max(dmax, pd);
  }
  const r = mulberry32(sd);
  const out: Stroke[] = [];
  for (let o = nmin + gap * 0.2; o < nmax + gap * 0.4; o += gap * (0.82 + 0.3 * r())) {
    const a0 = dmin - 12;
    const a1 = dmax + 12;
    out.push([n[0] * o + d[0] * a0, n[1] * o + d[1] * a0, n[0] * o + d[0] * a1, n[1] * o + d[1] * a1, 0.78 + 0.22 * r()]);
  }
  return out;
}
/**
 * Upright strokes up a wall, side by side, their tops following a slow wave and the wash
 * thinning out towards the wall's far end: the soft edge of a quick wash. `low` gives the
 * second, shorter pass that darkens the wall towards the floor.
 */
function wallStrokes(x0: number, x1: number, on: (x: number, f: number) => P, sd: number, far: number, low = false): Stroke[] {
  const r = mulberry32(sd);
  const out: Stroke[] = [];
  const ph = r() * TAU;
  const ph2 = r() * TAU;
  for (let x = x0; x <= x1; x += 12 + 3 * r()) {
    const edge = clamp01(Math.abs(x - far) / 130);
    const f = low ? 0.36 + 0.06 * Math.sin(x * 0.02 + ph2) : (0.86 + 0.05 * Math.sin(x * 0.011 + ph) + 0.025 * Math.sin(x * 0.043 + ph2)) * (0.6 + 0.4 * E.out(edge));
    const b = on(x, -0.01);
    const tp = on(x, f);
    out.push([x, b[1], x + 1.2, tp[1], (0.82 + 0.18 * r()) * (0.3 + 0.7 * edge)]);
  }
  return out;
}
const W_LEFT = wallStrokes(86, 598, onL, 21, 86);
const W_LEFT2 = wallStrokes(92, 598, onL, 121, 86, true);
const W_RIGHT = wallStrokes(602, 1004, onR, 22, 1004);
const W_RIGHT2 = wallStrokes(602, 998, onR, 122, 1004, true);
const H_FLOOR = hatch(FLOOR, Math.atan(-0.108), 17, 23);
const H_RUG = hatch(RUG, Math.atan(0.148), 16, 24);
const H_GLASS = hatch(WIN, -Math.PI / 4, 18, 25);
const H_CURTAIN: Stroke[] = [];
{
  const r = mulberry32(26);
  for (let x = 668; x <= 742; x += 11) H_CURTAIN.push([x, rodY(x) + 2, x + 2, baseR(x) - 4, 0.8 + 0.2 * r()]);
}
const H_CHAIR = hatch(CHAIR_SIL, -Math.PI / 3, 19, 27);
const H_CHAIR2 = hatch(SEAT_IN, -Math.PI / 3, 19, 28);
const H_SEAT = hatch(SEAT_FRONT, -Math.PI / 3, 16, 29);
const H_OTTO = hatch(OTTO_SIL, -Math.PI / 3, 17, 30);
const OTTO_SIDE = [...cr([[414, 1000], [418, 1024], [470, 1034], [522, 1024], [526, 1000]], 6), ...ell(470, 1000, 56, 14, 0, Math.PI, 14)];
const H_OTTO2 = hatch(OTTO_SIDE, -Math.PI / 3, 17, 31);
const H_BASKET = hatch(BASKET_SIL, -Math.PI / 3, 15, 32);
const H_TABLE = hatch(TABLE_SIL, -Math.PI / 2.4, 13, 33);
const H_ARCH = hatch(ARCH_PTS, -Math.PI / 3, 12, 34);
const H_SHADE = hatch(SHADE_SIL, -Math.PI / 3, 14, 35);
const H_LEAVES = LEAF.map((l, i) => hatch(LEAVES[i], (l[4] * Math.PI) / 180, 15, 40 + i));
// the walls' washes keep off the print and the window
const LW: P[][] = [[[80, baseL(80) + 4], [600, 849], [600, 380], [80, 380]], PRINT];
const RW: P[][] = [[[600, 849], [1010, baseR(1010) + 4], [1010, 380], [600, 380]], WIN];

// ——— The paper ———

const TILE = 480;
/** The sketchbook's paper, cached once: soft mottling, a few fibres and a whisper of grain. */
function paperTile() {
  return layer("sketch-paper", TILE, TILE, (c, w, h) => {
    c.fillStyle = PAPER;
    c.fillRect(0, 0, w, h);
    const r = mulberry32(91);
    // each mark drawn nine times over, so the tile repeats without a seam
    const wrapped = (paint: () => void) => {
      for (const ox of [-w, 0, w])
        for (const oy of [-h, 0, h]) {
          c.save();
          c.translate(ox, oy);
          paint();
          c.restore();
        }
    };
    for (let i = 0; i < 70; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 20 + r() * 60;
      const dark = r() < 0.5;
      wrapped(() => {
        const g = c.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, dark ? "rgba(170,148,112,0.018)" : "rgba(255,253,247,0.035)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = g;
        c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      });
    }
    c.lineCap = "round";
    for (let j = 0; j < 90; j++) {
      const fx = r() * w;
      const fy = r() * h;
      const fa = r() * TAU;
      const fl = 4 + r() * 10;
      const fb = (r() - 0.5) * 5;
      const dk = r() < 0.6;
      wrapped(() => {
        c.strokeStyle = dk ? "rgba(130,108,80,0.07)" : "rgba(255,255,250,0.3)";
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(fx, fy);
        c.quadraticCurveTo(fx + Math.cos(fa) * fl * 0.5 - Math.sin(fa) * fb, fy + Math.sin(fa) * fl * 0.5 + Math.cos(fa) * fb, fx + Math.cos(fa) * fl, fy + Math.sin(fa) * fl);
        c.stroke();
      });
    }
    grain(c, 11, 92);
  });
}
/** A pattern in frame units, `k` units to a tile pixel (where the browser can scale patterns). */
function scaled(p: CanvasPattern | null, k: number) {
  if (p && typeof p.setTransform === "function" && typeof DOMMatrix !== "undefined") p.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0]));
  return p;
}
const papers = new WeakMap<CanvasRenderingContext2D, CanvasPattern | string>();
function paper(c: CanvasRenderingContext2D) {
  let p = papers.get(c);
  if (!p) {
    const tile = paperTile();
    p = scaled(c.createPattern(tile, "repeat"), TILE / tile.width) ?? PAPER;
    papers.set(c, p);
  }
  return p;
}
/** Paper over what lies behind an object, so its lines and washes don't show through. */
function occlude(c: CanvasRenderingContext2D, pts: readonly P[]) {
  c.fillStyle = paper(c);
  c.beginPath();
  poly(c, pts, true);
  c.fill();
}

/** How far the page's shadow reaches onto the night, and how much lower it falls than the page. */
const REACH = 72;
const DROP = 14;
const CAST: Stops = [
  [0, "rgba(2,3,12,0.5)"],
  [0.3, "rgba(2,3,12,0.22)"],
  [0.65, "rgba(2,3,12,0.06)"],
  [1, "rgba(2,3,12,0)"],
];
/**
 * A soft shadow round the page on the night beyond it, seen only where the canvas runs past the
 * frame. Drawn after the page and only outside it (drawn first, it shifted the paper's pixels).
 */
function pageShadow(c: CanvasRenderingContext2D) {
  const top = DROP;
  const bottom = H + DROP;
  c.fillStyle = hGrad(c, 0, -REACH, CAST);
  c.fillRect(-REACH, top, REACH, bottom - top);
  c.fillStyle = hGrad(c, W, W + REACH, CAST);
  c.fillRect(W, top, REACH, bottom - top);
  c.fillStyle = vGrad(c, top, top - REACH, CAST);
  c.fillRect(0, top - REACH, W, REACH - top);
  c.fillStyle = vGrad(c, bottom, bottom + REACH, CAST);
  c.fillRect(0, bottom, W, REACH);
  // the shadow's own body, where it shows below the page
  c.fillStyle = CAST[0][1];
  c.fillRect(0, H, W, DROP);
  for (const [x, y] of [[0, top], [W, top], [0, bottom], [W, bottom]] as const) {
    const g = c.createRadialGradient(x, y, 0, x, y, REACH);
    for (const [o, col] of CAST) g.addColorStop(o, col);
    c.fillStyle = g;
    c.fillRect(x ? x : x - REACH, y === top ? y - REACH : y, REACH, REACH);
  }
}

// ——— Drawing ———

function pen(c: CanvasRenderingContext2D, o: readonly Line[], ft: number) {
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const l of o) {
    const k = seg(ft, l.a, l.b);
    if (k <= 0) continue;
    c.strokeStyle = l.col;
    c.lineWidth = l.w;
    const head = partial(c, l.pts, E.inOut(k));
    if (head) {
      c.fillStyle = rgba(INK, 0.95);
      c.beginPath();
      c.arc(head[0], head[1], l.w * 0.75 + 1.2, 0, TAU);
      c.fill();
    }
  }
}
/** How far hour i's colour has washed in. */
const wash = (ft: number, i: number) => seg(ft, HOURS[i] + 0.05, HOURS[i] + 0.62);
function marker(c: CanvasRenderingContext2D, strokes: readonly Stroke[], p: number, col: string, alpha: number, width: number, clip?: ReadonlyArray<readonly P[]>, evenOdd = false, cap: CanvasLineCap = "round") {
  if (p <= 0) return;
  c.save();
  if (clip) {
    c.beginPath();
    for (const pts of clip) poly(c, pts, true);
    if (evenOdd) c.clip("evenodd");
    else c.clip();
  }
  c.globalCompositeOperation = "multiply";
  c.strokeStyle = col;
  c.lineWidth = width;
  c.lineCap = cap;
  const n = strokes.length;
  for (let i = 0; i < n; i++) {
    const q = clamp01(p * (n + 4) - i);
    if (q <= 0) break;
    const s = strokes[i];
    const e = E.out(q);
    c.globalAlpha = alpha * s[4];
    c.beginPath();
    c.moveTo(s[0], s[1]);
    c.lineTo(lerp(s[0], s[2], e), lerp(s[1], s[3], e));
    c.stroke();
  }
  c.restore();
}
/** Short lines in one path. */
function hairs(c: CanvasRenderingContext2D, segs: readonly Seg[]) {
  c.beginPath();
  for (const s of segs) {
    c.moveTo(s[0], s[1]);
    c.lineTo(s[2], s[3]);
  }
  c.stroke();
}

/**
 * The spiral binding along the top. On a greeting page its shadows keep to the page, while the
 * wire itself wraps over the page's top edge; coils off the page aren't drawn.
 */
function spiral(c: CanvasRenderingContext2D, pg: Box, framed: boolean) {
  const coils: number[] = [];
  for (let x = 540 - Math.ceil((540 - pg.left) / 44) * 44; x <= pg.right + 44; x += 44) if (!framed || (x >= 0 && x <= W)) coils.push(x);
  c.save();
  if (framed) {
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
  }
  c.fillStyle = vGrad(c, 0, 110, [
    [0, "rgba(84,62,40,0.13)"],
    [1, "rgba(84,62,40,0)"],
  ]);
  c.fillRect(pg.left, 0, pg.right - pg.left, 110);
  c.lineCap = "round";
  for (const x of coils) {
    c.fillStyle = "rgba(70,52,34,0.18)";
    c.beginPath();
    c.ellipse(x + 2, 56, 10.5, 12.5, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#2e2620";
    c.beginPath();
    c.ellipse(x, 53, 8.5, 10.5, 0, 0, TAU);
    c.fill();
    c.strokeStyle = "rgba(70,52,34,0.22)";
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(x + 6, 60);
    c.quadraticCurveTo(x + 3, 24, x - 3, -12);
    c.stroke();
  }
  c.restore();
  c.save();
  c.lineCap = "round";
  for (const x of coils) {
    c.strokeStyle = "#55585c";
    c.lineWidth = 6.5;
    c.beginPath();
    c.moveTo(x + 1, 57);
    c.quadraticCurveTo(x - 2, 22, x - 9, -14);
    c.stroke();
    c.strokeStyle = "rgba(238,240,242,0.85)";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x - 1, 50);
    c.quadraticCurveTo(x - 4, 22, x - 10.5, -12);
    c.stroke();
  }
  c.restore();
}

const UNDERLINE = handLine(88, 254, 992, 252, 7, 1.2, 6);
function header(c: CanvasRenderingContext2D, ft: number) {
  const k = E.inOut(seg(ft, 0.3, 1.15));
  if (k <= 0) return;
  c.save();
  c.beginPath();
  c.rect(80, 190, 930 * k + 10, 60);
  c.clip();
  c.font = `400 31px ${FONT_HAND}`;
  c.letterSpacing = "2px";
  c.fillStyle = rgba(INK, 0.8);
  c.textAlign = "left";
  c.fillText("LIVING ROOM — CONCEPT", 92, 238);
  c.textAlign = "right";
  c.fillText("SHEET 03", 988, 238);
  c.letterSpacing = "0px";
  c.restore();
  c.lineCap = "round";
  c.strokeStyle = rgba(INK, 0.7);
  c.lineWidth = 1.8;
  partial(c, UNDERLINE, E.inOut(seg(ft, 0.6, 1.3)));
}

const NOTES = [
  { text: "boucle chair", x: 80, y: 786, lead: [[206, 780], [230, 790], [246, 818]] as P[], a: 2.7 },
  { text: "brass arc lamp", x: 146, y: 524, lead: [[326, 516], [400, 510], [468, 532]] as P[], a: 2.8 },
  { text: "linen sheer", x: 744, y: 548, lead: [[740, 556], [722, 574], [706, 606]] as P[], a: 2.9 },
  { text: "oak floor", x: 88, y: 1018, lead: [[186, 1010], [206, 998], [224, 984]] as P[], a: 3.0 },
].map((n, i) => ({ ...n, pts: over(wob(cr(n.lead, 6), 500 + i, 0.6), 2), end: n.lead[n.lead.length - 1] }));
function notes(c: CanvasRenderingContext2D, ft: number) {
  for (const n of NOTES) {
    const k = E.inOut(seg(ft, n.a, n.a + 0.45));
    if (k <= 0) continue;
    c.save();
    c.font = `400 28px ${FONT_HAND}`;
    const w = c.measureText(n.text).width;
    c.beginPath();
    c.rect(n.x - 4, n.y - 32, (w + 8) * k, 46);
    c.clip();
    c.fillStyle = rgba(INK, 0.82);
    c.textAlign = "left";
    c.fillText(n.text, n.x, n.y);
    c.restore();
    const lk = seg(ft, n.a + 0.25, n.a + 0.55);
    if (lk > 0) {
      c.strokeStyle = rgba(INK, 0.7);
      c.lineWidth = 1.4;
      c.lineCap = "round";
      partial(c, n.pts, E.inOut(lk));
      if (lk >= 1) {
        c.fillStyle = rgba(INK, 0.8);
        c.beginPath();
        c.arc(n.end[0], n.end[1], 3.4, 0, TAU);
        c.fill();
      }
    }
  }
}

// The test strip: twelve slots under the drawing and their codes beneath. The codes' ink ends at
// y 1100, so even scaled by the greeting page's settling camera as they fade in, nothing of the
// film reaches the words' part of the frame below y 1110.
const SLOT_X = Array.from({ length: 12 }, (_, i) => 90 + i * 76.4);
const SLOT_BOX = SLOT_X.map((x, i) => over(wob([[x, 1046], [x + 60, 1045], [x + 61, 1074], [x, 1075], [x, 1046]], 600 + i, 0.5), 3));
const CODE_Y = 1099;
const DABS = SLOT_X.map((x, i) => {
  const r = mulberry32(700 + i);
  return [0, 1, 2].map((j): Seg => {
    const y = 1052 + j * 8 + r() * 2;
    return [x + 6 + r() * 4, y + 1, x + 54 - r() * 4, y - 2 - r() * 2];
  });
});
function strip(c: CanvasRenderingContext2D, ft: number) {
  const sa = appear(ft, 2.9, 3.5);
  if (sa <= 0) return;
  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  SLOT_BOX.forEach((b, i) => {
    c.strokeStyle = rgba("#8a8074", 0.55 * sa);
    c.lineWidth = 1.3;
    partial(c, b, E.inOut(clamp01(sa * 1.4 - i * 0.03)));
  });
  c.font = `400 21px ${FONT_HAND}`;
  c.textAlign = "center";
  SLOT_X.forEach((x, i) => {
    const on = hour(ft, i, 0.25);
    c.fillStyle = rgba(on > 0 ? INK : "#6a5f52", (0.55 + 0.35 * on) * sa);
    c.fillText(MARKERS[i][0], x + 30, CODE_Y);
  });
  // the dabs, laid one an hour
  c.globalCompositeOperation = "multiply";
  DABS.forEach((d, i) => {
    const k = seg(ft, HOURS[i] - 0.06, HOURS[i] + 0.22);
    if (k <= 0) return;
    c.strokeStyle = MARKERS[i][1];
    c.lineWidth = 15;
    d.forEach((s, j) => {
      const q = clamp01(k * 3 - j);
      if (q <= 0) return;
      c.globalAlpha = 0.72;
      c.beginPath();
      c.moveTo(s[0], s[1]);
      c.lineTo(lerp(s[0], s[2], E.out(q)), lerp(s[1], s[3], E.out(q)));
      c.stroke();
    });
  });
  c.restore();
}

// ——— The year, and the designer's revision at midnight ———

const YEAR_BASE = 452;
let hatchTile: HTMLCanvasElement | null = null;
const hatches = new WeakMap<CanvasRenderingContext2D, CanvasPattern | string>();
/** Diagonal grey-marker hatching, for the inside of the lettered year. */
function hatchPattern(c: CanvasRenderingContext2D) {
  let p = hatches.get(c);
  if (!p) {
    if (!hatchTile) {
      const S = 64;
      hatchTile = document.createElement("canvas");
      hatchTile.width = S;
      hatchTile.height = S;
      const h = hatchTile.getContext("2d");
      if (h) {
        h.strokeStyle = "rgba(96,82,66,0.42)";
        h.lineWidth = 9;
        h.lineCap = "square";
        for (const [x0, y0, x1, y1] of [[0, S, S, 0], [-S / 2, S / 2, S / 2, -S / 2], [S / 2, S * 1.5, S * 1.5, S / 2]]) {
          h.beginPath();
          h.moveTo(x0, y0);
          h.lineTo(x1, y1);
          h.stroke();
        }
      }
    }
    p = scaled(c.createPattern(hatchTile, "repeat"), 0.5) ?? "rgba(96,82,66,0.2)";
    hatches.set(c, p);
  }
  return p;
}

/** A revision cloud: scallops bulging out round an ellipse, drawn by a slightly unsteady hand. */
function cloudPts(cx: number, cy: number, rx: number, ry: number): P[] {
  const N = 12;
  const pts: P[] = [];
  const r = mulberry32(808);
  const at = (i: number): P => {
    const a = -Math.PI * 0.55 + (i / N) * TAU;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  };
  for (let i = 0; i < N + 1; i++) {
    const p = at(i);
    const q = at(i + 1);
    const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const dx = m[0] - cx;
    const dy = m[1] - cy;
    const dl = Math.hypot(dx, dy) || 1;
    const ch = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const h = ch * (0.34 + 0.1 * r());
    const ctl = [m[0] + (dx / dl) * h * 2, m[1] + (dy / dl) * h * 2];
    for (let j = 0; j < 7; j++) {
      const t = j / 7;
      const u = 1 - t;
      pts.push([u * u * p[0] + 2 * u * t * ctl[0] + t * t * q[0], u * u * p[1] + 2 * u * t * ctl[1] + t * t * q[1]]);
    }
  }
  return wob(pts, 809, 0.8);
}

/** The revision's strokes, laid out once for the lettering's measure. */
interface Revision {
  key: string;
  strike: [P[], P[]];
  bar: P[];
  leg: P[];
  bar2: P[];
  leg2: P[];
  cloud: P[];
  tri: P[];
  tag: P;
}
let revision: Revision | null = null;
function revise(x6: number, dw: number): Revision {
  const key = `${x6},${dw}`;
  if (revision?.key === key) return revision;
  const B = YEAR_BASE;
  const x7 = x6 + dw + 36;
  const bar = wob([[x7, B - 110], [x7 + 30, B - 112], [x7 + 62, B - 115], [x7 + 92, B - 118]], 903, 1.2);
  const leg = wob(cr([[x7 + 92, B - 118], [x7 + 70, B - 70], [x7 + 50, B - 28], [x7 + 38, B + 4]], 6), 904, 1.4);
  const tx = x7 + 136;
  const ty = B - 152;
  revision = {
    key,
    strike: [handLine(x6 - 10, B - 30, x6 + dw + 8, B - 98, 901, 1.2, 4), handLine(x6 - 6, B - 52, x6 + dw + 12, B - 120, 902, 1.2, 4)],
    bar,
    leg,
    bar2: bar.map((p): P => [p[0] + 2, p[1] + 5]),
    leg2: leg.map((p): P => [p[0] - 5, p[1]]),
    cloud: cloudPts(x7 + 48, B - 56, 84, 100),
    tri: over(wob([[tx, ty - 28], [tx + 27, ty + 19], [tx - 27, ty + 19], [tx, ty - 28]], 905, 0.4), 3),
    tag: [tx, ty + 15],
  };
  return revision;
}

function year(c: CanvasRenderingContext2D, env: RoomEnv) {
  const ft = env.ft;
  const k = seg(ft, 2.4, 3.3);
  const ya = yearLeft(env);
  if (k <= 0 || ya <= 0) return;
  c.save();
  c.globalAlpha = ya;
  c.font = `700 164px ${FONT_DISPLAY}`;
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  const hw = c.measureText("202").width;
  const dw = c.measureText("6").width;
  const x0 = 480 - (hw + dw) / 2;
  const B = YEAR_BASE;
  // lettered as designers letter a title: an inked outline, hatched inside with a grey marker
  c.save();
  c.beginPath();
  c.rect(x0 - 20, B - 170, (hw + dw + 40) * E.inOut(k), 210);
  c.clip();
  c.fillStyle = rgba(INK, 0.1);
  c.fillText("2026", x0, B);
  c.fillStyle = hatchPattern(c);
  c.fillText("2026", x0, B);
  c.strokeStyle = rgba(INK, 0.94);
  c.lineWidth = 3;
  c.lineJoin = "round";
  c.strokeText("2026", x0, B);
  c.restore();

  if (ft > MIDNIGHT) {
    const rv = revise(x0 + hw, dw);
    c.lineCap = "round";
    c.lineJoin = "round";
    // two quick strokes through the 6
    c.strokeStyle = rgba(SIENNA, 0.95);
    c.lineWidth = 7;
    partial(c, rv.strike[0], E.out(seg(ft, 5.6, 5.7)));
    partial(c, rv.strike[1], E.out(seg(ft, 5.68, 5.78)));
    // the 7, in ochre marker
    c.save();
    c.globalCompositeOperation = "multiply";
    c.strokeStyle = OCHRE;
    c.lineWidth = 24;
    c.globalAlpha = 0.9;
    partial(c, rv.bar, E.out(seg(ft, 5.78, 5.9)));
    partial(c, rv.leg, E.out(seg(ft, 5.88, 6.04)));
    c.lineWidth = 12;
    c.globalAlpha = 0.45;
    partial(c, rv.bar2, E.out(seg(ft, 5.98, 6.08)));
    partial(c, rv.leg2, E.out(seg(ft, 6.02, 6.14)));
    c.restore();
    // a revision cloud round it, and its tag
    c.strokeStyle = rgba(SIENNA, 0.92);
    c.lineWidth = 3;
    partial(c, rv.cloud, E.inOut(seg(ft, 6.05, 6.5)));
    const tk = seg(ft, 6.45, 6.62);
    if (tk > 0) {
      c.lineWidth = 2.8;
      partial(c, rv.tri, E.inOut(tk));
      c.globalAlpha = ya * appear(ft, 6.55, 6.7);
      c.fillStyle = rgba(SIENNA, 0.95);
      c.font = `400 28px ${FONT_HAND}`;
      c.textAlign = "center";
      c.fillText("1", rv.tag[0], rv.tag[1]);
    }
  }
  c.restore();
}

// the gel pen's highlights, in the order they're dabbed on
const GEL: ReadonlyArray<{ pts: P[]; w: number } | { dot: P; r: number }> = [
  { pts: cr([[363, 602], [368, 586], [381, 573]], 5), w: 4 },
  { dot: [410, 624], r: 4.2 },
  { pts: [[681, 868], [683, 848]], w: 3.4 },
  { pts: [[740, 648], [762, 618]], w: 3.6 },
  { pts: [[748, 664], [772, 632]], w: 3 },
  { pts: [[828, 660], [846, 636]], w: 3.4 },
  { pts: cr([[300, 815], [338, 806], [380, 805]], 5), w: 3.6 },
  { pts: [[243, 866], [246, 838]], w: 3.4 },
  { pts: cr([[640, 885], [654, 888], [668, 889]], 4), w: 3.2 },
  { pts: cr([[430, 993], [446, 990], [460, 989]], 4), w: 3.2 },
  { pts: [[950, 640], [953, 658]], w: 2.6 },
  { pts: [[912, 696], [903, 684]], w: 2.6 },
  { dot: [508, 1012], r: 2.6 },
];
const SPARK = [[476, 588, 9], [346, 640, 7], [500, 640, 5]] as const;
// the lamp's glow: yellow marker strokes radiating from the shade, ragged at their ends
const HALO: Stroke[] = [];
{
  const r = mulberry32(950);
  for (let i = 0; i < 44; i++) {
    const a = Math.PI / 2 + (i / 44) * TAU + (r() - 0.5) * 0.1;
    const r1 = 58 + 8 * r();
    const r2 = 96 + 46 * r();
    HALO.push([410 + Math.cos(a) * r1, 606 + Math.sin(a) * r1 * 0.9, 410 + Math.cos(a) * r2, 606 + Math.sin(a) * r2 * 0.9, 0.75 + 0.25 * r()]);
  }
}
const CONE: P[] = [[358, 614], [462, 614], [528, 790], [236, 790]];
const H_CONE = hatch(CONE, -Math.PI / 2.2, 16, 960);

function midnight(c: CanvasRenderingContext2D, ft: number) {
  if (ft <= MIDNIGHT) return;
  // the lamp's glow: yellow marker round the shade, a cone of light down onto the chair
  marker(c, HALO, seg(ft, 5.62, 6.15), "#f6d256", 0.26, 15);
  marker(c, H_CONE, seg(ft, 5.75, 6.3), "#f7da6a", 0.3, 22, [CONE]);
  // white gel pen
  c.save();
  c.lineCap = "round";
  c.strokeStyle = "rgba(255,255,255,0.96)";
  c.fillStyle = "rgba(255,255,255,0.96)";
  GEL.forEach((g, i) => {
    const k = seg(ft, 5.95 + i * 0.045, 6.12 + i * 0.045);
    if (k <= 0) return;
    if ("dot" in g) {
      c.beginPath();
      c.arc(g.dot[0], g.dot[1], g.r * E.back(k), 0, TAU);
      c.fill();
      return;
    }
    c.lineWidth = g.w;
    partial(c, g.pts, E.out(k));
  });
  c.restore();
}
/** The gel pen's sparkles keep twinkling on the held last frame, so they are drawn over the settled page. */
function sparks(c: CanvasRenderingContext2D, ft: number, t: number) {
  if (ft < 6.3) return;
  c.save();
  c.lineCap = "round";
  c.strokeStyle = "rgba(255,255,255,0.96)";
  c.lineWidth = 2.2;
  SPARK.forEach(([x, y, size], i) => {
    const k = seg(ft, 6.3 + i * 0.08, 6.5 + i * 0.08);
    if (k <= 0) return;
    const r = size * E.back(k) * (0.82 + 0.18 * Math.sin(t * 2.2 + i * 1.7));
    c.beginPath();
    c.moveTo(x - r, y);
    c.lineTo(x + r, y);
    c.moveTo(x, y - r);
    c.lineTo(x, y + r);
    c.stroke();
  });
  c.restore();
}

// ——— A studio's logo: a printed card, taped onto the page ———

function tape(c: CanvasRenderingContext2D, cx: number, cy: number, ang: number, len: number, w: number, k: number, sd: number) {
  if (k <= 0) return;
  const r = mulberry32(sd);
  c.save();
  c.translate(cx, cy);
  c.rotate(ang);
  const L = len * E.out(k);
  const x0 = -len / 2;
  // torn ends
  const edge = (x: number, dir: number) => Array.from({ length: 7 }, (_, i): P => [x + (i % 2 ? 4 : -2) * dir + (r() - 0.5) * 3, -w / 2 + (i / 6) * w]);
  const left = edge(x0, -1);
  const right = edge(x0 + L, 1);
  c.beginPath();
  c.moveTo(left[0][0], left[0][1]);
  c.lineTo(right[0][0], right[0][1]);
  for (const p of right) c.lineTo(p[0], p[1]);
  for (let i = 6; i >= 0; i--) c.lineTo(left[i][0], left[i][1]);
  c.closePath();
  c.fillStyle = "rgba(236,222,186,0.72)";
  c.fill();
  c.strokeStyle = "rgba(160,138,96,0.32)";
  c.lineWidth = 1;
  c.stroke();
  c.globalAlpha = 0.18;
  c.strokeStyle = "#fff";
  for (let j = 1; j < 5; j++) {
    c.beginPath();
    c.moveTo(x0 + 4, -w / 2 + (j * w) / 5);
    c.lineTo(x0 + L - 4, -w / 2 + (j * w) / 5);
    c.stroke();
  }
  c.restore();
}
/** Whether a colour ("#rrggbb" or "rgb(…)") is dark. */
function dark(col: string) {
  const [r, g, b] = col.startsWith("#") ? rgb(col) : (col.match(/[\d.]+/g) ?? []).map(Number);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 110;
}
/**
 * The card drops onto the page where the year was and is taped down. A logo on a background of
 * its own makes the card that background, and a light one on clear pixels gets a night card.
 */
function logoCard(c: CanvasRenderingContext2D, env: RoomEnv) {
  const { ft, art } = env;
  const k = seg(ft, INTRO, 7.05);
  if (!art || k <= 0) return;
  const box = logoBox(art, 300, 120);
  const bw = box.w + 84;
  const bh = box.h + 66;
  const drop = E.out(k);
  const sc = lerp(1.1, 1, drop);
  const night = dark(art.disc);
  c.save();
  c.globalAlpha = clamp01(k * 2.2);
  c.translate(540, 474);
  c.rotate(lerp(-0.11, -0.038, drop));
  c.scale(sc, sc);
  shadow(c, rgba([70, 48, 26], 0.18 + 0.1 * drop), lerp(46, 16, drop), 0, lerp(30, 7, drop), env.s);
  c.fillStyle = art.solid || night ? ground(c, art, 0, box.h) : CARD;
  c.fillRect(-bw / 2, -bh / 2, bw, bh);
  noShadow(c);
  c.strokeStyle = night ? "rgba(255,255,255,0.16)" : "rgba(90,70,50,0.18)";
  c.lineWidth = 1.2;
  c.strokeRect(-bw / 2 + 12, -bh / 2 + 12, bw - 24, bh - 24);
  drawArt(c, art, 0, 0, box.w, box.h);
  // two strips of masking tape over its corners
  tape(c, -bw / 2 + 8, -bh / 2 + 6, -0.5, 104, 34, seg(ft, 7.05, 7.4), 990);
  tape(c, bw / 2 - 8, bh / 2 - 6, -0.5, 104, 34, seg(ft, 7.3, 7.65), 991);
  c.restore();
}

// ——— The page ———

function scene(c: CanvasRenderingContext2D, env: RoomEnv) {
  const { ft } = env;
  const framed = !env.windowed;
  const pg = framed ? FRAME : edges(env);
  // the canvas's defaults, which the drawing was made with
  c.lineCap = "butt";
  c.lineJoin = "miter";
  c.textBaseline = "alphabetic";
  // the paper: the frame, lying on the night; or the maker's whole window
  c.fillStyle = paper(c);
  c.fillRect(pg.left, pg.top, pg.right - pg.left, pg.bottom - pg.top);
  c.save();
  c.globalCompositeOperation = "multiply";
  const vg = c.createRadialGradient(540, 860, 520, 540, 900, 1300);
  vg.addColorStop(0, "rgba(255,255,255,0)");
  vg.addColorStop(1, "rgba(214,196,164,0.42)");
  c.fillStyle = vg;
  c.fillRect(pg.left, pg.top, pg.right - pg.left, pg.bottom - pg.top);
  c.restore();
  if (framed) pageShadow(c);
  spiral(c, pg, framed);
  header(c, ft);

  // walls, floor and rug: their washes, then their lines
  marker(c, W_LEFT, wash(ft, 0), MARKERS[0][1], 0.6, 20, LW, true, "butt");
  marker(c, W_LEFT2, seg(ft, HOURS[0] + 0.3, HOURS[0] + 0.8), MARKERS[0][1], 0.24, 20, LW, true, "butt");
  marker(c, W_RIGHT, wash(ft, 1), MARKERS[1][1], 0.58, 20, RW, true, "butt");
  marker(c, W_RIGHT2, seg(ft, HOURS[1] + 0.3, HOURS[1] + 0.8), MARKERS[1][1], 0.22, 20, RW, true, "butt");
  marker(c, H_FLOOR, wash(ft, 2), MARKERS[2][1], 0.6, 22, [FLOOR, RUG], true);
  marker(c, H_RUG, wash(ft, 3), MARKERS[3][1], 0.7, 22, [RUG]);
  pen(c, WALL, ft);
  pen(c, RUGO, ft);
  const fr = appear(ft, 2.7, 3.1);
  if (fr > 0) {
    c.strokeStyle = rgba(INK, 0.45 * fr);
    c.lineWidth = 1.1;
    hairs(c, FRINGE);
  }

  // the window and its sheer
  marker(c, H_GLASS, wash(ft, 4), MARKERS[4][1], 0.62, 22, [WIN]);
  pen(c, WINO, ft);
  marker(c, H_CURTAIN, wash(ft, 5), MARKERS[5][1], 0.75, 16, [CURTAIN_SIL]);
  pen(c, CUR, ft);
  // the print
  marker(c, H_ARCH, wash(ft, 10), MARKERS[10][1], 0.7, 14, [ARCH_PTS]);
  pen(c, PRI, ft);

  // the plant: basket, then each leaf over the last
  occlude(c, BASKET_SIL);
  marker(c, H_BASKET, wash(ft, 9), MARKERS[9][1], 0.62, 18, [BASKET_SIL]);
  pen(c, PLANT, ft);
  const wa = appear(ft, 2.3, 2.8);
  if (wa > 0) {
    c.save();
    c.beginPath();
    poly(c, BASKET_SIL, true);
    c.clip();
    c.strokeStyle = rgba(INK, 0.35 * wa);
    c.lineWidth = 1.1;
    for (const w of WEAVE) {
      c.beginPath();
      poly(c, w, false);
      c.stroke();
    }
    c.restore();
  }
  LEAF_LINES.forEach((l, i) => {
    occlude(c, LEAVES[i]);
    marker(c, H_LEAVES[i], seg(ft, HOURS[8] + 0.03 * i, HOURS[8] + 0.35 + 0.03 * i), MARKERS[8][1], 0.78, 16, [LEAVES[i]]);
    const k = seg(ft, l.a, l.a + 0.3);
    if (k <= 0) return;
    c.strokeStyle = rgba(INK, 0.88);
    c.lineWidth = 1.8;
    c.lineCap = "round";
    c.lineJoin = "round";
    partial(c, l.outline, E.inOut(k));
    c.lineWidth = 1.1;
    c.strokeStyle = rgba(INK, 0.55);
    partial(c, l.vein, E.inOut(seg(ft, l.a + 0.15, l.a + 0.35)));
  });

  // the side table and vase
  occlude(c, TABLE_SIL);
  occlude(c, VASE_SIL);
  marker(c, H_TABLE, seg(ft, HOURS[9] + 0.15, HOURS[9] + 0.6), MARKERS[9][1], 0.55, 14, [TABLE_SIL]);
  pen(c, TABLE, ft);
  const tw = appear(ft, 2.5, 2.8);
  if (tw > 0) {
    for (const [x, y, a] of TWIGS) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.strokeStyle = rgba(INK, 0.75 * tw);
      c.lineWidth = 1.2;
      c.beginPath();
      c.ellipse(5, 0, 7 * tw, 3.2 * tw, 0, 0, TAU);
      c.stroke();
      c.restore();
    }
  }

  // the lamp
  occlude(c, SHADE_SIL);
  marker(c, H_SHADE, wash(ft, 11), MARKERS[11][1], 0.85, 16, [SHADE_SIL]);
  pen(c, LAMP, ft);

  // the chair, and its shadow side
  occlude(c, CHAIR_SIL);
  marker(c, H_CHAIR, wash(ft, 6), MARKERS[6][1], 0.66, 20, [CHAIR_SIL]);
  marker(c, H_CHAIR2, seg(ft, HOURS[6] + 0.3, HOURS[6] + 0.8), MARKERS[6][1], 0.5, 18, [SEAT_IN]);
  marker(c, H_SEAT, seg(ft, HOURS[6] + 0.4, HOURS[6] + 0.85), MARKERS[6][1], 0.45, 16, [SEAT_FRONT]);
  pen(c, CHAIR, ft);

  // the ottoman
  occlude(c, OTTO_SIL);
  marker(c, H_OTTO, wash(ft, 7), MARKERS[7][1], 0.62, 18, [OTTO_SIL]);
  marker(c, H_OTTO2, seg(ft, HOURS[7] + 0.3, HOURS[7] + 0.75), MARKERS[7][1], 0.42, 16, [OTTO_SIDE]);
  pen(c, OTTO, ft);
  const ok = appear(ft, 2.45, 2.7);
  if (ok > 0) {
    c.strokeStyle = rgba(INK, 0.6 * ok);
    c.lineWidth = 1.2;
    hairs(c, CREASE);
    c.fillStyle = rgba(INK, 0.8 * ok);
    c.beginPath();
    c.arc(470, 1000, 3, 0, TAU);
    c.fill();
  }

  notes(c, ft);
  strip(c, ft);
  year(c, env);
  midnight(c, ft);
}

// From 6.9 s nothing on the page moves but the gel pen's sparkles (the washes, the revision and
// the year's fade are done), so the settled page is painted once per canvas, on the canvas's own
// pixel grid, and copied 1:1 on every later frame: the name, wish and closing then play over one
// bitmap instead of some 500 marker strokes. Only the page's box is kept: on a greeting page the
// frame and its shadow; in the maker's window the canvas's width, from just above the spiral's
// coils to just below the frame.
const SETTLE = 6.9;
interface Held {
  key: string;
  cv: HTMLCanvasElement | OffscreenCanvas;
  c: CanvasRenderingContext2D;
  x: number;
  y: number;
}
const held = new WeakMap<object, Held>();
/** A canvas of its own for the settled page (an OffscreenCanvas where there is no document). */
function surface(w: number, h: number): Pick<Held, "cv" | "c"> | null {
  if (typeof document !== "undefined") {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const c = cv.getContext("2d");
    return c ? { cv, c } : null;
  }
  if (typeof OffscreenCanvas === "undefined") return null;
  const cv = new OffscreenCanvas(w, h);
  const c = cv.getContext("2d") as unknown as CanvasRenderingContext2D | null;
  return c ? { cv, c } : null;
}
function settled(c: CanvasRenderingContext2D, env: RoomEnv) {
  const m = typeof c.getTransform === "function" ? (c.getTransform() as DOMMatrix | undefined) : undefined;
  const plain = m && [m.a, m.b, m.c, m.d, m.e, m.f].every((v) => typeof v === "number" && Number.isFinite(v));
  // a recording canvas, or a turned one, just draws the page
  if (!m || !plain || m.b || m.c || m.a <= 0 || m.d <= 0) return scene(c, env);
  const box: Box = env.windowed ? { left: env.left, right: env.right, top: -24, bottom: H + 24 } : { left: -REACH, right: W + REACH, top: -REACH, bottom: H + DROP + REACH };
  const cv = c.canvas;
  const x0 = Math.max(0, Math.floor(m.a * box.left + m.e));
  const x1 = Math.min(cv.width, Math.ceil(m.a * box.right + m.e));
  const y0 = Math.max(0, Math.floor(m.d * box.top + m.f));
  const y1 = Math.min(cv.height, Math.ceil(m.d * box.bottom + m.f));
  if (x1 <= x0 || y1 <= y0) return;
  const key = [x0, y0, x1, y1, m.a, m.d, m.e, m.f, env.art ? 1 : 0, env.windowed ? 1 : 0, env.top, env.bottom].join();
  let h = held.get(cv);
  if (!h || h.key !== key) {
    const w = x1 - x0;
    const hh = y1 - y0;
    // the last one's canvas, when it is the right size
    const own = h && h.cv.width === w && h.cv.height === hh ? h : surface(w, hh);
    if (!own) return scene(c, env);
    const oc = own.c;
    oc.save();
    oc.setTransform(1, 0, 0, 1, 0, 0);
    oc.clearRect(0, 0, w, hh);
    oc.setTransform(m.a, 0, 0, m.d, m.e - x0, m.f - y0);
    scene(oc, { ...env, c: oc, t: SETTLE, ft: SETTLE });
    oc.restore();
    h = { key, cv: own.cv, c: oc, x: x0, y: y0 };
    held.set(cv, h);
  }
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(h.cv, h.x, h.y);
  c.restore();
}

export const sketch: Room = {
  stars: { share: 0, to: 0 },
  draw(env) {
    const { c } = env;
    if (env.ft >= SETTLE) settled(c, env);
    else scene(c, env);
    sparks(c, env.ft, env.t);
    logoCard(c, env);
  },
};
