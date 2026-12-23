/**
 * Modular Kitchen: the job Indian homes most often hire a designer for, being fitted. The wall
 * carries the fitter's marks, each unit's outline with its code and its width, round a splashback
 * where a raised brass 2026 already hangs. Each hour one piece comes in from the front, slows and
 * seats against the wall, and its mark goes: the oven first (its clock then keeps the hours), the
 * units, the worktop, the hood, the hob, the tap and, at midnight, the kickboard. The 6 is on a
 * panel of the splashback that turns over to a 7; the oven turns to 00:00 and the strip light runs
 * along under the wall units and washes down the tiles. With a studio's logo the panels turn once
 * more and carry it, in that light.
 *
 * The room is two textures, before midnight and after, their light already in them
 * (./kitchenRoom.ts); the pieces that travel are one more, the numerals another. A frame only
 * lays these over each other, so it is light work for a phone.
 */
import {
  E,
  FONT_HAND,
  FONT_UI,
  HOURS,
  MIDNIGHT,
  additive,
  appear,
  clamp01,
  drawArt,
  edges,
  glow,
  ground,
  hGrad,
  layer,
  lerp,
  logoBox,
  mix,
  noShadow,
  partsLayer,
  poly,
  pool,
  prepareOne,
  rgba,
  rr,
  seg,
  shadow,
  vGrad,
  type LogoArt,
  type Room,
  type RoomEnv,
} from "./kit.ts";
import { T } from "../timeline.ts";
import { VX, VY, F, sx, sy, ZB, ZW, ZT, ZK, col, TALL0, TALL1, LEG, BASE, W0, W1, OVEN0, OVEN1, PANEL, DUSK, LIT, relight, tiles, numeral, stripWash, strip, STRIP_Y, type C, type Rect, type Light } from "./kitchenKit.ts";
import { styling, PAN, DUSK_ROOM, LIT_ROOM, type Part } from "./kitchenRoom.ts";
import { baseUnit, CLOCK, WINDOW, oven, tallDoors, worktop, wallUnit, hood, glassUnit, hob, tap, kickboard } from "./kitchenUnits.ts";

// ——— The clock ———

/** The second base unit comes in as the marks are inked, before the hours begin. */
const FIRST = 2.5;
/** The strip light runs from one end to the other; the glass cabinet and the kickboard's strip follow. */
const RUN = [5.6, 6.02] as const;
const CABINET = 6.15;
const PLINTH = 6.32;
/** With a logo, when each of the four panels starts to turn again, and how long a turn takes. */
const TURN = [6.55, 6.68, 6.81, 6.94] as const;
const TURN_LONG = 0.62;

// ——— The pieces ———

