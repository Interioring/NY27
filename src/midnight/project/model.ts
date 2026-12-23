/**
 * The Model: an isometric cutaway of a living room, the 3D view a designer shows a client,
 * floating on a dusk ground. The oak floor draws, the plaster walls rise, a window opens on
 * the evening and the plan's dashed footprints wait on the floor. Twelve pieces drop into
 * their places, one an hour, as dusk turns to night in the window. At midnight the pendant
 * drops and lights, then the floor lamp, then the picture light over the year's print on the
 * wall. A studio's logo becomes the print in the frame.
 */
import {
  E,
  FONT_DISPLAY,
  FONT_UI,
  HOURS,
  INTRO,
  TAU,
  additive,
  appear,
  arcPts,
  css,
  drawArt,
  drawYear,
  glow,
  grain,
  ground,
  hGrad,
  layer,
  lit,
  logoBox,
  mix,
  motes,
  mulberry32,
  night,
  partial,
  poly,
  pool,
  rgba,
  rr,
  seg,
  vGrad,
  yearLeft,
  type Rgb,
  type Room,
  type RoomEnv,
} from "./kit.ts";

type Ctx = CanvasRenderingContext2D;
type P2 = [number, number];

/** The film's own colours: its night, the lamps' light, the plan's line and midnight's warm wash. */
const PAL = { top: "#12142a", bottom: "#241f3a", lit: "#ffc477", line: "#f4eadb", glow: "#ffb24a" };

// the model: the floor's back corner at (OX, OY); an R × R floor, walls HW tall and T thick, a slab D deep
const OX = 540;
const OY = 588;
const R = 480;
const HW = 340;
const T = 16;
const D = 26;
const C = 0.8660254;
/** How high a piece starts its drop. */
const LIFT = 240;

/** A point of the model on the frame: x runs along the right wall, y along the left, z up. */
const P = (x: number, y: number, z: number): P2 => [OX + (x - y) * C, OY + (x + y) * 0.5 - z];
/** Local axes on the floor: (x, y) as in the model. */
const floorT = (c: Ctx) => c.transform(C, 0.5, -C, 0.5, OX, OY);
/** Local axes on the left wall (x = d): origin at (u, v), x running towards the back corner, y down. */
const leftWall = (c: Ctx, u: number, v: number, d = 0) => c.transform(C, -0.5, 0, 1, OX + C * (d - u), OY + 0.5 * (d + u) - v);
/** Local axes on the right wall (y = d): origin at (w, v), x running towards the right corner, y down. */
const rightWall = (c: Ctx, w: number, v: number, d = 0) => c.transform(C, 0.5, 0, 1, OX + C * (w - d), OY + 0.5 * (w + d) - v);

function path(c: Ctx, pts: ReadonlyArray<P2>) {
  c.beginPath();
  poly(c, pts, true);
}
function fill(c: Ctx, pts: ReadonlyArray<P2>, f: string) {
  path(c, pts);
  c.fillStyle = f;
  c.fill();
}
function line(c: Ctx, a: P2, b: P2) {
  c.beginPath();
  c.moveTo(a[0], a[1]);
  c.lineTo(b[0], b[1]);
  c.stroke();
}
function roundPath(c: Ctx, pts: ReadonlyArray<P2>, r: number) {
  const n = pts.length;
  c.beginPath();
  c.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    c.arcTo(p[0], p[1], q[0], q[1], r);
  }
  c.closePath();
}

// ——— materials: one light from the upper right, so tops are lightest, faces turned right
//     (+x) carry the base colour and faces turned left (+y) are darker ———
const LIGHT: Rgb = [255, 246, 232];
const DARK: Rgb = [22, 14, 30];
interface Tone {
  top: string;
  x: string;
  y: string;
  hi: string;
}
function tone(base: Rgb, top = 0.16, side = 0.3): Tone {
  return { top: css(mix(base, LIGHT, top)), x: css(base), y: css(mix(base, DARK, side)), hi: css(mix(base, LIGHT, 0.3)) };
}
const TN = {
  sofa: tone([108, 124, 96]),
  cushion: tone([122, 138, 106], 0.2, 0.26),
  plinth: tone([46, 36, 32]),
  pillowA: tone([196, 102, 62]),
  pillowB: tone([218, 168, 82]),
  trav: tone([216, 201, 174], 0.12, 0.24),
  leather: tone([152, 86, 48]),
  leatherC: tone([166, 98, 56], 0.2, 0.28),
  walnut: tone([108, 74, 50]),
  walnutDark: tone([66, 45, 32], 0.1, 0.2),
  black: tone([46, 41, 40], 0.2, 0.3),
  linen: tone([236, 226, 208], 0.08, 0.2),
  ochre: tone([200, 150, 66]),
  pot: tone([64, 62, 59], 0.22, 0.32),
  ceramic: tone([232, 226, 214], 0.08, 0.24),
};
/** The books' cloths. */
const CLOTHS: Rgb[] = [
  [138, 58, 44],
  [201, 166, 90],
  [63, 90, 82],
  [232, 220, 198],
  [109, 90, 122],
  [168, 104, 60],
  [47, 59, 79],
  [215, 203, 179],
];
const BOOKS = CLOTHS.map((b) => tone(b, 0.14, 0.3));
/** The shell: the slab, the oak's edge, the plaster's light and shade, the cut and the skirting. */
const M = {
  slabX: "#857a71",
  slabY: "#5f564e",
  oakX: "#9a6c43",
  oakY: "#74502e",
  plasterL0: "#ccb597",
  plasterL1: "#ebdac0",
  plasterR0: "#ad9479",
  plasterR1: "#c6ae90",
  endL: "#9d876e",
  endR: "#d3bfa3",
  cut: "#f6eee2",
  skirtL: "#f1e7d7",
  skirtR: "#d6c7b0",
};

// ——— solids ———

/** A box from (x0, y0, z0), dx by dy by dz: its three faces in view, and its near edges caught by the light. */
function box(c: Ctx, x0: number, y0: number, z0: number, dx: number, dy: number, dz: number, tn: Tone, o: { edge?: boolean; edgeA?: number } = {}) {
  const x1 = x0 + dx;
  const y1 = y0 + dy;
  const z1 = z0 + dz;
  fill(c, [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], tn.y);
  fill(c, [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], tn.x);
  fill(c, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], tn.top);
  if (o.edge !== false) {
    const a = P(x0, y1, z1);
    const b = P(x1, y1, z1);
    const d = P(x1, y0, z1);
    const e = P(x1, y1, z0);
    c.strokeStyle = `rgba(255,248,236,${o.edgeA ?? 0.22})`;
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.lineTo(d[0], d[1]);
    c.moveTo(b[0], b[1]);
    c.lineTo(e[0], e[1]);
    c.stroke();
  }
}

/** A soft box: its outline rounded, for cushions. */
function cushion(c: Ctx, x0: number, y0: number, z0: number, dx: number, dy: number, dz: number, tn: Tone, r: number) {
  const x1 = x0 + dx;
  const y1 = y0 + dy;
  const z1 = z0 + dz;
  c.save();
  roundPath(c, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0), P(x0, y1, z1)], r);
  c.fillStyle = tn.y;
  c.fill();
  c.clip();
  fill(c, [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], tn.x);
  roundPath(c, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], r * 0.9);
  const a = P(x0, y0, z1);
  const b = P(x1, y1, z1);
  const g = c.createLinearGradient(a[0], a[1], b[0], b[1]);
  g.addColorStop(0, tn.top);
  g.addColorStop(0.5, tn.hi);
  g.addColorStop(1, tn.top);
  c.fillStyle = g;
  c.fill();
  c.restore();
}

