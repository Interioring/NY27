/**
 * Colour Drench: the paint job of the moment (walls, trim and furniture in one colour), and the part
 * of it everyone watches twice, the tape coming off. "2026" is masked out in tape, strip by strip, on a
 * bare plaster wall. A roller takes the room column by column, a stroke for every hour, over the wall,
 * the mouldings, the chair, the lamp and the tape alike; while it does the far side, the 6 is pulled
 * off and one strip makes it a 7. At midnight the last stroke lands, the lamps come on, and the tape
 * peels away: a crisp 2027 in bare plaster. With a studio's logo, its sign is hung in the year's place.
 *
 * The drenched room is the bare one, put through one blue, so the two always line up.
 */
import { E, HOURS, MIDNIGHT, W, additive, appear, clamp01, edges, glow, hGrad, lerp, motes, mulberry32, noShadow, partsLayer, poly, pool, prepareOne, rgba, rr, seg, vGrad, yearLeft, type Pt, type Room, type RoomEnv } from "./kit.ts";
import { armchair, boards, books, box, console_, drop, floorLamp, foot, go, lay, limewash, melt, moulding, mushroom, oval, pendantLight, plant, relight, rug, shape, sign, skirting, stems, tone, within, type C } from "./trendKit.ts";
import { PEEL } from "./trendTimes.ts";

const TALL = 1200;
const FLOOR = 884;
const BLUE = "#2c4df0";
const TAPE = "#f3cd5a";
const PLASTER = "#eadfcd";

// ——— The room, bare ———

const LAMP = { x: 92, y: 996, h: 500 };
function paint(c: C, on: number) {
  limewash(c, 0, 0, W, FLOOR, PLASTER, 51);
  c.fillStyle = vGrad(c, 0, 70, [[0, "#cfc2ae"], [0.62, "#e6dac6"], [0.7, "#fbf3e4"], [1, "#c9bba5"]]);
  c.fillRect(0, 0, W, 70);
  c.fillStyle = vGrad(c, 70, 120, [[0, "rgba(60,40,20,.28)"], [1, "rgba(60,40,20,0)"]]);
  c.fillRect(0, 70, W, 50);
  // three panels of moulding, the year's own in the middle
  moulding(c, 132, 150, 816, 540, "#e6dac6");
  for (const x of [-60, 984]) moulding(c, x, 150, 156, 540, "#e6dac6");
  skirting(c, 0, FLOOR, W, 52, "#e2d5c0");
  boards(c, 0, W, FLOOR, TALL, "#c9a27a", 15);
  rug(c, 540, 1110, 900, 130, ["#efe4d0", "#c9b89c", "#d8c8ac"], "border");
  floorLamp(c, LAMP.x, LAMP.y, LAMP.h, on, "drum", "#e2c79c");
  console_(c, 556, 1000, 520, 214, "#d9c3a0", "flute");
  mushroom(c, 400, 787, 88, "#ecd9bd", on);
  stems(c, 700, 787, 128, "#d9c6a8", "pampas", 4);
  const top = books(c, 556, 787, 104, ["#cdb592", "#e6d6bc", "#b89d78"]);
  oval(c, 556, top - 15, 15, 15, "#e6d6bc");
  plant(c, 978, 1010, 410, "fiddle", "#dcc9aa", "#8a9a78");
  armchair(c, 250, 1070, 270, "#dcc7a8", "#a88460");
  // the tin on its sheet of paper
  shape(c, [[700, 1096], [940, 1090], [972, 1130], [716, 1140]], "#f6eddc");
  foot(c, 828, 1108, 56, 10, 0.4);
  box(c, 784, 1034, 88, 74, 4, hGrad(c, 784, 872, [[0, "#a59c90"], [0.3, "#efe9df"], [0.6, "#c9c1b5"], [1, "#857c70"]]));
  oval(c, 828, 1034, 44, 9, "#efe9df");
}
/** Everything in it, through one blue: its own lights and darks, but none of its colours. */
function drenchIt(c: C) {
  c.save();
  c.globalCompositeOperation = "saturation";
  c.fillStyle = "#808080";
  c.fillRect(0, 0, W, TALL);
  c.globalCompositeOperation = "multiply";
  c.fillStyle = "#3357ff";
  c.fillRect(0, 0, W, TALL);
  c.globalCompositeOperation = "lighter";
  c.fillStyle = "#0a0c26";
  c.fillRect(0, 0, W, TALL);
  c.restore();
}
/** The tin is where the colour comes from: full in either room. */
function tin(c: C) {
  oval(c, 828, 1034, 39, 7, BLUE);
  shape(c, [[800, 1038], [812, 1040], [811, 1074], [806, 1082], [801, 1072]], BLUE);
  shape(c, [[822, 1041], [830, 1041], [829, 1058], [824, 1060]], BLUE);
}
const make = (key: string, drenched: boolean, on: boolean, step?: boolean) =>
  partsLayer(`dr:${key}`, W, TALL, 0.84, [(c) => paint(c, on ? 1 : 0), (c) => {
    if (drenched) drenchIt(c);
    tin(c);
    if (drenched && on) {
      // a lit bulb is not painted: its shades glow warm through the blue
      floorLampShade(c);
      mushroom(c, 400, 787, 88, "#4a66ff", 1);
    }
    relight(c, W, TALL, on
      ? { ambient: [176, 166, 186], pools: [[540, 420, 700, 400, "#fff0d4", 0.72], [LAMP.x, 590, 330, 360, "#ffd9a4", 0.74], [400, 740, 300, 220, "#ffd9a4", 0.6], [540, 1040, 760, 220, "#ffe0b8", 0.42]] }
      : { ambient: [206, 194, 190], pools: [[600, 380, 980, 720, "#fff0da", 0.42], [540, 1040, 800, 260, "#f2dcc4", 0.3]] });
    if (on) for (const [x, y, r] of [[LAMP.x, 552, 84], [400, 742, 56]] as const) pendantLight(c, x, y, r, 0.7);
    melt(c, W, 1030, 1186);
  }], step);
