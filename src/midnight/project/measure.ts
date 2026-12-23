/**
 * 2027 mm: a designer's site visit. A bare skimmed niche, a laser level holding its cross on the
 * plaster, and a steel tape hooked on the left edge. The blade shoots across and the reading on
 * the wall runs up with it to 2026 mm; the twelve hours are twelve pencil ticks along the blade.
 * At midnight the tape creeps one more millimetre, to 2027. The laser flares, and from its line
 * the wall is finished, up and down: raw plaster becomes plum limewash and the pencil becomes
 * raised brass. The cove lights, the tape whips home, and a fluted oak console made to exactly
 * that size slides in between the cheeks; the lamp on it lights last. A studio's logo is mounted
 * where the figures were, over the dimension they leave behind.
 *
 * The room (./measureRoom.ts) and the things in it (./measureThings.ts) are textures painted
 * once; a frame lays them down and draws only lines and light.
 */
import { PILL_FROM } from "../plate.ts";
import { plate, fillPlate, plateLogo, rimPlate } from "../rooms/kit.ts";
import { E, H, HOURS, MIDNIGHT, TAU, W, additive, clamp01, edges, ground, hGrad, lerp, motes, mulberry32, poly, prepareOne, rgba, seg, vGrad, yearLeft, type LogoArt, type Room, type RoomEnv } from "./kit.ts";
import { B, BL, BR, BT, L, R, VX, VY, deep, layRoom, roomLayer, sideLayer, siteLayer } from "./measureRoom.ts";
import {
  BLADE,
  BRASS,
  CASE,
  CELL,
  CONSOLE,
  LAMP,
  LAMPLIGHT,
  LENS,
  LEVEL,
  NUM,
  PROPS,
  STAND,
  TAPE,
  TICKS,
  TOPY,
  bladeSheet,
  brassSheet,
  caseSheet,
  consoleSheet,
  cut,
  greenSpot,
  hourX,
  lampLight,
  lay,
  levelSheet,
  pencilSheet,
  propSheet,
  shadeSpot,
  tickSheet,
} from "./measureThings.ts";

type C = CanvasRenderingContext2D;
type Span = readonly [number, number];

// ——— The clock ———

/** The blade shoots out from here. */
const PULL = 0.3;
/** It reads this at first (the days of the year behind it), and this once it is across. */
const START = 365;
const OLD = 2026;
/** The last figure's wheel turns, and the tape creeps with it. */
const TURN: Span = [5.32, 5.68];
/** The finish spreads from the laser's line; then the cove, at the niche's head, comes on as it gets there. */
const WIPE: Span = [5.64, 6.14];
const COVE: Span = [6.04, 6.4];
/** The level is taken away, the blade whips home, the console slides in. */
const LEVEL_OUT: Span = [5.68, 5.92];
const SNAP: Span = [5.78, 5.98];
const SLIDE: Span = [5.92, 6.44];
/** The tape is put down on the console, then the lamp, the books and the plant. */
const HOME: Span = [6.16, 6.56];
const SET = { lamp: 6.36, books: 6.46, plant: 6.56, takes: 0.26 };
const LAMP_ON = 6.84;
/** A logo: the brass figures come off, and it is mounted. */
const OFF: Span = [6.5, 6.86];
const MOUNT: Span = [6.76, 7.46];

/** The laser's line on the wall's face; on the niche's back it lies nearer the eye's height. */
const LASER = 806;
/** The dimension's line. */
const DIM = 606;
/** The console starts this much nearer us. */
const NEAR = 1.2;
/** The tape's place on the console, and how much smaller it is that far back. */
const REST = { x: 424, y: STAND + 3 - TAPE.tall * 0.76, k: 0.76, out: 20 };

/** How far across the blade is, 0 to 1: a pull that overshoots by a hair and settles, as a heavy case does. */
function pulled(ft: number): number {
  const u = Math.max(0, ft - PULL);
  const s = 1 - Math.exp(-2 * u) * (Math.cos(1.5 * u) + (2 / 1.5) * Math.sin(1.5 * u));
  return lerp(START / OLD, 1, s);
}
/** When the blade first reaches the far side, and its steel begins to ring. */
const ARRIVED = PULL + (Math.PI - Math.atan(0.75)) / 1.5;

// ——— The reading ———