/** A cylinder on the frame: its top's and its foot's centres, and its ellipses' radii. */
interface Cyl {
  t: P2;
  b: P2;
  rx: number;
  ry: number;
}
/** A cylinder's outline, standing on (cx, cy) from z0 to z1, r round. */
function cylPath(c: Ctx, cx: number, cy: number, z0: number, z1: number, r: number): Cyl {
  const t = P(cx, cy, z1);
  const b = P(cx, cy, z0);
  const rx = r * 1.2247;
  const ry = r * 0.7071;
  c.beginPath();
  c.moveTo(t[0] - rx, t[1]);
  c.lineTo(b[0] - rx, b[1]);
  c.ellipse(b[0], b[1], rx, ry, 0, Math.PI, 0, true);
  c.lineTo(t[0] + rx, t[1]);
  c.closePath();
  return { t, b, rx, ry };
}
function cyl(c: Ctx, cx: number, cy: number, z0: number, z1: number, r: number, tn: Tone, topFill?: string): Cyl {
  const s = cylPath(c, cx, cy, z0, z1, r);
  c.fillStyle = hGrad(c, s.b[0] - s.rx, s.b[0] + s.rx, [
    [0, tn.y],
    [0.55, tn.x],
    [0.86, tn.hi],
    [1, tn.x],
  ]);
  c.fill();
  c.beginPath();
  c.ellipse(s.t[0], s.t[1], s.rx, s.ry, 0, 0, TAU);
  c.fillStyle = topFill || tn.top;
  c.fill();
  return s;
}

/** A soft shadow on the floor, centred on (x, y), w by d. */
function floorShadow(c: Ctx, x: number, y: number, w: number, d: number, a: number) {
  if (a <= 0.004) return;
  c.save();
  floorT(c);
  c.translate(x, y);
  c.scale(w / 2, d / 2);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1.3);
  g.addColorStop(0, `rgba(14,8,20,${a})`);
  g.addColorStop(0.62, `rgba(14,8,20,${a * 0.6})`);
  g.addColorStop(1, "rgba(14,8,20,0)");
  c.fillStyle = g;
  c.fillRect(-1.3, -1.3, 2.6, 2.6);
  c.restore();
}

// ——— textures, painted once ———

const floorTex = () =>
  layer(
    "model-oak",
    R,
    R,
    (c, w, h) => {
      const r = mulberry32(77);
      const pw = 20;
      c.fillStyle = "#b4855a";
      c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += pw) {
        let x = -r() * 160;
        while (x < w) {
          const len = 110 + r() * 150;
          c.fillStyle = css(mix("#bb8c5f", r() < 0.5 ? "#a47650" : "#cb9e70", r() * 0.75));
          c.fillRect(x, y, len, pw);
          for (let g = 0; g < 4; g++) {
            const gy = y + 2 + r() * (pw - 4);
            c.strokeStyle = `rgba(86,52,28,${0.07 + r() * 0.09})`;
            c.lineWidth = 0.5 + r() * 0.9;
            c.beginPath();
            c.moveTo(x, gy);
            c.bezierCurveTo(x + len * 0.3, gy + (r() - 0.5) * 3, x + len * 0.7, gy + (r() - 0.5) * 3, x + len, gy + (r() - 0.5) * 2);
            c.stroke();
          }
          c.fillStyle = "rgba(62,36,20,.5)";
          c.fillRect(x + len - 1, y, 1.2, pw);
          x += len;
        }
        c.fillStyle = "rgba(62,36,20,.55)";
        c.fillRect(0, y + pw - 1, w, 1.2);
      }
      grain(c, 14, 78);
    },
    1,
  );

const plasterTex = () =>
  layer(
    "model-plaster",
    520,
    360,
    (c, w, h) => {
      const r = mulberry32(31);
      for (let i = 0; i < 150; i++) {
        const x = r() * w;
        const y = r() * h;
        const rad = 18 + r() * 70;
        const col = r() < 0.5 ? "255,250,240" : "96,72,52";
        const g = c.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, `rgba(${col},${0.04 + r() * 0.05})`);
        g.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = g;
        c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      for (let j = 0; j < 46; j++) {
        const sx = r() * w;
        const sy = r() * h;
        const ln = 30 + r() * 80;
        c.strokeStyle = `rgba(255,250,240,${0.03 + r() * 0.05})`;
        c.lineWidth = 1 + r() * 2;
        c.beginPath();
        c.moveTo(sx, sy);
        c.quadraticCurveTo(sx + ln * 0.5, sy - 8 + r() * 16, sx + ln, sy + (r() - 0.5) * 10);
        c.stroke();
      }
    },
    0.75,
  );

const rugTex = () =>
  layer(
    "model-rug",
    290,
    280,
    (c, w, h) => {
      const r = mulberry32(12);
      c.fillStyle = "#dccfb6";
      c.fillRect(0, 0, w, h);
      for (let y = 1; y < h; y += 3.2) {
        c.fillStyle = `rgba(120,96,70,${0.04 + r() * 0.06})`;
        c.fillRect(0, y, w, 1.2);
      }
      c.strokeStyle = "#a5845f";
      c.lineWidth = 12;
      c.strokeRect(17, 17, w - 34, h - 34);
      c.strokeStyle = "rgba(165,132,95,.75)";
      c.lineWidth = 2;
      c.strokeRect(32, 32, w - 64, h - 64);
      c.strokeRect(8, 8, w - 16, h - 16);
      grain(c, 18, 13);
    },
    1,
  );

const curtainTex = () =>
  layer(
    "model-curtain",
    30,
    318,
    (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, 0);
      const folds = 4;
      for (let i = 0; i <= folds * 2; i++) g.addColorStop(i / (folds * 2), i % 2 ? "#f2eadc" : "#c9bba3");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.fillStyle = vGrad(c, 0, h, [
        [0, "rgba(60,40,30,.18)"],
        [0.12, "rgba(60,40,30,0)"],
        [0.85, "rgba(60,40,30,0)"],
        [1, "rgba(60,40,30,.16)"],
      ]);
      c.fillRect(0, 0, w, h);
      c.fillStyle = "rgba(110,90,70,.35)";
      c.fillRect(0, h - 7, w, 1.4);
      grain(c, 10, 3);
    },
    1,
  );

// ——— the twelve pieces, one an hour ———
// 0 rug, 1 sofa, 2 coffee table, 3 armchair, 4 floor lamp, 5 side table and vase, 6 plant,
// 7 bookshelf, 8 curtains, 9 pouf, 10 books and objects, 11 the pendant (midnight)

/** Piece i's drop into its place, from a quarter second before its hour (it lands on the hour); null until then. */
function drop(ft: number, i: number) {
  const t0 = HOURS[i] - 0.24;
  const f = seg(ft, t0, t0 + 0.5);
  if (f <= 0) return null;
  const e = E.back(f);
  return { f, z: LIFT * Math.max(0, 1 - e), sq: e > 1 ? (e - 1) * 1.5 : 0, a: Math.min(1, f * 3.5), land: t0 + 0.24 };
}
type Drop = ReturnType<typeof drop>;