interface Piece {
  /** When it seats. */
  at: number;
  /** How long it travels. */
  long: number;
  /** Where it comes from, in metres: across, up, and towards us. */
  from: readonly [number, number, number];
  /** Its front's distance, which it grows from as it is held nearer. */
  z: number;
  /** Where it stands on the frame, with room for its edges; and its place in the texture. */
  box: Rect;
  ax: number;
  ay: number;
  /** Its shadow falls on the wall behind it, or on the floor or worktop under it. */
  falls: "wall" | "floor" | "none";
  paint: (c: C) => void;
}
const face = (x0: number, x1: number, y0: number, y1: number, z: number, back = 6): Rect => {
  const [l, r] = [Math.min(sx(x0, z), sx(x0)), Math.max(sx(x1, z), sx(x1))];
  const [t, b] = [Math.min(sy(y1, z), sy(y1)), Math.max(sy(y0, z), sy(y0))];
  return { x: l - 4, y: t - 4, w: r - l + 8, h: b - t + 4 + back };
};
/** Laid out in the texture, row by row. */
const ATLAS = { w: 1130, h: 944 } as const;
const base = (i: number) => face(col(i), col(i + 1), 0, BASE, ZB);
const wallBox = (i: number, z = ZW) => face(col(i), col(i + 1), W0, W1, z);
const PIECES: readonly Piece[] = [
  { at: FIRST, long: 0.95, from: [0.16, 0.05, 0.75], z: ZB, box: base(1), ax: 0, ay: 0, falls: "floor", paint: (c) => baseUnit(c, 1, "drawers", 21) },
  { at: HOURS[0]!, long: 0.72, from: [0.12, 0.05, 0.7], z: ZB, box: face(TALL0, TALL1, OVEN0, OVEN1, ZB), ax: 0, ay: 400, falls: "none", paint: (c) => oven(c, 0) },
  { at: HOURS[1]!, long: 0.6, from: [-0.12, 0.04, 0.7], z: ZB, box: base(2), ax: 250, ay: 0, falls: "floor", paint: (c) => baseUnit(c, 2, "drawers", 31) },
  { at: HOURS[2]!, long: 0.56, from: [0.12, 0.04, 0.7], z: ZB, box: base(3), ax: 480, ay: 0, falls: "floor", paint: (c) => baseUnit(c, 3, "doors", 41) },
  { at: HOURS[3]!, long: 0.52, from: [-0.05, 0.16, 0.5], z: ZT, box: { x: -34, y: 634, w: 850, h: 88 }, ax: 0, ay: 850, falls: "none", paint: (c) => worktop(c) },
  { at: HOURS[4]!, long: 0.5, from: [0.16, 0.05, 0.6], z: ZB, box: face(TALL0, TALL1, OVEN1, W1, ZB), ax: 866, ay: 0, falls: "wall", paint: (c) => tallDoors(c) },
  { at: HOURS[5]!, long: 0.5, from: [-0.16, 0.06, 0.6], z: ZW, box: wallBox(0), ax: 270, ay: 400, falls: "wall", paint: (c) => wallUnit(c, 0, 131, true) },
  { at: HOURS[6]!, long: 0.48, from: [-0.05, 0.1, 0.6], z: 3.6, box: wallBox(1, 3.6), ax: 510, ay: 400, falls: "wall", paint: (c) => hood(c) },
  { at: HOURS[7]!, long: 0.46, from: [0.05, 0.06, 0.6], z: ZW, box: wallBox(2), ax: 736, ay: 480, falls: "wall", paint: (c) => glassUnit(c, false) },
  { at: HOURS[8]!, long: 0.44, from: [0.16, 0.08, 0.6], z: ZW, box: wallBox(3), ax: 936, ay: 480, falls: "wall", paint: (c) => wallUnit(c, 3, 141) },
  { at: HOURS[9]!, long: 0.4, from: [0, 0.16, 0.3], z: 3.6, box: { x: 200, y: 640, w: 200, h: 56 }, ax: 0, ay: 690, falls: "none", paint: (c) => hob(c) },
  { at: HOURS[10]!, long: 0.38, from: [0.03, 0.18, 0.24], z: 3.9, box: { x: 728, y: 560, w: 56, h: 108 }, ax: 210, ay: 690, falls: "none", paint: (c) => tap(c) },
  { at: HOURS[11]!, long: 0.42, from: [-0.12, 0, 0.42], z: ZK, box: { x: -28, y: 984, w: 1044, h: 44 }, ax: 0, ay: 804, falls: "none", paint: (c) => kickboard(c) },
];

/** How far a piece still is from its place (1 to 0): it slows to a hand's breadth off, then is pushed home on the hour. */
function off(ft: number, p: Piece): number {
  const home = p.at - 0.07;
  if (ft >= p.at) return 0;
  if (ft >= home) return 0.055 * (1 - Math.pow((ft - home) / 0.07, 2));
  return 0.055 + 0.945 * Math.pow(1 - seg(ft, p.at - p.long, home), 2.4);
}

// ——— The textures ———

const RES = 0.85;
/** The room on the frame, and the whole run a wide screen sees. */
const ROOM: Rect = { x: -60, y: -60, w: 1200, h: 1220 };
const WIDE: Rect = { x: -700, y: -60, w: 2480, h: 1220 };
const room = (key: string, r: Rect, res: number, parts: readonly Part[], step?: boolean) =>
  partsLayer(`kitchen-${key}`, r.w, r.h, res, [(c) => c.translate(-r.x, -r.y), ...parts.map((part) => (c: C) => part(c, r))], step);
const duskCv = (step?: boolean) => room("dusk", ROOM, RES, DUSK_ROOM, step);
const litCv = (step?: boolean) => room("lit", ROOM, RES, LIT_ROOM, step);
const duskWide = () => room("dusk-wide", WIDE, 0.36, DUSK_ROOM);
const litWide = () => room("lit-wide", WIDE, 0.36, LIT_ROOM);

/** Lights pieces that stand alone in a texture: the light is multiplied in, then kept to what was painted. */
function lightCells(c: C, w: number, h: number, light: Light, cells: ReadonlyArray<{ box: Rect; ax: number; ay: number }>) {
  const keep = document.createElement("canvas");
  keep.width = c.canvas.width;
  keep.height = c.canvas.height;
  keep.getContext("2d", { willReadFrequently: true })?.drawImage(c.canvas, 0, 0);
  for (const p of cells) {
    c.save();
    c.beginPath();
    c.rect(p.ax, p.ay, p.box.w, p.box.h);
    c.clip();
    c.translate(p.ax - p.box.x, p.ay - p.box.y);
    relight(c, light, p.box);
    c.restore();
  }
  c.save();
  c.globalCompositeOperation = "destination-in";
  c.drawImage(keep, 0, 0, w, h);
  c.restore();
}