function figure(c: C, n: number, i: number, dy = 0) {
  cut(c, pencilSheet(), CELL.w * 11, n * CELL.w, 0, CELL.w, CELL.h, NUM.x + (i + 0.5) * NUM.pitch - CELL.w / 2, NUM.base - CELL.base + dy);
}

/** The reading in pencil, its figures in fixed places like a counter's; at midnight the last one turns on its wheel. */
function reading(c: C, ft: number) {
  const n = ft >= ARRIVED ? OLD : Math.min(OLD, Math.round(OLD * pulled(ft)));
  const text = String(n);
  const turning = ft > TURN[0] - 0.14;
  for (let i = 0; i < text.length; i++) {
    const at = 4 - text.length + i;
    if (turning && at === 3) continue;
    figure(c, Number(text[i]), at);
  }
  cut(c, pencilSheet(), CELL.w * 11, CELL.w * 10, 0, CELL.w, CELL.h, NUM.mm - 12, NUM.base - CELL.base);
  if (!turning) return;
  const k = seg(ft, TURN[0], TURN[1]);
  const turn = E.inOut(k) + 0.028 * Math.sin(seg(ft, TURN[1] - 0.1, TURN[1] + 0.12) * Math.PI);
  const x = NUM.x + 3 * NUM.pitch;
  const y0 = NUM.base - 184;
  const step = 206;
  const win = E.out(seg(ft, TURN[0] - 0.14, TURN[0])) * (1 - seg(ft, TURN[1] + 0.1, TURN[1] + 0.24));
  c.save();
  c.beginPath();
  c.rect(x - 6, y0, NUM.pitch + 12, 200);
  c.clip();
  c.fillStyle = rgba("#efe7dc", 0.4 * win);
  c.fillRect(x - 6, y0, NUM.pitch + 12, 200);
  figure(c, 6, 3, -turn * step);
  figure(c, 7, 3, (1 - turn) * step);
  // the wheel curves away into its window, above and below
  c.fillStyle = vGrad(c, y0, y0 + 200, [
    [0, rgba("#1a131a", 0.72 * win)],
    [0.13, rgba("#1a131a", 0.2 * win)],
    [0.34, rgba("#1a131a", 0)],
    [0.7, rgba("#1a131a", 0)],
    [0.9, rgba("#1a131a", 0.2 * win)],
    [1, rgba("#1a131a", 0.62 * win)],
  ]);
  c.fillRect(x - 6, y0, NUM.pitch + 12, 200);
  c.restore();
  c.strokeStyle = rgba("#2a2126", 0.6 * win);
  c.lineWidth = 2;
  c.strokeRect(x - 6, y0, NUM.pitch + 12, 200);
}

/** The reading in brass, and a glint that crosses it now and then. */
function brass(env: RoomEnv, a: number) {
  const { c, ft, t } = env;
  if (a <= 0) return;
  const sheet = brassSheet();
  const lift = 1 + 0.05 * E.inOut(1 - a);
  c.save();
  c.globalAlpha = a;
  c.translate(540, 480);
  c.scale(lift, lift);
  c.translate(-540, -480);
  lay(c, sheet, BRASS.x, BRASS.y, BRASS.w, BRASS.h);
  const pass = ft < 8 ? seg(ft, 6.12, 6.75) : seg((t + 1.2) % 5.5, 0, 1.6);
  if (pass > 0 && pass < 1) {
    c.globalCompositeOperation = "lighter";
    const mid = lerp(-60, BRASS.w + 60, E.sine(pass));
    for (let i = -5; i <= 5; i++) {
      const x = mid + i * 14;
      if (x < 0 || x > BRASS.w - 14) continue;
      c.globalAlpha = a * 0.42 * Math.pow(Math.cos((i / 6) * (Math.PI / 2)), 2);
      cut(c, sheet, BRASS.w, x, 0, 14, BRASS.h, BRASS.x + x, BRASS.y);
    }
  }
  c.restore();
}