/** Draws a piece as it drops: fading in, lifted `z` above the floor, squashed on its base as it lands. */
function withDrop(c: Ctx, st: Drop, base: P2, draw: (lift: number) => void) {
  if (!st) return;
  c.save();
  c.globalAlpha = st.a;
  if (st.sq > 0) {
    c.translate(base[0], base[1]);
    c.scale(1 + st.sq * 0.5, 1 - st.sq);
    c.translate(-base[0], -base[1]);
  }
  draw(st.z);
  c.restore();
}

// the layout: the sofa group slides along the left wall by GY; the coffee table (and the pendant over it) at CT; the plant at PL
const GY = 24;
const CT: P2 = [220, 240 + GY];
const PL: P2 = [100, 40];
const SIDE: P2 = [46, 434];
const POUF: P2 = [340, 355 + GY];
/** Where each piece stands on the floor: [hour, x, y, w, d, round]. */
const FOOT: ReadonlyArray<readonly [number, number, number, number, number, boolean]> = [
  [0, 265, 255 + GY, 290, 280, false],
  [1, 53, 238 + GY, 90, 276, false],
  [2, CT[0], CT[1], 108, 108, true],
  [3, 380, 230 + GY, 80, 80, false],
  [4, 300, 40, 34, 34, true],
  [5, SIDE[0], SIDE[1], 48, 48, true],
  [6, PL[0], PL[1], 54, 54, true],
  [7, 392, 17, 132, 34, false],
  [8, 110, 5, 28, 10, false],
  [8, 270, 5, 28, 10, false],
  [9, POUF[0], POUF[1], 58, 58, true],
];

function rug(c: Ctx, L: number) {
  c.save();
  c.translate(0, -L);
  const x0 = 120;
  const x1 = 410;
  const y0 = 115 + GY;
  const y1 = 395 + GY;
  fill(c, [P(x0, y1, -3), P(x1, y1, -3), P(x1, y1, 0), P(x0, y1, 0)], "#8e7a5f");
  fill(c, [P(x1, y0, -3), P(x1, y1, -3), P(x1, y1, 0), P(x1, y0, 0)], "#b3a084");
  c.save();
  floorT(c);
  c.drawImage(rugTex(), x0, y0, 290, 280);
  c.restore();
  c.restore();
}

function sofa(c: Ctx, L: number) {
  const y = GY;
  box(c, 16, 110 + y, L, 76, 256, 9, TN.plinth, { edge: false });
  box(c, 8, 100 + y, L + 8, 20, 276, 62, TN.sofa);
  box(c, 8, 100 + y, L + 8, 90, 20, 44, TN.sofa);
  box(c, 28, 120 + y, L + 8, 70, 236, 24, TN.sofa, { edge: false });
  cushion(c, 28, 123 + y, L + 32, 22, 115, 48, TN.cushion, 9);
  cushion(c, 28, 240 + y, L + 32, 22, 114, 48, TN.cushion, 9);
  cushion(c, 50, 122 + y, L + 32, 48, 116, 13, TN.cushion, 8);
  cushion(c, 50, 239 + y, L + 32, 48, 115, 13, TN.cushion, 8);
  pillow(c, 58, 166 + y, L + 70, TN.pillowA, -0.12);
  pillow(c, 58, 312 + y, L + 70, TN.pillowB, 0.1);
  box(c, 8, 356 + y, L + 8, 90, 20, 44, TN.sofa);
}

/** A cushion propped against the sofa's back, upright and parallel to the left wall. */
function pillow(c: Ctx, x: number, y: number, z: number, tn: Tone, rot: number) {
  c.save();
  leftWall(c, y, z, x);
  c.rotate(rot);
  c.beginPath();
  rr(c, -26, -23, 52, 46, 13);
  const g = c.createRadialGradient(-8, -8, 3, 0, 0, 36);
  g.addColorStop(0, tn.hi);
  g.addColorStop(0.55, tn.x);
  g.addColorStop(1, tn.y);
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = "rgba(255,240,220,.18)";
  c.lineWidth = 1;
  c.stroke();
  c.restore();
}

/** A travertine drum, its strata and a sheen on its top. */
function coffee(c: Ctx, L: number) {
  const s = cyl(c, CT[0], CT[1], L, L + 36, 54, TN.trav);
  c.strokeStyle = "rgba(140,110,80,.2)";
  c.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const q = P(CT[0], CT[1], L + 6 + i * 7.5);
    c.beginPath();
    c.ellipse(q[0], q[1], s.rx, s.ry, 0, 0.2 + i * 0.1, Math.PI - 0.3 + i * 0.05);
    c.stroke();
  }
  c.beginPath();
  c.ellipse(s.t[0] + 6, s.t[1] - 2, s.rx * 0.6, s.ry * 0.45, 0, 0, TAU);
  c.fillStyle = "rgba(255,250,240,.16)";
  c.fill();
}

/** Three books and a little bowl on the coffee table. */
function tableBooks(c: Ctx, L: number) {
  const [x, y] = CT;
  box(c, x - 33, y - 20, L + 36, 48, 34, 5, BOOKS[6]);
  box(c, x - 30, y - 18, L + 41, 43, 30, 5, BOOKS[1]);
  box(c, x - 32, y - 19, L + 46, 46, 32, 4, BOOKS[3]);
  cyl(c, x + 33, y + 22, L + 36, L + 45, 11, TN.ceramic, "#c8bfb0");
}

function armchair(c: Ctx, L: number) {
  c.strokeStyle = "#2a211c";
  c.lineWidth = 3.2;
  const y = GY;
  for (const [px, py] of [
    [346, 196],
    [414, 196],
    [346, 264],
    [414, 264],
  ])
    line(c, P(px, py + y, L), P(px, py + y, L + 13));
  box(c, 340, 190 + y, L + 12, 80, 14, 34, TN.leather);
  box(c, 340, 204 + y, L + 12, 58, 52, 18, TN.leather, { edge: false });
  cushion(c, 342, 206 + y, L + 30, 54, 48, 11, TN.leatherC, 8);
  box(c, 396, 190 + y, L + 12, 24, 80, 60, TN.leather);
  box(c, 340, 256 + y, L + 12, 80, 14, 34, TN.leather);
}

/** The floor lamp; `k`, how lit its linen shade is. */
function lamp(c: Ctx, L: number, k: number) {
  cyl(c, 300, 40, L, L + 4, 17, TN.black);
  c.strokeStyle = "#2f2926";
  c.lineWidth = 4;
  line(c, P(300, 40, L + 4), P(300, 40, L + 142));
  const s = cyl(c, 300, 40, L + 140, L + 184, 27, TN.linen, "#5b4d40");
  c.beginPath();
  c.ellipse(s.t[0], s.t[1], s.rx, s.ry, 0, 0, TAU);
  c.strokeStyle = "rgba(255,248,236,.5)";
  c.lineWidth = 1.4;
  c.stroke();
  if (k > 0) {
    c.save();
    c.globalAlpha *= k;
    cylPath(c, 300, 40, L + 140, L + 184, 27);
    c.fillStyle = hGrad(c, s.b[0] - s.rx, s.b[0] + s.rx, [
      [0, "#f6c878"],
      [0.6, "#ffe7b6"],
      [1, "#ffd690"],
    ]);
    c.fill();
    c.beginPath();
    c.ellipse(s.t[0], s.t[1], s.rx, s.ry, 0, 0, TAU);
    c.fillStyle = "#fff6df";
    c.fill();
    c.restore();
  }
}