function floorLampShade(c: C) {
  const { x, y, h } = LAMP;
  const [w0, w1, y0, y1] = [h * 0.085, h * 0.135, y - h, y - h * 0.76];
  shape(c, [[x - w0, y0], [x + w0, y0], [x + w1, y1], [x - w1, y1]], vGrad(c, y0, y1, [[0, "#ffd9a0"], [0.55, "#fff2d2"], [1, "#ffc684"]]));
}
const bare = (step?: boolean) => make("bare", false, false, step);
const blue = (step?: boolean) => make("blue", true, false, step);
const blueLit = (step?: boolean) => make("lit", true, true, step);

// ——— The tape ———

interface Strip {
  a: Pt;
  b: Pt;
  /** When it is pressed on; when it is pulled off again, if that is before the paint. */
  at: number;
  off?: number;
}
const WIDE = 38;
const [TOP, FOOT] = [262, 574] as const;
const HALF = 62;
const STRIPS: readonly Strip[] = (() => {
  const out: Strip[] = [];
  let n = 0;
  const put = (x: number, lines: ReadonlyArray<readonly [number, number, number, number]>, extra: Partial<Strip> = {}) => {
    for (const [u0, v0, u1, v1] of lines) out.push({ a: [x + u0 * HALF, lerp(TOP, FOOT, v0)], b: [x + u1 * HALF, lerp(TOP, FOOT, v1)], at: 0.7 + n++ * 0.155, ...extra });
  };
  const two = [[-1.3, 0, 1.3, 0], [1, -0.03, 1, 0.5], [1.12, 0.45, -1.12, 0.97], [-1.3, 1, 1.3, 1]] as const;
  put(264, two);
  put(448, [[-1.3, 0, 1.3, 0], [1, -0.03, 1, 1.03], [1.3, 1, -1.3, 1], [-1, 1.03, -1, -0.03]]);
  put(632, two);
  put(816, [[-1.3, 0, 1.3, 0]]);
  // the 6's own, gone before the roller gets there, and the one strip that makes a 7
  put(816, [[-1, -0.03, -1, 1.03], [-1.3, 1, 1.3, 1], [1, 1.03, 1, 0.45], [1.3, 0.48, -1.3, 0.48]]);
  for (const [i, s] of out.slice(-4).entries()) s.off = 4.72 + i * 0.085;
  out.push({ a: [816 + 1.12 * HALF, TOP + 6], b: [816 - 0.5 * HALF, FOOT + 12], at: 5.1 });
  return out;
})();
const LEFT_ON = STRIPS.filter((s) => s.off === undefined);