/** Every piece that travels, each on its own in the light of dusk. */
const PIECES_PARTS: ReadonlyArray<(c: C) => void> = [
  ...PIECES.map((p) => (c: C) => {
    c.save();
    c.beginPath();
    c.rect(p.ax, p.ay, p.box.w, p.box.h);
    c.clip();
    c.translate(p.ax - p.box.x, p.ay - p.box.y);
    p.paint(c);
    c.restore();
  }),
  (c) => lightCells(c, ATLAS.w, ATLAS.h, DUSK, PIECES),
];
const piecesCv = (step?: boolean) => partsLayer("kitchen-pieces", ATLAS.w, ATLAS.h, RES, PIECES_PARTS, step);

/** The things on the worktop that reach above it, once more on their own: they stand in front of the turning panels. */
const THINGS: Rect = { x: -10, y: 530, w: 640, h: 109 };
const thingsCv = () =>
  layer("kitchen-things", THINGS.w, THINGS.h, (c, w, h) => {
    c.save();
    c.translate(-THINGS.x, -THINGS.y);
    styling(c);
    c.restore();
    lightCells(c, w, h, LIT, [{ box: THINGS, ax: 0, ay: 0 }]);
  }, RES);

const RUNW = PANEL.w * 4;
/** The four panels with their numerals: 2026 at dusk, 2027 in the strip light, and the 7 at dusk for the turn. */
const YEAR = { w: RUNW + PANEL.w, h: PANEL.h * 2 } as const;
const ROWS = [
  { box: { x: PANEL.x, y: PANEL.y, w: RUNW, h: PANEL.h }, ax: 0, ay: 0, text: "2026", lit: false },
  { box: { x: PANEL.x, y: PANEL.y, w: RUNW, h: PANEL.h }, ax: 0, ay: PANEL.h, text: "2027", lit: true },
  { box: { x: PANEL.x + 3 * PANEL.w, y: PANEL.y, w: PANEL.w, h: PANEL.h }, ax: RUNW, ay: 0, text: "7", lit: false },
];
type Row = (typeof ROWS)[number];
const inRow = (c: C, q: Row, paint: () => void) => {
  c.save();
  c.beginPath();
  c.rect(q.ax, q.ay, q.box.w, q.box.h);
  c.clip();
  c.translate(q.ax - q.box.x, q.ay - q.box.y);
  paint();
  c.restore();
};
const figures = (c: C, q: Row) => [...q.text].forEach((d, i) => numeral(c, d, q.box.x + (i + 0.5) * PANEL.w, 598, c.canvas.width / YEAR.w, q.lit));
const YEAR_PARTS: ReadonlyArray<(c: C) => void> = [
  ...ROWS.map((q) => (c: C) =>
    inRow(c, q, () => {
      tiles(c, q.box.x, q.box.x + q.box.w, q.box.y, q.box.y + q.box.h);
      if (!q.lit) figures(c, q);
    })),
  ...ROWS.map((q) => (c: C) =>
    inRow(c, q, () => {
      relight(c, q.lit ? LIT : DUSK, q.box);
      if (!q.lit) return;
      // the strip's wash down the tiles
      additive(c, () => {
        stripWash(c, q.box.x, q.box.x + q.box.w);
      });
      // the brass goes on after it, painted as the strip lights it, so it stands out from the bright tiles
      figures(c, q);
    })),
];
const yearCv = (step?: boolean) => partsLayer("kitchen-year", YEAR.w, YEAR.h, 1, YEAR_PARTS, step);

/** The logo's plate is all four panels for a wordmark, the middle two for anything squarer. */
const spans = (art: LogoArt) => (art.crop.w / Math.max(1, art.crop.h) > 1.55 ? { from: 0, n: 4 } : { from: 1, n: 2 });
/** The brass-trimmed plate and the logo on it, in the strip's light, its top left at (x, y). */
function paintPlate(c: C, art: LogoArt, x: number, y: number, w: number, h: number) {
  c.save();
  c.translate(x, y);
  c.beginPath();
  rr(c, 0, 0, w, h, 5);
  c.fillStyle = vGrad(c, 0, h, [[0, "#fff0c4"], [0.2, "#e2b25e"], [0.55, "#b57a33"], [0.85, "#dcae62"], [1, "#7d4d1e"]]);
  c.fill();
  const [a, b, d, e] = [6, 6, w - 12, h - 12];
  c.fillStyle = ground(c, art, h / 2, logoBox(art, w - 64, h - 40).h);
  c.fillRect(a, b, d, e);
  drawArt(c, art, w / 2, h / 2, w - 64, h - 40);
  // the trim's shadow on the plate, and the strip's light falling down it
  c.fillStyle = vGrad(c, b, b + 13, [[0, "rgba(40,16,4,.5)"], [1, "rgba(40,16,4,0)"]]);
  c.fillRect(a, b, d, 13);
  c.fillStyle = hGrad(c, a, a + 7, [[0, "rgba(40,16,4,.3)"], [1, "rgba(40,16,4,0)"]]);
  c.fillRect(a, b, 7, e);
  c.globalCompositeOperation = "lighter";
  c.fillStyle = vGrad(c, 0, h * 0.6, [[0, "rgba(255,214,150,.13)"], [1, "rgba(255,196,120,0)"]]);
  c.fillRect(a, b, d, h * 0.6);
  c.globalCompositeOperation = "multiply";
  c.fillStyle = vGrad(c, 0, h, [[0, "#fffaf0"], [0.6, "#fff3e2"], [1, "#ecd6c2"]]);
  c.fillRect(a, b, d, e);
  c.restore();
}
/** The same as a texture, for the panels that carry it round. */
const artKeys = new WeakMap<LogoArt, number>();
let arts = 0;
const plateCv = (art: LogoArt) => {
  let key = artKeys.get(art);
  if (!key) artKeys.set(art, (key = ++arts));
  return layer(`kitchen-plate-${key}`, spans(art).n * PANEL.w, PANEL.h, (c, w, h) => paintPlate(c, art, 0, 0, w, h), 1);
};