/** The vase's stems from its neck: [start x, y, bend x, y, tip x, y]. */
const STEMS = [
  [0, -44, -14, -96, -22, -128],
  [0, -44, 10, -92, 18, -122],
  [0, -44, -2, -100, 4, -140],
] as const;

/** A walnut side table, a ceramic vase on it and three leafy stems. */
function sideTable(c: Ctx, L: number) {
  cyl(c, SIDE[0], SIDE[1], L, L + 50, 24, TN.walnut);
  const q = P(SIDE[0], SIDE[1], L + 50);
  c.save();
  c.translate(q[0], q[1]);
  c.strokeStyle = "#6b5640";
  c.lineWidth = 1.6;
  c.lineCap = "round";
  for (const s of STEMS) {
    c.beginPath();
    c.moveTo(s[0], s[1]);
    c.quadraticCurveTo(s[2], s[3], s[4], s[5]);
    c.stroke();
  }
  const r = mulberry32(9);
  for (const s of STEMS) {
    for (let i = 1; i <= 5; i++) {
      const k = i / 5.4;
      const x = (1 - k) * (1 - k) * s[0] + 2 * (1 - k) * k * s[2] + k * k * s[4];
      const y = (1 - k) * (1 - k) * s[1] + 2 * (1 - k) * k * s[3] + k * k * s[5];
      const side = i % 2 ? 1 : -1;
      c.save();
      c.translate(x, y);
      c.rotate(side * (0.9 + r() * 0.4) - 0.2);
      c.beginPath();
      c.ellipse(0, -7, 3.4, 7.5, 0, 0, TAU);
      c.fillStyle = r() < 0.5 ? "#8f9d6c" : "#6f7f57";
      c.fill();
      c.restore();
    }
  }
  c.beginPath();
  c.moveTo(-9, 0);
  c.bezierCurveTo(-17, -6, -18, -27, -8, -34);
  c.lineTo(-4, -46);
  c.lineTo(4, -46);
  c.lineTo(8, -34);
  c.bezierCurveTo(18, -27, 17, -6, 9, 0);
  c.closePath();
  c.fillStyle = hGrad(c, -17, 17, [
    [0, "#b2a794"],
    [0.6, "#efe8dc"],
    [1, "#d6cdbf"],
  ]);
  c.fill();
  c.restore();
}

/** A fiddle-leaf fig: [x, y, angle, length], from the pot's soil, low leaves first. */
const LEAVES: ReadonlyArray<readonly [number, number, number, number]> = [
  [-4, -40, -2.7, 40],
  [6, -50, -0.45, 42],
  [-6, -72, -2.4, 44],
  [8, -80, -0.7, 46],
  [0, -98, -1.95, 40],
  [-8, -114, -2.85, 42],
  [22, -118, -0.15, 38],
  [28, -132, -0.65, 44],
  [4, -130, -1.25, 40],
  [-6, -152, -2.25, 44],
  [10, -160, -0.85, 42],
  [-15, -170, -2.65, 36],
  [18, -172, -0.4, 36],
  [2, -182, -1.6, 46],
];

function leaf(c: Ctx, x: number, y: number, a: number, len: number, lightC: string, darkC: string) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  const w = len * 0.52;
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.25, -w * 0.5, len * 0.72, -w * 1.05, len, -w * 0.18);
  c.bezierCurveTo(len * 1.03, w * 0.25, len * 0.72, w * 0.92, len * 0.32, w * 0.55);
  c.quadraticCurveTo(len * 0.1, w * 0.22, 0, 0);
  c.fillStyle = vGrad(c, -w, w, [
    [0, lightC],
    [1, darkC],
  ]);
  c.fill();
  c.strokeStyle = "rgba(214,232,182,.35)";
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(2, 0);
  c.quadraticCurveTo(len * 0.5, -w * 0.12, len * 0.92, -w * 0.12);
  c.stroke();
  c.restore();
}

function plant(c: Ctx, L: number) {
  const s = cyl(c, PL[0], PL[1], L, L + 50, 27, TN.pot);
  c.beginPath();
  c.ellipse(s.t[0], s.t[1], s.rx * 0.86, s.ry * 0.86, 0, 0, TAU);
  c.fillStyle = "#2a2019";
  c.fill();
  c.save();
  c.translate(s.t[0], s.t[1]);
  c.strokeStyle = "#5c4834";
  c.lineWidth = 4.5;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(6, -50, -6, -110, 2, -182);
  c.moveTo(2, -92);
  c.quadraticCurveTo(18, -110, 28, -132);
  c.stroke();
  LEAVES.forEach(([x, y, a, len], i) => {
    const back = i % 3 === 0;
    leaf(c, x, y, a, len, back ? "#5d7f48" : "#7ea35f", back ? "#2f4a2a" : "#3f6234");
  });
  c.restore();
}

/**
 * The bookshelf's contents, level by level: [kind, x, width or radius, height, colour]. The
 * kinds: b a book standing, s one lying flat (stacked by its colour's index), v a vase, o a
 * sphere, p a little potted plant.
 */
const SHELF: ReadonlyArray<ReadonlyArray<readonly ["b" | "s" | "v" | "o" | "p", number, number, number, number]>> = [
  [
    ["b", 338, 7, 40, 0],
    ["b", 345, 6, 44, 1],
    ["b", 351, 8, 37, 2],
    ["b", 359, 6, 42, 3],
    ["b", 365, 7, 39, 4],
    ["s", 404, 40, 3, 5],
    ["s", 406, 36, 3, 6],
  ],
  [
    ["v", 362, 11, 32, 0],
    ["b", 400, 6, 40, 6],
    ["b", 406, 8, 44, 7],
    ["b", 414, 6, 38, 1],
    ["b", 420, 7, 42, 2],
    ["b", 427, 6, 40, 0],
  ],
  [
    ["b", 336, 7, 42, 4],
    ["b", 343, 6, 38, 5],
    ["b", 349, 8, 44, 3],
    ["b", 357, 6, 40, 1],
    ["o", 428, 13, 0, 0],
  ],
  [
    ["p", 352, 12, 0, 0],
    ["b", 404, 7, 40, 2],
    ["b", 411, 6, 36, 6],
    ["b", 417, 8, 42, 7],
    ["b", 425, 6, 38, 4],
  ],
];
/** The potted plant's sprig: [angle, length]. */
const SPRIG = [
  [-1.9, 16],
  [-1.2, 18],
  [-0.5, 15],
  [-2.5, 13],
  [-0.9, 12],
] as const;