/** The dimension: a line between two arrowheads and their witness lines, `brass` once the wall is done. */
function dimension(c: C, start: number, end: number, lit: boolean) {
  const line = (dx: number, dy: number, style: string | CanvasGradient) => {
    c.strokeStyle = style;
    c.fillStyle = style;
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(start + dx, DIM + dy);
    c.lineTo(end + dx, DIM + dy);
    for (const x of [start + 1.6, end - 1.6]) {
      c.moveTo(x + dx, DIM - 25 + dy);
      c.lineTo(x + dx, DIM + 25 + dy);
    }
    c.stroke();
    for (const [x, q] of [[start + 2, 1], [end - 2, -1]] as const) {
      c.beginPath();
      poly(c, [[x + dx, DIM + dy], [x + 25 * q + dx, DIM - 8 + dy], [x + 25 * q + dx, DIM + 8 + dy]], true);
      c.fill();
    }
  };
  if (!lit) return line(0, 0, "rgba(40,32,37,.9)");
  line(3, 5, "rgba(20,4,14,.5)");
  line(0, 0, hGrad(c, BL, BR, [[0, "#ffe7a8"], [0.24, "#fff0c0"], [0.6, "#e2b160"], [1, "#b98844"]]));
}

// ——— The laser ———

function laser(env: RoomEnv, across: number, up: number, flare: number) {
  const { c } = env;
  const e = edges(env);
  const x0 = Math.max(e.left, -620);
  const x1 = Math.min(e.right, W + 620);
  const beam = (path: () => void, col: (a: number) => string | CanvasGradient, a: number, grow: number) => {
    for (const [w, k] of [[30, 0.07], [11, 0.22], [2.8, 1]] as const) {
      c.strokeStyle = col(a * k);
      c.lineWidth = w * grow;
      c.beginPath();
      path();
      c.stroke();
    }
  };
  additive(c, () => {
    c.lineJoin = "round";
    if (across > 0) {
      const y = deep(LASER);
      const far = (a: number) => (x0 < 0 || x1 > W ? hGrad(c, -620, W + 620, [[0, rgba("#46ff8a", 0)], [0.3, rgba("#4dff90", a)], [0.7, rgba("#4dff90", a)], [1, rgba("#46ff8a", 0)]]) : rgba("#4dff90", a));
      beam(() => poly(c, [[x0, LASER], [L, LASER], [BL, y], [BR, y], [R, LASER], [x1, LASER]]), far, across, 1 + 2.2 * flare);
      if (flare > 0) {
        c.globalAlpha = 0.6 * flare;
        lay(c, greenSpot(), -160, y - 190, W + 320, 380);
        c.globalAlpha = 1;
      }
    }
    if (up > 0) {
      beam(() => poly(c, [[VX, Math.max(e.top, 40)], [VX, 1090]]), (a) => vGrad(c, 40, 1090, [[0, rgba("#4dff90", 0)], [0.12, rgba("#4dff90", a)], [0.92, rgba("#4dff90", a)], [1, rgba("#4dff90", a * 0.2)]]), up, 1);
      c.globalAlpha = up;
      lay(c, greenSpot(), VX - 74, deep(LASER) - 74, 148, 148);
      c.globalAlpha = 1;
    }
  });
}

/** Dust, sparkling where it drifts through the beams. */
function dust(c: C, t: number, a: number) {
  if (a <= 0) return;
  const r = mulberry32(19);
  additive(c, () => {
    for (let i = 0; i < 26; i++) {
      const flat = i % 3 > 0;
      const along = r();
      const ph = r() * TAU;
      const v = 0.5 + r() * 0.8;
      const wink = Math.pow(Math.max(0, Math.sin(t * v + ph)), 3);
      const size = 1 + r() * 1.5;
      const off = Math.cos(t * v + ph) * 7;
      if (wink < 0.02) continue;
      c.fillStyle = rgba("#ccffdf", a * wink);
      c.beginPath();
      c.arc(flat ? lerp(BL, BR, along) + 6 * Math.sin(t * 0.4 + ph) : VX + off, flat ? deep(LASER) + off : lerp(120, 930, along), size, 0, TAU);
      c.fill();
    }
  });
}

/** The front of the finish as it spreads: a last thread of laser on the edge of the new wall. */
function front(env: RoomEnv, y: number, a: number) {
  const { c } = env;
  if (a <= 0) return;
  const e = edges(env);
  const x0 = Math.max(e.left, -500);
  const x1 = Math.min(e.right, W + 500);
  additive(c, () => {
    for (const [h, col, k] of [[44, "#4dff90", 0.12], [16, "#4dff90", 0.24], [2.6, "#d8ffe6", 0.9]] as const) {
      c.fillStyle = hGrad(c, -500, W + 500, [[0, rgba(col, 0)], [0.24, rgba(col, k * a)], [0.76, rgba(col, k * a)], [1, rgba(col, 0)]]);
      c.fillRect(x0, y - h / 2, x1 - x0, h);
    }
  });
}