/** A soft square shadow, stretched under or behind whatever needs one. */
const softCv = () =>
  layer("kitchen-soft", 96, 96, (c) => {
    shadow(c, "#14060a", 20, 200, 0, 1);
    c.fillStyle = "#000";
    c.fillRect(24 - 200, 24, 48, 48);
    noShadow(c);
  }, 1);
/** A puff of steam. */
const puffCv = () => layer("kitchen-puff", 64, 64, (c) => glow(c, 32, 32, 32, "#fff1de", 0.9), 1);

const put = (c: C, cv: HTMLCanvasElement, r: Rect, res: number, x0: number, x1: number) => {
  if (x1 > x0) c.drawImage(cv, (x0 - r.x) * res, 0, (x1 - x0) * res, cv.height, x0, r.y, x1 - x0, r.h);
};

// ——— The light coming on ———

/** Where the strip's light has reached, left to right, and how softly it arrives. */
const SOFT = 300;
const reach = (ft: number) => lerp(-120, 1500, seg(ft, RUN[0], RUN[1] + 0.36));
const litAt = (ft: number, x: number) => {
  const k = clamp01((reach(ft) - x) / SOFT);
  return k * k * (3 - 2 * k);
};

/** Lays `paint(x0, x1)` over the frame in upright slices, each as lit as the light has reached it. */
function wash(env: RoomEnv, x0: number, x1: number, paint: (x0: number, x1: number) => void) {
  const { c, ft } = env;
  const p = reach(ft);
  const full = Math.min(x1, Math.max(x0, p - SOFT));
  c.save();
  if (full > x0) paint(x0, full);
  for (let x = full; x < Math.min(x1, p); x += 12) {
    const to = Math.min(x1, x + 12);
    const a = litAt(ft, (x + to) / 2);
    if (a <= 0.004) continue;
    c.globalAlpha = a;
    paint(x, to);
  }
  c.restore();
}

/** The room at dusk or lit, over the frame and, on a wide screen, past its sides. */
function layRoom(env: RoomEnv, lit: boolean, a = 1) {
  const { c } = env;
  const e = edges(env);
  const [cv, wide] = [lit ? litCv() : duskCv(), e.left < ROOM.x || e.right > ROOM.x + ROOM.w ? (lit ? litWide() : duskWide()) : null];
  const paint = (x0: number, x1: number) => {
    if (wide) {
      put(c, wide, WIDE, wide.width / WIDE.w, Math.max(WIDE.x, x0), Math.min(ROOM.x + 1, x1));
      put(c, wide, WIDE, wide.width / WIDE.w, Math.max(ROOM.x + ROOM.w - 1, x0), Math.min(WIDE.x + WIDE.w, x1));
    }
    put(c, cv, ROOM, cv.width / ROOM.w, Math.max(ROOM.x, x0), Math.min(ROOM.x + ROOM.w, x1));
  };
  const [x0, x1] = wide ? [WIDE.x, WIDE.x + WIDE.w] : [ROOM.x, ROOM.x + ROOM.w];
  if (lit) return wash(env, x0, x1, paint);
  c.save();
  c.globalAlpha = a;
  paint(x0, x1);
  c.restore();
}

// ——— The fitter's marks ———