/** One shelf's things slide in from the front, one after another, at the eleventh hour. */
function shelfObjects(c: Ctx, level: number, z0: number, ft: number) {
  SHELF[level].forEach(([kind, x, wr, h, col], j) => {
    const k = E.out(seg(ft, HOURS[10] - 0.3 + j * 0.03 + level * 0.04, HOURS[10] + 0.05 + j * 0.03 + level * 0.04));
    if (k <= 0) return;
    const dy = (1 - k) * 34;
    c.save();
    c.globalAlpha *= Math.min(1, k * 1.6);
    if (kind === "b") box(c, x, 5 + dy, z0, wr, 24, h, BOOKS[col], { edgeA: 0.14 });
    else if (kind === "s") box(c, x, 6 + dy, z0 + col * 3 - 15, wr, 24, h, BOOKS[col], { edgeA: 0.14 });
    else if (kind === "v") {
      cyl(c, x, 17 + dy, z0, z0 + h, wr, TN.ceramic, "#cfc6b6");
      cyl(c, x, 17 + dy, z0 + h, z0 + h + 6, wr * 0.45, TN.ceramic, "#8e857a");
    } else if (kind === "o") {
      const q = P(x, 17 + dy, z0 + wr);
      const g = c.createRadialGradient(q[0] + 4, q[1] - 5, 1, q[0], q[1], wr);
      g.addColorStop(0, "#e8d2a6");
      g.addColorStop(1, "#8a6a3c");
      c.fillStyle = g;
      c.beginPath();
      c.arc(q[0], q[1], wr, 0, TAU);
      c.fill();
    } else {
      cyl(c, x, 17 + dy, z0, z0 + 16, 11, TN.ochre, "#3a2c20");
      const p = P(x, 17 + dy, z0 + 16);
      c.save();
      c.translate(p[0], p[1]);
      for (const [a, len] of SPRIG) leaf(c, 0, 0, a, len, "#7ea35f", "#3f6234");
      c.restore();
    }
    c.restore();
  });
}

/** The walnut bookshelf against the right wall; its things arrive once it has landed. */
function shelf(c: Ctx, L: number, ft: number) {
  box(c, 326, 0, L, 132, 4, 222, TN.walnutDark, { edge: false });
  box(c, 326, 0, L, 6, 34, 222, TN.walnut);
  [0, 56, 110, 164].forEach((z, i) => {
    const th = i ? 4 : 10;
    box(c, 332, 0, L + z, 120, 34, th, TN.walnut, { edgeA: 0.18 });
    if (L === 0) shelfObjects(c, i, z + th, ft);
  });
  box(c, 326, 0, L + 218, 132, 34, 5, TN.walnut);
  box(c, 452, 0, L, 6, 34, 218, TN.walnut);
}

/** Linen curtains either side of the window, on a brass rail. */
function curtains(c: Ctx, L: number) {
  const tex = curtainTex();
  for (const [w0, w1] of [
    [96, 124],
    [256, 284],
  ]) {
    c.save();
    rightWall(c, w0, 318 + L, 10);
    c.drawImage(tex, 0, 0, w1 - w0, 318);
    c.restore();
  }
  c.strokeStyle = "#b8955a";
  c.lineWidth = 3;
  line(c, P(84, 13, L + 322), P(298, 13, L + 322));
  c.fillStyle = "#d9b773";
  for (const p of [P(84, 13, L + 322), P(298, 13, L + 322)]) {
    c.beginPath();
    c.arc(p[0], p[1], 4.2, 0, TAU);
    c.fill();
  }
}

/** An ochre pouf, its seams and its button. */
function pouf(c: Ctx, L: number) {
  const s = cyl(c, POUF[0], POUF[1], L, L + 34, 29, TN.ochre);
  c.strokeStyle = "rgba(110,70,24,.3)";
  c.lineWidth = 1.4;
  for (let i = 1; i < 4; i++) {
    const q = P(POUF[0], POUF[1], L + i * 8.5);
    c.beginPath();
    c.ellipse(q[0], q[1], s.rx, s.ry, 0, 0.1, Math.PI - 0.1);
    c.stroke();
  }
  c.beginPath();
  c.ellipse(s.t[0], s.t[1], 4, 2.6, 0, 0, TAU);
  c.fillStyle = "rgba(110,70,24,.6)";
  c.fill();
}

/** The pendant: it drops from the ceiling on its cord and bounces once. Returns the globe's height. */
function pendant(c: Ctx, ft: number, k: number) {
  const f = seg(ft, HOURS[11] - 0.42, HOURS[11] + 0.18);
  if (f <= 0) return 112;
  const zTop = HW - 26;
  const zg = zTop + (112 - zTop) * E.back(f);
  const top = P(CT[0], CT[1], HW + 6);
  const g = P(CT[0], CT[1], zg);
  c.save();
  c.globalAlpha = Math.min(1, f * 4);
  c.strokeStyle = vGrad(c, top[1], g[1], [
    [0, "rgba(34,26,24,0)"],
    [0.22, "rgba(34,26,24,.95)"],
    [1, "rgba(34,26,24,.95)"],
  ]);
  c.lineWidth = 2.8;
  line(c, top, [g[0], g[1] - 30]);
  c.beginPath();
  c.ellipse(g[0], g[1] - 27, 8, 4, 0, 0, TAU);
  c.rect(g[0] - 8, g[1] - 31, 16, 4);
  c.fillStyle = "#c9a062";
  c.fill();
  const rg = c.createRadialGradient(g[0] - 9, g[1] - 9, 2, g[0], g[1], 27);
  rg.addColorStop(0, css(mix("#f4f1ea", "#fffdf6", k)));
  rg.addColorStop(0.7, css(mix("#d9d3cb", "#ffe3a6", k)));
  rg.addColorStop(1, css(mix("#b9b1a8", "#ffc877", k)));
  c.fillStyle = rg;
  c.beginPath();
  c.arc(g[0], g[1], 27, 0, TAU);
  c.fill();
  c.restore();
  return zg;
}

// ——— the room's shell ———

/** The slab and the oak floor, the plan's outline traced round it first, the pen glowing. */
function floor(c: Ctx, ft: number) {
  const fa = appear(ft, 0.7, 1.3);
  if (fa > 0) {
    c.save();
    c.globalAlpha = fa;
    fill(c, [P(-T, R, -D), P(R, R, -D), P(R, R, 0), P(-T, R, 0)], M.slabY);
    fill(c, [P(R, -T, -D), P(R, R, -D), P(R, R, 0), P(R, -T, 0)], M.slabX);
    fill(c, [P(0, R, -6), P(R, R, -6), P(R, R, 0), P(0, R, 0)], M.oakY);
    fill(c, [P(R, 0, -6), P(R, R, -6), P(R, R, 0), P(R, 0, 0)], M.oakX);
    c.save();
    floorT(c);
    c.drawImage(floorTex(), 0, 0, R, R);
    c.restore();
    c.strokeStyle = "rgba(255,240,222,.28)";
    c.lineWidth = 1.2;
    line(c, P(R, R, 0), P(R, R, -D));
    line(c, P(-T, R, 0), P(R, R, 0));
    line(c, P(R, R, 0), P(R, -T, 0));
    c.restore();
  }
  const pk = seg(ft, 0.4, 1.15);
  if (pk > 0) {
    const a = 1 - 0.8 * appear(ft, 1.15, 1.8);
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = rgba(PAL.line, 0.9 * a);
    c.lineWidth = 2.4;
    const head = partial(c, [P(0, 0, 0), P(R, 0, 0), P(R, R, 0), P(0, R, 0), P(0, 0, 0)], E.inOut(pk));
    if (head) additive(c, () => glow(c, head[0], head[1], 34, PAL.lit, 0.9));
    c.restore();
  }
}