/** The level on its tripod: carried off towards us at midnight. */
function level(env: RoomEnv) {
  const { c, ft, t } = env;
  const k = seg(ft, LEVEL_OUT[0], LEVEL_OUT[1]);
  if (k >= 1) return;
  const q = 1 + 0.34 * k * k;
  c.save();
  c.globalAlpha = 1 - k;
  c.translate(VX, VY);
  c.scale(q, q);
  c.translate(-VX, -VY);
  lay(c, levelSheet(), LENS.x - LEVEL.x, LENS.y - LEVEL.y, LEVEL.w, LEVEL.h);
  additive(c, () => {
    const r = 46 + 2 * Math.sin(t * 5.3);
    lay(c, greenSpot(), LENS.x - r, LENS.y - r, 2 * r, 2 * r);
    c.fillStyle = "#f2fff6";
    c.beginPath();
    c.arc(LENS.x, LENS.y, 6.4, 0, TAU);
    c.fill();
  });
  c.restore();
}

// ——— The tape ———

/** The tape in its case's own units, its case's corner at (0, 0), the hook `out` to its left, the blade bent by `dy(u)` from hook (0) to case (1). */
function tape(c: C, out: number, dy: (u: number) => number) {
  const sheet = bladeSheet();
  const span = BLADE.lead + BLADE.len;
  const n = out > 60 ? 16 : 1;
  const len = out + 6;
  for (let i = 0; i < n; i++) {
    const xa = (len * i) / n;
    const w = len / n;
    const ya = dy(i / n);
    const lead = i ? 0 : BLADE.lead;
    c.save();
    c.translate(xa - out, TAPE.mouth + ya);
    c.transform(1, (dy((i + 1) / n) - ya) / w, 0, 1, 0, 0);
    cut(c, sheet, span, BLADE.lead + xa - lead, 0, w + lead + (i < n - 1 ? 0.7 : 0), BLADE.h, -lead, -BLADE.up);
    c.restore();
  }
  lay(c, caseSheet(), -CASE.pad, 8 - CASE.pad, CASE.w, CASE.h);
}

function measuring(env: RoomEnv) {
  const { c, ft } = env;
  const creep = 6 * E.back(seg(ft, TURN[0], TURN[1]));
  const across = lerp(TAPE.x, TAPE.far, pulled(ft)) + creep;
  const gone = seg(ft, SNAP[0], SNAP[1]);
  const top = TAPE.y - TAPE.mouth;
  const home = E.inOut(seg(ft, HOME[0], HOME[1]));
  if (home <= 0) {
    const out = lerp(across - TAPE.x, REST.out, Math.pow(gone, 1.7));
    // the case kicks as the hook hits it
    const kick = ft > SNAP[1] ? 9 * Math.exp(-(ft - SNAP[1]) * 15) * Math.cos((ft - SNAP[1]) * 34) : 0;
    const ring = Math.max(0, ft - ARRIVED + 0.12);
    const shake = ring > 0 ? 9 * Math.exp(-3.4 * ring) * Math.sin(ring * 26) : 0;
    const slack = 3.4 * clamp01(out / 700);
    const bend = (u: number) => (gone > 0 ? 13 * (1 - u) * (1 - u) * Math.sin(gone * 15 + u * 5) * Math.sin(gone * Math.PI) : 4 * u * (1 - u) * (slack + shake));
    const x = across + kick;
    // the blade stands off the plaster: its shade lies below it, deepest where it sags
    if (out > 40) {
      const y = TAPE.y + TAPE.h - 14;
      for (const [d, h, a] of [[0, 44, 0.42], [6, 66, 0.2]] as const) {
        c.fillStyle = vGrad(c, y, y + h + d, [[0, rgba("#140a10", a)], [0.36, rgba("#140a10", a)], [1, "rgba(20,10,16,0)"]]);
        c.beginPath();
        c.moveTo(x - out, y);
        c.lineTo(x, y);
        c.lineTo(x, y + h);
        c.quadraticCurveTo(x - out / 2, y + h + d + 6, x - out + 8, y + h - 12);
        c.closePath();
        c.fill();
      }
    }
    c.save();
    c.translate(x, top);
    tape(c, out, bend);
    c.restore();
    return;
  }
  const k = lerp(1, REST.k, home);
  const land = seg(ft, HOME[1] - 0.05, HOME[1] + 0.16);
  const x = lerp(TAPE.far + 6, REST.x, home);
  const y = lerp(top, REST.y, home * home) - 54 * Math.sin(home * Math.PI) - 5 * Math.sin(land * Math.PI) * (1 - land);
  shade(c, x + (TAPE.w * k) / 2 + 4, STAND + 4, 74, 9, 0.9 * seg(home, 0.7, 1));
  c.save();
  c.translate(x + (TAPE.w * k) / 2, y + (TAPE.tall * k) / 2);
  c.rotate(-0.16 * Math.sin(home * Math.PI));
  c.scale(k, k);
  c.translate(-TAPE.w / 2, -TAPE.tall / 2);
  tape(c, REST.out, () => 0);
  c.restore();
}