interface Mark {
  code: string;
  width: string;
  box: Rect;
  /** How far down its outline the words sit: a base unit's clear the pipes. */
  drop?: number;
  /** When its piece covers it. */
  until: number;
}
const markBox = (x0: number, x1: number, y0: number, y1: number): Rect => ({ x: sx(x0) + 4, y: sy(y1) + 4, w: sx(x1) - sx(x0) - 8, h: sy(y0) - sy(y1) - 8 });
const MARKS: readonly Mark[] = [
  { code: "B2", width: "600", box: markBox(col(1), col(2), LEG, BASE - 0.05), drop: 0.3, until: FIRST },
  { code: "W1", width: "600", box: markBox(col(0), col(1), W0, W1 - 0.05), until: HOURS[5]! },
  { code: "H1", width: "600", box: markBox(col(1), col(2), W0, W1 - 0.05), until: HOURS[6]! },
  { code: "W2", width: "600", box: markBox(col(2), col(3), W0, W1 - 0.05), until: HOURS[7]! },
  { code: "W3", width: "600", box: markBox(col(3), col(4), W0, W1 - 0.05), until: HOURS[8]! },
  { code: "T3", width: "600", box: markBox(TALL0, TALL1, OVEN1 + 0.02, W1 - 0.05), until: HOURS[4]! },
  { code: "T2", width: "600", box: markBox(TALL0, TALL1, OVEN0 + 0.04, OVEN1), until: HOURS[0]! },
  { code: "B3", width: "600", box: markBox(col(2), col(3), LEG, BASE - 0.05), drop: 0.3, until: HOURS[1]! },
  { code: "B4", width: "600", box: markBox(col(3), col(4), LEG, BASE - 0.05), drop: 0.3, until: HOURS[2]! },
  { code: "", width: "", box: { x: sx(col(1)) + 4, y: 655, w: TALL0 * 318 + VX - sx(col(1)) - 8, h: 17 }, until: HOURS[3]! },
];

function marks(env: RoomEnv) {
  const { c, ft } = env;
  c.save();
  c.lineCap = "butt";
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  const show = MARKS.map((m) => 1 - seg(ft, m.until - 0.24, m.until - 0.02));
  // in pencil from the first frame; then gone over in ink, one after another
  const each = (paint: (m: Mark, a: number, ink: number) => void) =>
    MARKS.forEach((m, i) => {
      if (show[i]! > 0) paint(m, show[i]!, E.inOut(seg(ft, -1.5 + i * 0.3, -0.75 + i * 0.3)));
    });
  each((m, a, ink) => {
    const { x, y, w, h } = m.box;
    c.setLineDash?.([10, 7]);
    c.strokeStyle = rgba("#3d1620", 0.6 * a);
    c.lineWidth = 2;
    c.strokeRect(x, y, w, h);
    if (ink > 0) {
      const round = 2 * (w + h);
      c.setLineDash?.([round * ink, round]);
      c.strokeStyle = rgba("#ffe9d2", 0.85 * a);
      c.lineWidth = 2.6;
      c.strokeRect(x, y, w, h);
    }
  });
  c.setLineDash?.([]);
  c.font = `400 36px ${FONT_HAND}`;
  each((m, a, ink) => {
    c.fillStyle = rgba(mix("#3d1620", "#ffeedb", ink), 0.92 * a);
    c.fillText(m.code, m.box.x + m.box.w / 2, m.box.y + m.box.h * (m.drop ?? 0.5) + 4);
  });
  c.font = `400 21px ${FONT_HAND}`;
  each((m, a, ink) => {
    c.fillStyle = rgba(mix("#3d1620", "#ffeedb", ink), 0.85 * a);
    c.fillText(m.width, m.box.x + m.box.w / 2, m.box.y + m.box.h * (m.drop ?? 0.5) + 34);
  });
  c.restore();
}

// ——— What moves ———

/** A piece on its way in or in its place, its shadow drawing in under it as it seats. */
function drawPiece(env: RoomEnv, p: Piece) {
  const { c, ft } = env;
  const start = p.at - p.long;
  if (ft < start) return;
  const o = off(ft, p);
  const [dx, dy, dz] = [p.from[0] * o, p.from[1] * o, p.from[2] * o];
  // a last shiver as it seats
  const after = ft - p.at;
  const knock = after > 0 && after < 0.26 ? Math.sin(after * 46) * Math.pow(1 - after / 0.26, 2) * 0.0035 : 0;
  const k = p.z / (p.z - dz) + knock;
  const a = Math.min(1, seg(ft, start, start + 0.11));
  const b = p.box;
  if (p.falls !== "none") {
    const soft = softCv();
    const far = 1 + o * 0.5;
    c.save();
    c.globalAlpha = a * lerp(0.62, 0.26, Math.min(1, o * 1.6));
    if (p.falls === "wall") c.drawImage(soft, b.x + b.w / 2 - (b.w * 1.05 * far) + 8 + dx * 200, b.y + b.h / 2 - b.h * 1.04 * far + 14 + o * 90, b.w * 2.1 * far, b.h * 2.08 * far);
    else c.drawImage(soft, b.x + b.w / 2 - b.w * 1.1 * far + dx * 200, sy(0, ZB) - 34 * far, b.w * 2.2 * far, 68 * far);
    c.restore();
  }
  const cv = piecesCv();
  const q = cv.width / ATLAS.w;
  const at = F / (p.z - dz);
  c.save();
  c.globalAlpha = a;
  c.translate(VX + dx * at, VY - dy * at);
  c.scale(k, k);
  c.drawImage(cv, p.ax * q, p.ay * q, b.w * q, b.h * q, b.x - VX, b.y - VY, b.w, b.h);
  c.restore();
}