/** The two plaster walls, risen to h, cut across their tops. */
function walls(c: Ctx, ft: number, h: number) {
  const lf = [P(0, 0, 0), P(0, R, 0), P(0, R, h), P(0, 0, h)];
  const rf = [P(0, 0, 0), P(R, 0, 0), P(R, 0, h), P(0, 0, h)];
  const c0 = P(0, 0, 0);
  const cl = P(0, R, 0);
  const cr = P(R, 0, 0);
  path(c, lf);
  c.fillStyle = hGrad(c, c0[0], cl[0], [
    [0, M.plasterL0],
    [1, M.plasterL1],
  ]);
  c.fill();
  path(c, rf);
  c.fillStyle = hGrad(c, c0[0], cr[0], [
    [0, M.plasterR0],
    [1, M.plasterR1],
  ]);
  c.fill();
  const tex = plasterTex();
  c.save();
  path(c, lf);
  c.clip();
  leftWall(c, R, HW, 0);
  c.drawImage(tex, 0, 0, R, HW);
  c.restore();
  c.save();
  path(c, rf);
  c.clip();
  rightWall(c, 0, HW, 0);
  c.drawImage(tex, 0, 0, R, HW);
  c.restore();
  // shade gathering in the corner and along the floor
  c.save();
  path(c, lf);
  c.clip();
  leftWall(c, 0, 0, 0);
  c.fillStyle = hGrad(c, 0, -80, [
    [0, "rgba(48,26,34,.3)"],
    [1, "rgba(48,26,34,0)"],
  ]);
  c.fillRect(-R, -HW, R, HW);
  c.fillStyle = vGrad(c, 0, -40, [
    [0, "rgba(48,26,34,.28)"],
    [1, "rgba(48,26,34,0)"],
  ]);
  c.fillRect(-R, -HW, R, HW);
  c.restore();
  c.save();
  path(c, rf);
  c.clip();
  rightWall(c, 0, 0, 0);
  c.fillStyle = hGrad(c, 0, 80, [
    [0, "rgba(48,26,34,.3)"],
    [1, "rgba(48,26,34,0)"],
  ]);
  c.fillRect(0, -HW, R, HW);
  c.fillStyle = vGrad(c, 0, -40, [
    [0, "rgba(48,26,34,.28)"],
    [1, "rgba(48,26,34,0)"],
  ]);
  c.fillRect(0, -HW, R, HW);
  c.restore();
  // the shade the walls cast on the floor beside them
  c.save();
  floorT(c);
  c.fillStyle = hGrad(c, 0, 26, [
    [0, "rgba(30,16,22,.3)"],
    [1, "rgba(30,16,22,0)"],
  ]);
  c.fillRect(0, 0, 26, R);
  c.fillStyle = vGrad(c, 0, 26, [
    [0, "rgba(30,16,22,.3)"],
    [1, "rgba(30,16,22,0)"],
  ]);
  c.fillRect(0, 0, R, 26);
  c.restore();
  // the cut: wall ends and the section across the tops
  fill(c, [P(-T, R, 0), P(0, R, 0), P(0, R, h), P(-T, R, h)], M.endL);
  fill(c, [P(R, -T, 0), P(R, 0, 0), P(R, 0, h), P(R, -T, h)], M.endR);
  fill(c, [P(-T, -T, h), P(R, -T, h), P(R, 0, h), P(0, 0, h), P(0, R, h), P(-T, R, h)], M.cut);
  c.strokeStyle = "rgba(255,250,240,.55)";
  c.lineWidth = 1.3;
  c.beginPath();
  const a = P(0, R, h);
  const b = P(0, 0, h);
  const d = P(R, 0, h);
  c.moveTo(a[0], a[1]);
  c.lineTo(b[0], b[1]);
  c.lineTo(d[0], d[1]);
  c.stroke();
  // the rising edge glows while the walls go up
  const rise = (1 - seg(ft, 1.95, 2.35)) * appear(ft, 1.1, 1.3);
  if (rise > 0)
    additive(c, () => {
      c.strokeStyle = rgba(PAL.lit, 0.85 * rise);
      c.lineWidth = 3;
      c.beginPath();
      const e = P(-T, R, h);
      const f = P(-T, -T, h);
      const g = P(R, -T, h);
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
      c.lineTo(d[0], d[1]);
      c.moveTo(e[0], e[1]);
      c.lineTo(f[0], f[1]);
      c.lineTo(g[0], g[1]);
      c.stroke();
      for (const p of [a, b, d]) glow(c, p[0], p[1], 34, PAL.lit, 0.8 * rise);
    });
  // skirting
  const sk = appear(ft, 2.0, 2.45);
  if (sk > 0) {
    c.save();
    c.globalAlpha = sk;
    fill(c, [P(2, 0, 0), P(2, R, 0), P(2, R, 11), P(2, 0, 11)], M.skirtL);
    fill(c, [P(0, 2, 0), P(R, 2, 0), P(R, 2, 11), P(0, 2, 11)], M.skirtR);
    c.strokeStyle = "rgba(255,252,246,.6)";
    c.lineWidth = 1;
    c.beginPath();
    const s1 = P(2, R, 11);
    const s2 = P(2, 0, 11);
    const s3 = P(R, 2, 11);
    c.moveTo(s1[0], s1[1]);
    c.lineTo(s2[0], s2[1]);
    c.lineTo(s3[0], s3[1]);
    c.stroke();
    c.restore();
  }
}

/** The window in the right wall: the evening outside, darkening to night, stars and a crescent moon. */
function windowView(c: Ctx, ft: number, nightK: number) {
  const wa = appear(ft, 1.95, 2.4);
  if (wa <= 0) return;
  c.save();
  c.globalAlpha = wa;
  c.save();
  rightWall(c, 190, 171, 0);
  const top = css(mix("#40386c", "#0b0f2c", nightK));
  const mid = css(mix("#8a6688", "#151a44", nightK));
  const bot = css(mix("#e3a287", "#262d5c", nightK));
  c.fillStyle = vGrad(c, -91, 91, [
    [0, top],
    [0.6, mid],
    [1, bot],
  ]);
  c.fillRect(-62, -91, 124, 182);
  if (nightK > 0) {
    const r = mulberry32(404);
    for (let i = 0; i < 14; i++) {
      const x = -58 + r() * 116;
      const y = -86 + r() * 120;
      const s = 1 + r() * 1.6;
      c.fillStyle = `rgba(255,246,226,${nightK * (0.4 + 0.6 * r())})`;
      c.fillRect(x, y, s, s);
    }
    const mk = seg(ft, 4.4, 5.8);
    if (mk > 0) {
      c.globalAlpha = wa * mk;
      glow(c, 26, -48, 40, "#fff1cf", 0.35);
      c.beginPath();
      c.arc(26, -48, 13, 0, TAU);
      c.fillStyle = "#fff2d2";
      c.fill();
      c.beginPath();
      c.arc(20, -52, 12, 0, TAU);
      c.fillStyle = css(mix("#40386c", "#0b0f2c", nightK));
      c.fill();
      c.globalAlpha = wa;
    }
  }
  c.restore();
  // the glazing, a slim dark frame set in the wall's depth
  c.save();
  rightWall(c, 190, 171, -8);
  c.strokeStyle = "#26211f";
  c.lineWidth = 5;
  c.strokeRect(-60, -89, 120, 178);
  c.lineWidth = 3.5;
  c.beginPath();
  c.moveTo(0, -89);
  c.lineTo(0, 89);
  c.moveTo(-60, -28);
  c.lineTo(60, -28);
  c.stroke();
  c.restore();
  // the reveal: the jamb facing into the room, and the sill
  fill(c, [P(128, 0, 80), P(128, -T, 80), P(128, -T, 262), P(128, 0, 262)], M.endR);
  fill(c, [P(128, -T, 80), P(252, -T, 80), P(252, 0, 80), P(128, 0, 80)], M.cut);
  c.restore();
}