/** The hours: a pencil tick and its number each, struck as a gleam of the laser runs along the blade to it. */
function hours(c: C, ft: number) {
  const sheet = tickSheet();
  const wide = TICKS.half * 22;
  for (let i = 0; i < 11; i++) {
    const at = HOURS[i]!;
    if (ft < at) break;
    const k = E.out(seg(ft, at, at + 0.12));
    const x = hourX(i + 1);
    // struck upwards from the blade, the number last
    const h = TICKS.h * k;
    cut(c, sheet, wide, i * 2 * TICKS.half, TICKS.h - h, 2 * TICKS.half, h, x - TICKS.half, TICKS.y + TICKS.h - h);
  }
}
function gleams(c: C, ft: number) {
  if (ft < HOURS[0]! - 0.2 || ft > MIDNIGHT + 0.4) return;
  additive(c, () => {
    for (let i = 0; i < 12; i++) {
      const at = HOURS[i]!;
      const run = seg(ft, at - 0.13, at);
      const x = lerp(hourX(i), hourX(i + 1), run);
      if (run > 0 && run < 1) {
        c.globalAlpha = 0.9;
        lay(c, greenSpot(), x - 74, TAPE.y - 13, 92, 26);
      }
      const left = ft < at ? 0 : 1 - seg(ft, at, at + 0.42);
      if (left > 0) {
        c.globalAlpha = 0.75 * left * left;
        lay(c, greenSpot(), x - 44, TAPE.y - 62, 88, 88);
      }
    }
    c.globalAlpha = 1;
  });
}

// ——— The console ———

function shade(c: C, x: number, y: number, rx: number, ry: number, a: number) {
  if (a <= 0) return;
  c.save();
  c.globalAlpha *= clamp01(a);
  lay(c, shadeSpot(), x - rx, y - ry, 2 * rx, 2 * ry);
  c.restore();
}

function furniture(env: RoomEnv, glowing: number) {
  const { c, ft } = env;
  const k = seg(ft, SLIDE[0], SLIDE[1]);
  if (k <= 0) return;
  const q = lerp(NEAR, 1, E.out(k));
  c.save();
  c.globalAlpha = E.out(seg(k, 0, 0.34));
  if (q > 1.0005) {
    c.translate(VX, VY);
    c.scale(q, q);
    c.translate(-VX, -VY);
  }
  lay(c, consoleSheet(), CONSOLE.x, CONSOLE.y, CONSOLE.w, CONSOLE.h);
  // it waits for the lamp in the cove's light alone
  if (glowing < 1) {
    c.fillStyle = rgba("#140610", 0.42 * (1 - glowing));
    c.beginPath();
    poly(c, [[BL, deep(TOPY)], [BR, deep(TOPY)], [R, TOPY], [R, B], [L, B], [L, TOPY]], true);
    c.fill();
  }
  c.restore();
  if (glowing > 0) {
    additive(c, () => {
      c.globalAlpha = 0.5 * Math.min(1.1, glowing);
      // the lamp in the polished stone
      c.fillStyle = hGrad(c, LAMP.x - 130, LAMP.x + 190, [[0, "rgba(255,206,130,0)"], [0.38, "rgba(255,226,166,.9)"], [1, "rgba(255,206,130,0)"]]);
      c.fillRect(LAMP.x - 130, TOPY - 13, 320, 17);
      c.globalAlpha = 1;
    });
  }
  const sheet = propSheet();
  const put = (cell: number, x: number, at: number, rx: number, a = 1) => {
    const p = seg(ft, at, at + SET.takes);
    if (p <= 0) return;
    const down = E.out(p);
    shade(c, x + 5, STAND + 2, rx, 8, 0.9 * down * down);
    c.save();
    c.globalAlpha = a * E.out(seg(p, 0, 0.5));
    cut(c, sheet, PROPS.w, cell - PROPS.half, 0, 2 * PROPS.half, PROPS.h, x - PROPS.half, STAND - PROPS.foot - 44 * (1 - down));
    c.restore();
  };
  put(PROPS.books, 662, SET.books, 84);
  put(PROPS.plant, 806, SET.plant, 60);
  if (glowing < 1) put(PROPS.lampOff, LAMP.x, SET.lamp, 54);
  if (glowing > 0) put(PROPS.lampOn, LAMP.x, SET.lamp, 54, Math.min(1, glowing));
}