/** A strip's outline between two shares of its length, with torn ends. */
function trace(c: C, s: Strip, from = 0, to = 1, seed = 1) {
  const [ax, ay, bx, by] = [s.a[0]!, s.a[1]!, s.b[0]!, s.b[1]!];
  const L = Math.hypot(bx - ax, by - ay) || 1;
  const [ux, uy] = [(bx - ax) / L, (by - ay) / L];
  const r = mulberry32(seed * 31 + 7);
  const pts: Pt[] = [];
  const at = (k: number, o: number, jag: number): Pt => [ax + ux * (L * k + jag) - uy * o, ay + uy * (L * k + jag) + ux * o];
  for (let i = 0; i <= 6; i++) pts.push(at(from, lerp(-WIDE / 2, WIDE / 2, i / 6), from === 0 ? (r() - 0.5) * 7 : 0));
  for (let i = 6; i >= 0; i--) pts.push(at(to, lerp(-WIDE / 2, WIDE / 2, i / 6), to === 1 ? (r() - 0.5) * 7 : 0));
  poly(c, pts, true);
}
function tapeStrip(c: C, s: Strip, i: number, from: number, to: number, painted: boolean) {
  if (to - from <= 0.002) return;
  c.save();
  c.beginPath();
  trace(c, s, from, to, i);
  drop(c, 0.3, 5, 3);
  c.fillStyle = painted ? "#3557f4" : TAPE;
  c.fill();
  noShadow(c);
  c.clip();
  // creped paper: fine ribs across it
  const [ax, ay, bx, by] = [s.a[0]!, s.a[1]!, s.b[0]!, s.b[1]!];
  const L = Math.hypot(bx - ax, by - ay);
  c.translate(ax, ay);
  c.rotate(Math.atan2(by - ay, bx - ax));
  c.fillStyle = painted ? "rgba(255,255,255,.05)" : "rgba(130,84,10,.13)";
  for (let x = -8; x < L + 8; x += 5) c.fillRect(x, -WIDE / 2, 1.6, WIDE);
  c.fillStyle = painted ? "rgba(190,204,255,.34)" : "rgba(255,250,224,.6)";
  c.fillRect(-10, -WIDE / 2, L + 20, 2);
  c.fillStyle = "rgba(30,14,40,.22)";
  c.fillRect(-10, WIDE / 2 - 2, L + 20, 2);
  c.restore();
}
/** The part already pulled up: folded back over the rest, its sticky side to us, curling at the fold. */
function flap(c: C, s: Strip, k: number, lift: number, painted: boolean) {
  const [ax, ay, bx, by] = [s.a[0]!, s.a[1]!, s.b[0]!, s.b[1]!];
  const L = Math.hypot(bx - ax, by - ay);
  const long = Math.min(L * k * 0.82, L * 0.7) * (1 - 0.3 * lift);
  if (long < 3) return;
  c.save();
  c.translate(ax + (bx - ax) * k, ay + (by - ay) * k);
  c.rotate(Math.atan2(by - ay, bx - ax) + lift * 0.35 + 0.05);
  drop(c, 0.45, 18, 12 + 12 * lift);
  c.beginPath();
  c.moveTo(-9, -WIDE / 2);
  c.quadraticCurveTo(-18, 0, -9, WIDE / 2);
  c.lineTo(long, WIDE / 2 + 3 + 6 * lift);
  c.lineTo(long + 7, 0);
  c.lineTo(long, -WIDE / 2 + 2);
  c.closePath();
  c.fillStyle = hGrad(c, -16, long, [[0, painted ? "#8fa0f0" : "#a87f1c"], [Math.min(0.5, 14 / long), "#fff3c4"], [Math.min(0.8, 44 / long), "#f0cd68"], [1, "#d9ae42"]]);
  c.fill();
  c.restore();
}