// ——— the print over the sofa: the year, then a studio's logo ———

/** The print on the left wall: its centre (u along the wall, v up), half its width and height, its depth off the plaster, and the year's paper. */
const PR = { u: 240 + GY, v: 193, w: 170, h: 93, d: 6, pw: 270, ph: 118 };

/** The year's size, so "2026" spans 232 of the paper whatever the face's widths. */
function yearSize(c: Ctx) {
  c.save();
  c.font = `700 100px ${FONT_DISPLAY}`;
  const w = c.measureText("2026").width;
  c.restore();
  return w > 0 ? Math.min(112, (100 * 232) / w) : 96;
}

/** What a print holds, drawn in the paper's plane, centred, pw by ph. */
type Content = (c: Ctx, pw: number, ph: number) => void;

/** One framed print on the left wall, held dd out from the plaster (0 = hung), its content drawn in the paper's plane. */
function hang(c: Ctx, dd: number, alpha: number, content: Content, full = false) {
  if (alpha <= 0) return;
  const { u, v, w, h } = PR;
  const d = PR.d + dd;
  const k = dd / 40;
  c.save();
  c.globalAlpha *= alpha;
  // its shadow on the plaster, softer and lighter the further out it is held
  c.save();
  leftWall(c, u, v, 0);
  for (let i = 0; i < 3; i++) {
    const g = 4 + i * 4 + k * 16;
    c.fillStyle = `rgba(34,16,26,${(0.1 - i * 0.025) * (1 - k * 0.55)})`;
    c.fillRect(-w - g + k * 10, -h + 8 - i * 2 + k * 14, 2 * w + 2 * g, 2 * h + 6 + i * 6);
  }
  c.restore();
  // the frame's depth: its top and its front end
  fill(c, [P(dd, u - w, v + h), P(dd, u + w, v + h), P(d, u + w, v + h), P(d, u - w, v + h)], "#5a5049");
  fill(c, [P(dd, u + w, v - h), P(d, u + w, v - h), P(d, u + w, v + h), P(dd, u + w, v + h)], "#141110");
  c.save();
  leftWall(c, u, v, d);
  c.fillStyle = "#25211f";
  c.fillRect(-w, -h, 2 * w, 2 * h);
  c.strokeStyle = "rgba(255,240,220,.2)";
  c.lineWidth = 1.2;
  c.strokeRect(-w + 1.5, -h + 1.5, 2 * w - 3, 2 * h - 3);
  c.fillStyle = "#f5f0e6";
  c.fillRect(-w + 9, -h + 9, 2 * w - 18, 2 * h - 18);
  // the year sits on paper in a wide mat; a studio's plate runs to the frame
  const pw = full ? 2 * w - 18 : PR.pw;
  const ph = full ? 2 * h - 18 : PR.ph;
  c.fillStyle = "#ede3d0";
  c.fillRect(-pw / 2, -ph / 2, pw, ph);
  c.save();
  c.beginPath();
  c.rect(-pw / 2, -ph / 2, pw, ph);
  c.clip();
  content(c, pw, ph);
  c.restore();
  if (!full) {
    c.strokeStyle = "rgba(120,96,74,.35)";
    c.lineWidth = 1;
    c.strokeRect(-pw / 2 - 1, -ph / 2 - 1, pw + 2, ph + 2);
  }
  c.restore();
  c.restore();
}

function print(c: Ctx, env: RoomEnv, on: number) {
  const { ft, art } = env;
  const pa = appear(ft, 2.3, 2.85);
  if (pa <= 0) return;
  const ya = appear(ft, 2.4, 3.3);
  const year = (c: Ctx) => {
    if (ya <= 0) return;
    const size = yearSize(c);
    drawYear(c, ft, 0, size * 0.355, size, { alpha: c.globalAlpha * ya, color: mix("#2a2430", "#33200f", on) });
  };
  if (!art) {
    hang(c, 0, pa, year);
    return;
  }
  // with a studio: the year's print comes off the wall, and the studio's is hung in its place, the last piece
  const left = yearLeft(env, INTRO, 6.92);
  if (left > 0) hang(c, 34 * (1 - left) * (1 - left), pa * left, year);
  const k = seg(ft, 6.84, 7.4);
  if (k > 0)
    hang(
      c,
      40 * (1 - E.out(k)),
      Math.min(1, k * 2.4),
      (c, pw, ph) => {
        // the plate is the logo's own background (or the plate chosen for it), the logo whole within it
        const b = logoBox(art, pw - 64, ph - 44);
        c.fillStyle = ground(c, art, 0, b.h);
        c.fillRect(-pw / 2, -ph / 2, pw, ph);
        drawArt(c, art, 0, 0, b.w, b.h);
      },
      true,
    );
  const rp = seg(ft, 7.32, 8.1);
  if (rp > 0 && rp < 1) {
    const e = E.out(rp);
    c.save();
    leftWall(c, PR.u, PR.v, PR.d);
    additive(c, () => {
      c.strokeStyle = rgba(PAL.lit, 0.6 * (1 - rp));
      c.lineWidth = 2.2;
      c.beginPath();
      rr(c, -PR.w - 8 - 30 * e, -PR.h - 8 - 30 * e, 2 * PR.w + 16 + 60 * e, 2 * PR.h + 16 + 60 * e, 6 + 10 * e);
      c.stroke();
    });
    c.restore();
  }
}

/** The brass picture light over the print, on its arm from the wall. */
function pictureLight(c: Ctx, ft: number) {
  const a = appear(ft, 2.55, 3.0);
  if (a <= 0) return;
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = "#9c7a44";
  c.lineWidth = 3;
  line(c, P(0, PR.u, 298), P(20, PR.u, 304));
  c.save();
  leftWall(c, PR.u, 306, 20);
  c.beginPath();
  rr(c, -80, -6, 160, 12, 6);
  c.fillStyle = vGrad(c, -6, 6, [
    [0, "#f2d6a0"],
    [0.5, "#c59b56"],
    [1, "#7a5c2e"],
  ]);
  c.fill();
  c.restore();
  c.restore();
}

// ——— the frame ———