/** One side of a turning panel: a texture and the part of it. */
interface Side {
  cv: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Panel `i` turning on its upright axis, `k` from its front to its back, in slices that keep its perspective. */
function turn(c: C, i: number, k: number, front: Side, back: Side) {
  const { w, h, y } = PANEL;
  const cx = PANEL.x + (i + 0.5) * w;
  const cy = y + h / 2;
  if (k > 0 && k < 1) {
    // the dark behind the tiles, while the panel stands across it
    c.fillStyle = vGrad(c, y, y + h, [[0, "#0d0507"], [1, "#2a1512"]]);
    c.fillRect(cx - w / 2, y, w, h);
  }
  const side = k < 0.5 ? front : back;
  if (k <= 0 || k >= 1) {
    c.drawImage(side.cv, side.x, side.y, side.w, side.h, cx - w / 2, y, w, h);
    return;
  }
  const th = k * Math.PI;
  const [cos, sin] = [Math.cos(th), Math.sin(th)];
  const far = 760;
  const n = 18;
  const px = (u: number) => cx + (u * cos * far) / (far - u * sin);
  const ph = (u: number) => (h * far) / (far - u * sin);
  for (let j = 0; j < n; j++) {
    const [u0, u1] = [-w / 2 + (j * w) / n, -w / 2 + ((j + 1) * w) / n];
    const [a, b] = [px(u0), px(u1)];
    const [l, r] = [Math.min(a, b), Math.max(a, b)];
    const tall = ph((u0 + u1) / 2);
    // the back is met from behind: its picture runs the other way along the panel
    const s = cos > 0 ? j : n - 1 - j;
    c.drawImage(side.cv, side.x + (s * side.w) / n, side.y, side.w / n, side.h, l - 0.4, cy - tall / 2, r - l + 0.8, tall);
  }
  // its edge, brass-trimmed, and the light leaving its face as it turns away
  const [ea, eb] = [px(-w / 2), px(w / 2)];
  const [ha, hb] = [ph(-w / 2) / 2, ph(w / 2) / 2];
  c.beginPath();
  poly(c, [[ea, cy - ha], [eb, cy - hb], [eb, cy + hb], [ea, cy + ha]], true);
  c.fillStyle = `rgba(24,8,10,${0.62 * sin * sin})`;
  c.fill();
  const thick = 9 * sin;
  const x = cos > 0 ? eb : eb - thick;
  c.fillStyle = hGrad(c, x, x + thick + 0.01, [[0, "#f3cd86"], [0.5, "#b27a34"], [1, "#6b4218"]]);
  c.fillRect(x, cy - hb, thick, 2 * hb);
}

/** Panel `i` of a row of the year's texture: 0 at dusk (its fifth is the 7), 1 in the strip light. */
function cell(row: number, i: number): Side {
  const cv = yearCv();
  const q = cv.width / (RUNW + PANEL.w);
  return { cv, x: i * PANEL.w * q, y: row * PANEL.h * q, w: PANEL.w * q, h: PANEL.h * q };
}

/** The year at dusk: 2026, its last panel turning over as midnight strikes. */
function duskYear(env: RoomEnv) {
  const { c, ft } = env;
  const first = cell(0, 0);
  c.drawImage(first.cv, 0, 0, first.w * 3, first.h, PANEL.x, PANEL.y, 3 * PANEL.w, PANEL.h);
  turn(c, 3, E.inOut(seg(ft, T.roll[0], T.roll[1])), cell(0, 3), cell(0, 4));
}

/** Whether the strip's light has reached the whole of the splashback. */
const allLit = (ft: number) => litAt(ft, PANEL.x + RUNW) >= 1;

/** The year as the strip lights it, then the panels' second turn, to the logo. */
function year(env: RoomEnv) {
  const { c, ft, art } = env;
  const cv = yearCv();
  const q = cv.width / (RUNW + PANEL.w);
  if (!allLit(ft)) {
    wash(env, PANEL.x, PANEL.x + RUNW, (x0, x1) => c.drawImage(cv, (x0 - PANEL.x) * q, PANEL.h * q, (x1 - x0) * q, PANEL.h * q, x0, PANEL.y, x1 - x0, PANEL.h));
    return;
  }
  if (!art || ft < TURN[0]) {
    c.drawImage(cv, 0, PANEL.h * q, RUNW * q, PANEL.h * q, PANEL.x, PANEL.y, RUNW, PANEL.h);
    return;
  }
  const plate = plateCv(art);
  const { from, n } = spans(art);
  const pk = plate.width / (n * PANEL.w);
  const roomCv = litCv();
  const rq = roomCv.width / ROOM.w;
  const settled = seg(ft, TURN[3] + TURN_LONG, TURN[3] + TURN_LONG + 0.2);
  if (settled <= 0) {
    for (let i = 0; i < 4; i++) {
      const on = i >= from && i < from + n;
      const back: Side = on
        ? { cv: plate, x: (i - from) * PANEL.w * pk, y: 0, w: PANEL.w * pk, h: plate.height }
        : { cv: roomCv, x: (PANEL.x + i * PANEL.w - ROOM.x) * rq, y: (PANEL.y - ROOM.y) * rq, w: PANEL.w * rq, h: PANEL.h * rq };
      turn(c, i, E.inOut(seg(ft, TURN[i]!, TURN[i]! + TURN_LONG)), cell(1, i), back);
    }
    return;
  }
  // home: one plate, standing a little proud of the tiles
  const [x, w] = [PANEL.x + from * PANEL.w, n * PANEL.w];
  const foot = PANEL.y + PANEL.h;
  c.fillStyle = vGrad(c, foot, foot + 15, [[0, rgba("#3a1408", 0.6 * settled)], [1, rgba("#3a1408", 0)]]);
  c.fillRect(x + 3, foot, w - 2, 15);
  c.fillStyle = hGrad(c, x + w, x + w + 9, [[0, rgba("#3a1408", 0.45 * settled)], [1, rgba("#3a1408", 0)]]);
  c.fillRect(x + w, PANEL.y + 8, 9, PANEL.h - 8);
  paintPlate(c, art, x, PANEL.y, w, PANEL.h);
}

/** The oven's clock: the hour the kitchen has reached, 00:00 as midnight strikes. */
function clock(env: RoomEnv) {
  const { c, ft, t } = env;
  if (ft < HOURS[0]!) return;
  let n = 0;
  while (n < 12 && ft >= HOURS[n]!) n++;
  const mid = n >= 12;
  const beat = mid ? 0.92 + 0.08 * Math.sin(t * 1.3) : 0.9;
  if (mid) additive(c, () => pool(c, CLOCK.x, CLOCK.y - 11, 92, 44, "#ffb255", 0.34 * beat + 0.4 * (1 - seg(ft, MIDNIGHT, MIDNIGHT + 0.7))));
  c.save();
  c.font = `600 31px ${FONT_UI}`;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.fillStyle = mid ? "#ffe9bd" : "#ffbd66";
  c.globalAlpha = mid ? 1 : beat * appear(ft, HOURS[0]!, HOURS[0]! + 0.2);
  c.fillText(mid ? "00:00" : `${12 + n}:00`, CLOCK.x, CLOCK.y);
  c.restore();
}

/** What keeps going once it is lit: steam off the pan, the oven's glow, the strip breathing. */
function alive(env: RoomEnv) {
  const { c, ft, t } = env;
  const a = appear(ft, 6.1, 7.2);
  if (a <= 0) return;
  // less of it with a logo behind
  const thin = env.art ? 0.45 : 1;
  const puff = puffCv();
  additive(c, () => {
    for (let i = 0; i < 9; i++) {
      const k = (t * 0.17 + i / 9) % 1;
      const size = 16 + 62 * k;
      const x = PAN.x + Math.sin(k * 5.2 + i * 1.9 + t * 0.35) * (4 + 20 * k);
      c.globalAlpha = a * thin * 0.17 * Math.sin(Math.PI * Math.pow(k, 0.72)) * (1 - 0.3 * k);
      c.drawImage(puff, x - size / 2, PAN.y - 44 - 176 * k - size * 0.7, size, size * 1.4);
    }
    c.globalAlpha = 1;
    pool(c, WINDOW.x + WINDOW.w / 2, WINDOW.y + WINDOW.h * 0.6, 130, 100, "#ff8a3a", a * (0.13 + 0.05 * Math.sin(t * 1.7) + 0.03 * Math.sin(t * 2.9)));
    pool(c, 400, 400, 520, 150, "#ffb880", a * (0.05 + 0.025 * Math.sin(t * 0.9)));
  });
}

/** The strip light at midnight: its line running along under the units, the glow at its head, and what follows it on. */
function lighting(env: RoomEnv) {
  const { c, ft } = env;
  const run = seg(ft, RUN[0], RUN[1]);
  if (run > 0 && ft < 6.5) {
    const x0 = col(-1);
    const x = lerp(col(0) - 0.2, TALL0, run);
    const [px, a] = [sx(x, ZW), 1 - seg(ft, RUN[1], 6.4)];
    if (run < 1) strip(c, x0, 1, x);
    additive(c, () => {
      pool(c, Math.min(px, 780), STRIP_Y, 210, 80, "#fff0c4", 0.75 * a * Math.min(1, run * 6));
      pool(c, Math.min(px, 780), STRIP_Y + 90, 260, 210, "#ffcf86", 0.4 * a * Math.min(1, run * 6));
      // one full breath as the whole length is on
      pool(c, 400, 420, 640, 300, "#ffd08a", 0.34 * appear(ft, RUN[1] - 0.12, RUN[1] + 0.05) * (1 - seg(ft, RUN[1] + 0.05, 6.5)));
    });
  }
  // the kickboard's strip, along the floor
  const low = appear(ft, PLINTH, PLINTH + 0.45);
  if (low > 0) {
    const breath = 0.94 + 0.06 * Math.sin(env.t * 0.9 + 1);
    const [y, x1] = [sy(LEG, ZB), sx(TALL1, ZK)];
    additive(c, () => {
      c.fillStyle = vGrad(c, y, y + 92, [[0, rgba("#ffd79a", 0.8 * low * breath)], [0.09, rgba("#ffb768", 0.34 * low * breath)], [0.28, rgba("#ffa25a", 0.2 * low * breath)], [0.55, rgba("#ff9f50", 0.1 * low * breath)], [1, rgba("#ff9f50", 0)]]);
      c.fillRect(ROOM.x, y, x1 - ROOM.x, 92);
      // round the tall unit's corner it only spreads on the floor
      pool(c, x1 - 6, y + 46, 110, 30, "#ffb768", 0.13 * low * breath);
      // past the frame it dies away with the room
      if (edges(env).left < ROOM.x) {
        for (let i = 0; i < 14; i++) {
          c.globalAlpha = 1 - (i + 0.5) / 14;
          c.fillRect(ROOM.x - (i + 1) * 36, y, 36, 92);
        }
      }
    });
  }
}

/** The glass cabinet waits for its own switch: until then its dark self stands over the lit one. */
function cabinet(env: RoomEnv) {
  const { c, ft } = env;
  const a = Math.min(litAt(ft, 500), 1 - appear(ft, CABINET, CABINET + 0.3));
  if (a <= 0) return;
  const p = PIECES[8]!;
  const cv = piecesCv();
  const q = cv.width / ATLAS.w;
  c.save();
  c.globalAlpha = a * 0.86;
  c.drawImage(cv, (p.ax + 20) * q, (p.ay + 20) * q, (p.box.w - 40) * q, (p.box.h - 50) * q, p.box.x + 20, p.box.y + 20, p.box.w - 40, p.box.h - 50);
  c.restore();
}

// ——— The film ———

/** The textures, leaf first; asked for a `step`, the big ones paint only their next part. */
const textures: ReadonlyArray<(step?: boolean) => HTMLCanvasElement> = [softCv, puffCv, thingsCv, duskCv, piecesCv, yearCv, litCv];
const steps = textures.map((make) => () => make(true));

export const kitchen: Room = {
  stars: { share: 0.3, to: 900 },
  prepare: () => prepareOne(steps),
  draw(env) {
    const { c, ft, art } = env;
    // everything is painted before it is needed, so nothing stalls mid-film
    if (ft < MIDNIGHT) {
      for (const make of textures) make();
      if (edges(env).left < ROOM.x || edges(env).right > ROOM.x + ROOM.w) litWide();
    }
    if (art) plateCv(art);

    // we step back a little as the work begins
    const near = 1 + 0.035 * (1 - E.inOut(seg(ft, 0, 3.4)));
    c.save();
    c.translate(VX, 520);
    c.scale(near, near);
    c.translate(-VX, -520);

    const dusk = 1 - seg(ft, 6.45, 6.75);
    if (dusk > 0) {
      layRoom(env, false, dusk);
      if (ft < RUN[1] + 0.4) {
        marks(env);
        duskYear(env);
        for (const p of PIECES) drawPiece(env, p);
      }
    }
    if (ft >= RUN[0]) {
      c.save();
      if (!allLit(ft)) {
        // the lit room has bare tiles where the year is: the year's own panels are lit in step with it
        const e = edges(env);
        c.beginPath();
        c.rect(e.left - 100, e.top - 100, e.right - e.left + 200, e.bottom - e.top + 200);
        c.rect(PANEL.x, PANEL.y, RUNW, PANEL.h);
        c.clip("evenodd");
      }
      layRoom(env, true);
      c.restore();
      cabinet(env);
      year(env);
      const things = thingsCv();
      const q = things.width / THINGS.w;
      wash(env, THINGS.x, THINGS.x + THINGS.w, (x0, x1) => c.drawImage(things, (x0 - THINGS.x) * q, 0, (x1 - x0) * q, things.height, x0, THINGS.y, x1 - x0, THINGS.h));
      lighting(env);
      alive(env);
    }
    clock(env);
    c.restore();
  },
};