function tapes(env: RoomEnv, painted: boolean) {
  const { c, ft } = env;
  for (const [i, s] of STRIPS.entries()) {
    const on = E.out(seg(ft, s.at, s.at + 0.15));
    if (on <= 0) continue;
    if (s.off !== undefined && ft >= s.off) {
      // pulled off in one go
      const k = E.sine(seg(ft, s.off, s.off + 0.2));
      if (k < 1) {
        tapeStrip(c, s, i, k, 1, painted);
        flap(c, s, k, k * 0.5, painted);
      }
      continue;
    }
    tapeStrip(c, s, i, 0, on, painted);
    if (on < 1 && !painted) {
      const [x, y] = [lerp(s.a[0]!, s.b[0]!, on), lerp(s.a[1]!, s.b[1]!, on)];
      c.save();
      drop(c, 0.4, 12, 8);
      oval(c, x, y, 34, 34, "#e2b843");
      noShadow(c);
      oval(c, x, y, 30, 30, TAPE);
      oval(c, x, y, 19, 19, "#8b6a43");
      oval(c, x, y, 15, 15, PLASTER);
      c.restore();
    }
  }
}

/** After midnight: the bare plaster under the tape, uncovered as each strip is pulled. */
function reveal(env: RoomEnv, a: number) {
  const { c, ft, t } = env;
  if (a <= 0) return;
  const each = (PEEL[1] - PEEL[0] - 0.36) / (LEFT_ON.length - 1);
  const along = (i: number) => E.sine(seg(ft, PEEL[0] + i * each, PEEL[0] + i * each + 0.36));
  const glowing = appear(ft, 6.7, 7.1);
  c.save();
  c.globalAlpha = a;
  // light off the wall behind it, once the lamps have it
  if (glowing > 0) additive(c, () => pool(c, 540, 420, 560, 300, "#ffd9a0", 0.2 * glowing * (0.94 + 0.06 * Math.sin(t * 1.5))));
  c.save();
  c.beginPath();
  for (const [i, s] of LEFT_ON.entries()) {
    const k = along(i);
    if (k > 0) trace(c, s, 0, k, STRIPS.indexOf(s));
  }
  c.clip();
  c.fillStyle = vGrad(c, TOP - 20, FOOT + 20, [[0, "#fffaf0"], [0.5, "#fff3df"], [1, "#ffe6c2"]]);
  c.fillRect(140, TOP - 40, 800, FOOT - TOP + 80);
  c.restore();
  // the paint's own edge round it: a hair of shadow, so it sits below the colour
  for (const [i, s] of LEFT_ON.entries()) {
    const k = along(i);
    if (k >= 1) continue;
    tapeStrip(c, s, STRIPS.indexOf(s), k, 1, true);
  }
  for (const [i, s] of LEFT_ON.entries()) {
    const k = along(i);
    if (k > 0 && k < 1) flap(c, s, k, k * 0.6, true);
    // then it drops away
    const fall = seg(ft, PEEL[0] + i * each + 0.36, PEEL[0] + i * each + 0.86);
    if (fall > 0 && fall < 1) {
      const d = i % 2 ? 1 : -1;
      c.save();
      c.globalAlpha = a * (1 - seg(fall, 0.35, 1));
      c.scale(1 - 0.25 * fall, 1 - 0.25 * fall);
      c.translate(s.b[0]! + d * 60 * fall, s.b[1]! + 420 * fall * fall + 20 * fall);
      c.rotate(d * fall * 2.4);
      // a strip off its wall rolls itself up
      drop(c, 0.35, 14, 12);
      c.lineCap = "butt";
      for (const [col, w] of [["#e2b94c", WIDE * 0.72], ["rgba(255,246,206,.6)", WIDE * 0.2]] as const) {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(-34, 20);
        c.bezierCurveTo(-46, -34, 34, -46, 36, -2);
        c.bezierCurveTo(36, 26, 2, 28, 0, 6);
        c.stroke();
        noShadow(c);
      }
      c.restore();
    }
  }
  c.restore();
}