// ——— The logo ———

/** The plate shaped to a logo, as large as the wall between the cove and the dimension allows. */
const plateOf = (art: LogoArt) => (wordmark(art) ? plate(art, 172, 306, 121) : plate(art, art.crop.w / art.crop.h <= 0.75 ? 134 : 172, 306, 150));
/** A wordmark's dimension stays over the lamp. A rounder plate's is short enough to drop between the lamp and the plant, which leaves the plate more wall. */
const wordmark = (art: LogoArt) => art.crop.w / art.crop.h >= PILL_FROM;
const plateY = (art: LogoArt) => (wordmark(art) ? 464 : 493);
const dimensionY = (art: LogoArt) => (wordmark(art) ? DIM : 668);

/** The studio's logo on a plate edged in brass, brought up to the wall and mounted over the dimension. */
function mounted(env: RoomEnv, art: LogoArt) {
  const { c, ft } = env;
  const k = seg(ft, MOUNT[0], MOUNT[1]);
  if (k <= 0) return;
  const pl = plateOf(art);
  const e = E.out(k);
  const off = 1 - e;
  c.save();
  c.translate(540, plateY(art));
  c.globalAlpha = E.out(seg(k, 0, 0.2));
  // its shadow draws in under it as it nears the wall
  c.save();
  c.translate(5 + 26 * off, 13 + 46 * off);
  for (let i = 0; i < 5; i++) {
    c.save();
    const g = 1 + (0.012 + 0.02 * off) * (4 - i) * (110 / pl.hh);
    c.scale(1 + (g - 1) * (pl.hh / pl.hw), g);
    fillPlate(c, pl, rgba("#13020c", 0.15));
    c.restore();
  }
  c.restore();
  const q = lerp(1.3, 1, e);
  c.scale(q, q);
  const h = pl.hh;
  for (let i = 5; i > 0; i--) {
    c.save();
    c.translate(i * 0.5, i);
    rimPlate(c, pl, i > 3 ? "#3a1c10" : "#7c4e1c", 9);
    c.restore();
  }
  rimPlate(c, pl, vGrad(c, -h - 5, h + 5, [[0, "#fff1c4"], [0.3, "#f0c06a"], [0.62, "#a9712a"], [1, "#e6b058"]]), 9);
  fillPlate(c, pl, ground(c, art, pl.logo.y, pl.logo.h));
  // the cove above it, and the plate's own edge
  c.save();
  c.globalAlpha *= 0.9;
  fillPlate(c, pl, vGrad(c, -h, h, [[0, "rgba(255,238,206,.16)"], [0.3, "rgba(255,238,206,0)"], [0.7, "rgba(20,4,14,0)"], [1, "rgba(20,4,14,.16)"]]));
  c.restore();
  rimPlate(c, pl, "rgba(40,16,8,.5)", 1.4);
  rimPlate(c, pl, "rgba(190,136,62,.55)", 1.6, -9);
  plateLogo(c, art, pl);
  c.restore();
}

// ——— The film ———