export const model: Room = {
  stars: { share: 0, to: 0 },
  draw(env) {
    const { c, ft, t } = env;
    const on = lit(ft, 1.1);
    const nightK = E.inOut(seg(ft, 3.3, 5.8));

    night(env, PAL.top, PAL.bottom, 0.3, 1200);
    glow(c, 540, 650, 780, "#3d3168", 0.34);
    if (on > 0) glow(c, 540, 720, 660, PAL.glow, 0.06 * on);
    const built = appear(ft, 0.6, 1.5);
    if (built > 0) pool(c, 540, 1086, 460, 24, "#04030a", 0.6 * built);

    // once built, the model floats gently on the dusk
    const fy = Math.sin(t * 0.85) * 3 * appear(ft, 3.2, 4.4);
    c.save();
    c.translate(0, fy);

    const h = HW * E.inOut(seg(ft, 1.1, 2.05));
    floor(c, ft);
    if (h > 0.5) {
      walls(c, ft, h);
      windowView(c, ft, nightK);
      print(c, env, on);
      pictureLight(c, ft);
    }

    const S: Drop[] = [];
    for (let i = 0; i < 12; i++) S.push(drop(ft, i));
    // the rug, then the plan's dashed footprints, the shadows and the ripples on the floor
    withDrop(c, S[0], P(265, 255 + GY, 0), (L) => rug(c, L));
    const fa = appear(ft, 2.6, 3.2);
    if (fa > 0) {
      c.save();
      floorT(c);
      c.setLineDash([10, 7]);
      c.lineWidth = 2;
      FOOT.forEach(([hr, x, y, w, d, round], j) => {
        const st = S[hr];
        const gone = st ? seg(ft, st.land - 0.1, st.land + 0.2) : 0;
        const a = fa * (1 - gone);
        if (a <= 0) return;
        const k = E.inOut(seg(ft, 2.55 + j * 0.05, 3.0 + j * 0.05));
        c.strokeStyle = `rgba(255,243,223,${0.6 * a})`;
        if (round) partial(c, arcPts(x, y, w / 2, -Math.PI / 2, -Math.PI / 2 + TAU, 32), k);
        else
          partial(
            c,
            [
              [x - w / 2, y - d / 2],
              [x + w / 2, y - d / 2],
              [x + w / 2, y + d / 2],
              [x - w / 2, y + d / 2],
              [x - w / 2, y - d / 2],
            ],
            k,
          );
      });
      c.setLineDash([]);
      c.restore();
    }
    for (const [hr, x, y, w, d] of FOOT) {
      const st = S[hr];
      if (!st || hr === 0 || hr === 8) continue;
      const up = st.z / LIFT;
      const spread = 1 + up * 0.7;
      floorShadow(c, x, y, w * spread, d * spread, 0.36 * Math.pow(1 - up, 1.6) * st.a);
    }
    c.save();
    floorT(c);
    for (const [hr, x, y, w, d] of FOOT) {
      const st = S[hr];
      if (!st || hr === 8) continue;
      const rp = seg(ft, st.land, st.land + 0.7);
      if (rp <= 0 || rp >= 1) continue;
      const e = E.out(rp);
      c.strokeStyle = rgba(PAL.lit, 0.55 * (1 - rp));
      c.lineWidth = 2.2;
      c.beginPath();
      c.ellipse(x, y, w / 2 + 14 + 46 * e, d / 2 + 14 + 46 * e, 0, 0, TAU);
      c.stroke();
    }
    c.restore();

    // the pieces, back to front
    const lk = appear(ft, 5.78, 6.3);
    withDrop(c, S[8], P(190, 6, 0), (L) => curtains(c, L));
    withDrop(c, S[7], P(392, 17, 0), (L) => shelf(c, L, ft));
    withDrop(c, S[6], P(PL[0], PL[1], 0), (L) => plant(c, L));
    withDrop(c, S[4], P(300, 40, 0), (L) => lamp(c, L, lk));
    withDrop(c, S[1], P(53, 238 + GY, 0), (L) => sofa(c, L));
    withDrop(c, S[5], P(SIDE[0], SIDE[1], 0), (L) => sideTable(c, L));
    withDrop(c, S[2], P(CT[0], CT[1], 0), (L) => coffee(c, L));
    if (S[2] && S[2].f >= 1) withDrop(c, S[10], P(CT[0] - 7, CT[1] - 2, 36), (L) => tableBooks(c, L));
    withDrop(c, S[3], P(380, 230 + GY, 0), (L) => armchair(c, L));
    withDrop(c, S[9], P(POUF[0], POUF[1], 0), (L) => pouf(c, L));
    const pk = lit(ft, 0.45);
    const pz = pendant(c, ft, pk);

    // dusk falls on the model as it is built; at midnight the lamps warm it
    const dimK = appear(ft, 1.3, 2.5);
    if (dimK > 0) {
      c.save();
      c.globalCompositeOperation = "multiply";
      path(c, [P(-T, -T, h), P(R, -T, h), P(R, -T, -D), P(R, R, -D), P(-T, R, -D), P(-T, R, h)]);
      c.fillStyle = css(mix("#ffffff", mix("#bfbbd6", "#efdccd", on), dimK));
      c.fill();
      c.restore();
    }

    // light: the evening through the window, then the lamps
    const ck = appear(ft, 5.95, 6.5);
    additive(c, () => {
      const dusk = appear(ft, 2.1, 2.7) * (1 - nightK);
      if (dusk > 0) {
        c.save();
        floorT(c);
        c.beginPath();
        c.moveTo(128, 4);
        c.lineTo(252, 4);
        c.lineTo(300, 190);
        c.lineTo(176, 190);
        c.closePath();
        c.fillStyle = vGrad(c, 4, 190, [
          [0, `rgba(226,160,170,${0.22 * dusk})`],
          [1, "rgba(226,160,170,0)"],
        ]);
        c.fill();
        c.restore();
      }
      if (pk > 0) {
        const f0 = P(CT[0], CT[1], 0);
        const g = P(CT[0], CT[1], pz);
        pool(c, f0[0], f0[1], 320, 185, PAL.lit, 0.2 * pk);
        glow(c, g[0], g[1], 200, PAL.lit, 0.3 * pk);
        glow(c, g[0], g[1], 54, "#fff1d2", 0.66 * pk);
      }
      if (lk > 0) {
        const sh = P(300, 40, 162);
        const fl = P(300, 64, 0);
        const wl = P(300, 0, 250);
        pool(c, fl[0], fl[1], 190, 110, PAL.lit, 0.2 * lk);
        glow(c, wl[0], wl[1], 160, PAL.lit, 0.18 * lk);
        glow(c, sh[0], sh[1], 110, PAL.lit, 0.42 * lk);
      }
      if (ck > 0) {
        c.save();
        leftWall(c, PR.u, PR.v, PR.d);
        c.beginPath();
        c.moveTo(-92, -116);
        c.lineTo(92, -116);
        c.lineTo(196, 104);
        c.lineTo(-196, 104);
        c.closePath();
        c.fillStyle = vGrad(c, -116, 104, [
          [0, rgba(PAL.lit, 0.15 * ck)],
          [0.5, rgba(PAL.lit, 0.05 * ck)],
          [1, rgba(PAL.lit, 0)],
        ]);
        c.fill();
        c.restore();
        const b = P(20, PR.u, 302);
        glow(c, b[0], b[1], 70, "#fff0cc", 0.34 * ck);
      }
      if (on > 0) {
        c.globalAlpha = 0.3 * on;
        fill(c, [P(128, -T, 80), P(252, -T, 80), P(252, 0, 80), P(128, 0, 80)], css(PAL.lit));
        c.globalAlpha = 1;
        glow(c, 540, 800, 560, PAL.lit, 0.07 * on);
      }
    });
    if (ft > 5.8) motes(c, PAL.lit, t, [400, 660, 560, 880], 12, 0.42 * on, 9);
    c.restore();

    // the view's label
    const la = appear(ft, 1.6, 2.4);
    if (la > 0) {
      c.save();
      c.globalAlpha = la;
      c.font = `500 22px ${FONT_UI}`;
      c.letterSpacing = "5px";
      c.fillStyle = rgba(PAL.line, 0.72);
      c.textAlign = "left";
      c.fillText("LIVING ROOM  ·  3D VIEW", 96, 190);
      c.textAlign = "right";
      c.fillText("VIEW 01", 984, 190);
      c.letterSpacing = "0px";
      c.restore();
    }
  },
};