// ——— The roller ———

const COL = W / 12;
/** The columns in the order they are done: the last numeral's two are left till last. */
const ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 10, 11, 9, 8];
const [HIGH, LOW] = [44, 1176] as const;
const stroke = (i: number) => {
  const end = HOURS[i]!;
  const gap = end - (i ? HOURS[i - 1]! : end - 0.42);
  return [end - gap * 0.8, end] as const;
};
/** How far column `i` (in order) is done. */
const done = (ft: number, i: number) => E.sine(seg(ft, ...stroke(i)));

function painted(c: C, ft: number, left: number, right: number) {
  for (let i = 0; i < 12; i++) {
    const k = done(ft, i);
    if (k <= 0) continue;
    const n = ORDER[i]!;
    const [x0, x1] = [n ? n * COL : left, n < 11 ? (n + 1) * COL : right];
    const up = i % 2 === 0;
    const [y0, y1] = up ? [lerp(LOW, HIGH - 60, k), LOW + 40] : [HIGH - 60, lerp(HIGH, LOW + 40, k)];
    // its edges are a roller's: never quite straight, and always over the last one
    const r = mulberry32(n * 17 + 3);
    const pts: Pt[] = [];
    for (let y = y0; y <= y1; y += 46) pts.push([x0 - (n ? 5 + r() * 5 : 0), y]);
    pts.push([x0 - (n ? 5 : 0), y1]);
    pts.push([x1 + (n < 11 ? 5 : 0), y1]);
    for (let y = y1; y >= y0; y -= 46) pts.push([x1 + (n < 11 ? 3 + r() * 6 : 0), y]);
    pts.push([x1 + 4, y0]);
    poly(c, pts, true);
  }
}
/** A stroke is glossy while it is wet. */
function wet(c: C, ft: number) {
  additive(c, () => {
    for (let i = 0; i < 12; i++) {
      const k = done(ft, i);
      const a = k * (1 - seg(ft, HOURS[i]!, HOURS[i]! + 0.7));
      if (a <= 0) continue;
      const x = ORDER[i]! * COL;
      const up = i % 2 === 0;
      const [y0, y1] = up ? [lerp(LOW, HIGH, k), LOW] : [HIGH, lerp(HIGH, LOW, k)];
      c.fillStyle = hGrad(c, x, x + COL, [[0, rgba("#8fa6ff", 0)], [0.2, rgba("#8fa6ff", 0.34 * a)], [0.5, rgba("#8fa6ff", 0.08 * a)], [0.86, rgba("#8fa6ff", 0.26 * a)], [1, rgba("#8fa6ff", 0)]]);
      // it dries off toward the foot of the room, where the floor sinks into the night
      const whole = c.globalAlpha;
      for (let y = y0; y < y1; y += 40) {
        c.globalAlpha = whole * (1 - seg(y, 860, 1120)) * seg(y, HIGH - 40, HIGH + 120);
        c.fillRect(x, y, COL, Math.min(40, y1 - y));
      }
      c.globalAlpha = whole;
    }
  });
}
function roller(c: C, ft: number) {
  if (ft < 3.2 || ft > MIDNIGHT + 0.5) return;
  let x = COL / 2;
  let y = LOW + 160;
  let i = 0;
  while (i < 11 && ft > HOURS[i]!) i++;
  const [from] = stroke(i);
  const up = i % 2 === 0;
  const mid = (n: number) => (ORDER[n]! + 0.5) * COL;
  if (ft < from) {
    // across to the next column
    const k = i ? E.sine(seg(ft, HOURS[i - 1]!, from)) : E.out(seg(ft, 3.2, from));
    x = i ? lerp(mid(i - 1), mid(i), k) : mid(0);
    y = i ? (up ? LOW : HIGH) : lerp(LOW + 200, LOW, k);
  } else {
    x = mid(i);
    const k = done(ft, i);
    y = up ? lerp(LOW, HIGH, k) : lerp(HIGH, LOW, k);
    if (ft > MIDNIGHT) y = LOW + 260 * E.sine(seg(ft, MIDNIGHT, MIDNIGHT + 0.3));
  }
  // it fades with the foot of the room, where the words are
  c.save();
  c.globalAlpha = 1 - seg(y, 1030, 1150);
  if (c.globalAlpha > 0) {
    // the pole, down out of the room
    c.fillStyle = vGrad(c, y, 1150, [[0, "#c98e52"], [0.7, "#a86f38"], [1, rgba("#a86f38", 0)]]);
    c.fillRect(x - 6, y + 96, 12, Math.max(0, 1150 - y - 96));
    c.strokeStyle = "#b9bdc9";
    c.lineWidth = 6;
    c.lineJoin = "round";
    c.beginPath();
    poly(c, [[x + 52, y], [x + 60, y], [x + 60, y + 44], [x, y + 58], [x, y + 92]]);
    c.stroke();
    box(c, x - 10, y + 84, 20, 40, 5, "#23262f");
    drop(c, 0.5, 18, 12);
    box(c, x - 50, y - 25, 100, 50, 14, vGrad(c, y - 25, y + 25, [[0, tone(BLUE, 1.35)], [0.35, tone(BLUE, 1.08)], [1, tone(BLUE, 0.5)]]));
    noShadow(c);
    within(c, () => rr(c, x - 50, y - 25, 100, 50, 14), () => {
      const r = mulberry32(3);
      for (let j = 0; j < 110; j++) {
        c.fillStyle = r() < 0.5 ? "rgba(200,212,255,.22)" : "rgba(4,8,60,.2)";
        c.fillRect(x - 50 + r() * 100, y - 25 + ((r() * 50 + y * 0.9) % 50), 5, 2);
      }
    });
    box(c, x + 48, y - 14, 7, 28, 3, "#23262f");
  }
  c.restore();
}