const textures = [
  () => roomLayer("raw"),
  pencilSheet,
  bladeSheet,
  caseSheet,
  levelSheet,
  tickSheet,
  greenSpot,
  shadeSpot,
  () => roomLayer("dim"),
  () => roomLayer("lit"),
  brassSheet,
  consoleSheet,
  propSheet,
  lampLight,
];
/** A screen wider than the frame sees the wall run on past it. */
const wide = () => typeof window !== "undefined" && window.innerWidth * H > window.innerHeight * W;

export const measure: Room = {
  stars: { share: 0, to: 0 },
  prepare: () => prepareOne([siteLayer, ...textures, ...(wide() ? [sideLayer] : [])]),
  draw(env) {
    const { c, ft, t } = env;
    // all made before the first frame, and kept: none is painted mid-film
    for (const make of textures) make();

    const wipe = E.sine(seg(ft, WIPE[0], WIPE[1]));
    const y = deep(LASER);
    const up = ft < WIPE[0] ? y : lerp(y, -280, wipe);
    const down = ft < WIPE[0] ? y : lerp(y, 1160, wipe);
    const cove = E.out(seg(ft, COVE[0], COVE[1]));
    const on = E.back(seg(ft, LAMP_ON, LAMP_ON + 0.3));
    const breath = on * (1 + 0.05 * Math.sin(t * 1.7) + 0.03 * Math.sin(t * 0.83 + 1));
    const across = clamp01(pulled(ft));

    // the site, and the pencil on it
    if (wipe < 1) {
      layRoom(env, "raw");
      c.save();
      c.beginPath();
      c.rect(0, 200, W, Math.max(1, up - 200));
      c.clip();
      dimension(c, BL, Math.min(BR, lerp(TAPE.x, TAPE.far, across) + 12 * across), false);
      hours(c, ft);
      reading(c, ft);
      c.restore();
    }
    // the finished wall, spreading from the laser's line, and the light coming on
    if (ft > WIPE[0]) {
      if (cove < 1) layRoom(env, "dim", 1, up, down);
      layRoom(env, "lit", cove, up, down);
      additive(c, () => {
        c.globalAlpha = Math.max(0, breath);
        if (breath > 0) lay(c, lampLight(), LAMPLIGHT.x, LAMPLIGHT.y, LAMPLIGHT.w, LAMPLIGHT.h);
        c.globalAlpha = 1;
      });
      c.save();
      if (wipe < 1) {
        c.beginPath();
        c.rect(0, Math.max(200, up), W, y - Math.max(200, up));
        c.clip();
      }
      // with a logo, the plate is what is measured now
      const q = env.art ? E.inOut(seg(ft, MOUNT[0], MOUNT[1])) : 0;
      const half = lerp((BR - BL) / 2, env.art ? plateOf(env.art).hw + 5 : 0, q);
      c.save();
      c.translate(0, env.art ? (dimensionY(env.art) - DIM) * E.inOut(seg(q, 0.72, 1)) : 0);
      dimension(c, VX - half, VX + half, true);
      c.restore();
      brass(env, yearLeft(env, OFF[0], OFF[1]));
      c.restore();
    }

    // the laser: steady while we measure, one flare at midnight, then a thread left on the wall
    const flare = seg(ft, MIDNIGHT - 0.03, MIDNIGHT + 0.05) * (1 - E.out(seg(ft, MIDNIGHT + 0.05, MIDNIGHT + 0.55)));
    const held = 1 - E.inOut(seg(ft, MIDNIGHT + 0.1, MIDNIGHT + 0.7));
    const hum = 0.95 + 0.05 * Math.sin(t * 7.1);
    laser(env, lerp(0.24 - 0.1 * seg(ft, 7, 9), 1, held) * hum, (1 - seg(ft, LEVEL_OUT[0], LEVEL_OUT[1] - 0.08)) * hum, flare);
    if (wipe > 0 && wipe < 1) {
      const a = 1 - seg(ft, WIPE[1] - 0.14, WIPE[1]);
      front(env, up, a);
      front(env, down, a);
    }
    dust(c, t, 0.9 * held);
    gleams(c, ft);

    // dust in the cove's light, behind the logo so none of it lies on the plate
    if (cove > 0) motes(c, "#ffdcae", t, [BL + 20, BR - 20, BT + 10, 640], 12, 0.42 * cove, 9);
    if (env.art) mounted(env, env.art);
    furniture(env, clamp01(on));
    measuring(env);
    level(env);
  },
};