export const drench: Room = {
  stars: { share: 0, to: 0 },
  prepare: () => prepareOne([() => bare(true), () => blue(true), () => blueLit(true)]),
  draw(env: RoomEnv) {
    const { c, ft, t, art } = env;
    const { left, right } = edges(env);
    const on = go(ft, MIDNIGHT, MIDNIGHT + 0.45, E.out);
    if (ft < MIDNIGHT) {
      lay(env, bare(), TALL);
      tapes(env, false);
      if (ft > stroke(0)[0]) {
        c.save();
        c.beginPath();
        painted(c, ft, left, right);
        c.clip();
        lay(env, blue(), TALL);
        tapes(env, true);
        c.restore();
      }
    } else {
      if (on < 1) lay(env, blue(), TALL);
      lay(env, blueLit(), TALL, on);
      reveal(env, yearLeft(env));
      if (on > 0 && on < 1) additive(c, () => pool(c, 540, 480, 900, 560, "#ffd9a0", 0.24 * Math.sin(on * Math.PI)));
    }
    wet(c, ft);
    roller(c, ft);
    if (on > 0) {
      const breath = 0.5 + 0.5 * Math.sin(t * 1.3);
      additive(c, () => {
        glow(c, LAMP.x, 556, 230, "#ffc27a", (0.12 + 0.05 * breath) * on);
        glow(c, 400, 740, 150, "#ffc27a", (0.12 + 0.05 * breath) * on);
      });
      motes(c, "#ffe6bc", t, [100, 980, 260, 860], 22, 0.45 * on, 13);
    }
    if (art) {
      const k = go(ft, 6.72, 7.4, E.out);
      if (k > 0) {
        c.save();
        c.globalAlpha = clamp01(k * 1.4);
        sign(env, art, 540, 420 - (1 - k) * 40, 660, 280, k, "#d6ac68");
        c.restore();
      }
    }
  },
};
