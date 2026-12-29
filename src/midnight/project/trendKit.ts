/**
 * What the four trend films are furnished with (Six, Seven; A Year in Rooms; Colour Drench; Mix &
 * Match): walls, floors, furniture, lamps, plants and prints, all seen square on and painted in even
 * light. A film paints them once into cached textures (./kit.ts, `layer`), then `relight` multiplies
 * the light that falls on them. Nothing here knows the time. A piece stands at (x, y): its middle,
 * and the floor it stands on. Everything is seeded, never Math.random.
 */
import { E, FONT_DISPLAY, TAU, W, additive, clamp01, css, drawArt, edges, glow, ground, hGrad, lerp, logoBox, mix, mulberry32, noShadow, poly, pool, rgba, rr, shadow, vGrad, type Colour, type LogoArt, type Pt, type Rgb, type RoomEnv } from "./kit.ts";

export type C = CanvasRenderingContext2D;
export type Fill = string | CanvasGradient | CanvasPattern;

/** A colour in shade (k under 1) or caught by the light (over 1). */
export const tone = (c: Colour, k: number) => hex(k <= 1 ? mix(c, "#150b10", 1 - k) : mix(c, "#fff4e0", Math.min(1, k - 1)));
/** "#rrggbb", so a tone can be toned again. */
const hex = ([r, g, b]: Rgb) => `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;

/** Canvas pixels per unit just now: shadows ignore the transform. */
export function px(c: C) {
  const m = c.getTransform();
  return Math.hypot(m.a, m.b);
}
export function drop(c: C, a = 0.4, blur = 18, dy = 10, dx = 0) {
  shadow(c, `rgba(18,8,10,${a})`, blur, dx, dy, px(c));
}

export function box(c: C, x: number, y: number, w: number, h: number, r: number, fill: Fill) {
  if (w <= 0 || h <= 0) return;
  c.beginPath();
  rr(c, x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}
export function shape(c: C, pts: ReadonlyArray<Pt>, fill: Fill) {
  c.beginPath();
  poly(c, pts, true);
  c.fillStyle = fill;
  c.fill();
}
export function oval(c: C, x: number, y: number, rx: number, ry: number, fill: Fill, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}
export function line(c: C, pts: ReadonlyArray<Pt>, style: Fill, w: number) {
  c.beginPath();
  poly(c, pts);
  c.strokeStyle = style;
  c.lineWidth = w;
  c.stroke();
}
export function within(c: C, trace: () => void, paint: () => void) {
  c.save();
  c.beginPath();
  trace();
  c.clip();
  paint();
  c.restore();
}
/** The soft dark where a piece meets the floor. */
export const foot = (c: C, x: number, y: number, rx: number, ry = rx * 0.1, a = 0.5) => pool(c, x, y, rx, ry, "#0c0508", a);

/** A metal's brushed gradient across a box. */
export function metal(c: C, x0: number, y0: number, x1: number, y1: number, col: Colour = "#cf9d52") {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [o, k] of [[0, 1.35], [0.25, 0.95], [0.48, 1.45], [0.7, 0.72], [1, 1.1]] as const) g.addColorStop(o, tone(col, k));
  return g;
}

// ——— Light ———

export interface Light {
  ambient: Colour;
  pools: ReadonlyArray<readonly [x: number, y: number, rx: number, ry: number, colour: Colour, a: number]>;
}
/** Multiplies what is painted in a w × h texture by the light that falls on it. */
export function relight(c: C, w: number, h: number, light: Light) {
  const m = document.createElement("canvas");
  m.width = Math.ceil(w / 4);
  m.height = Math.ceil(h / 4);
  const q = m.getContext("2d", { willReadFrequently: true });
  if (!q) return;
  q.scale(m.width / w, m.height / h);
  q.fillStyle = css(light.ambient);
  q.fillRect(0, 0, w, h);
  q.globalCompositeOperation = "lighter";
  for (const [x, y, rx, ry, col, a] of light.pools) pool(q, x, y, rx, ry, col, a);
  c.save();
  c.globalCompositeOperation = "multiply";
  c.imageSmoothingQuality = "high";
  c.drawImage(m, 0, 0, w, h);
  c.restore();
}
/** Takes the foot of a texture down into the film's night. */
export function melt(c: C, w: number, y0: number, y1: number) {
  c.save();
  c.globalCompositeOperation = "destination-out";
  c.fillStyle = vGrad(c, y0, y1, [[0, "rgba(0,0,0,0)"], [0.5, "rgba(0,0,0,.42)"], [1, "#000"]]);
  c.fillRect(0, y0, w, 2000);
  c.restore();
}

// ——— Walls ———

/** Limewash: broad cloudy strokes. */
export function limewash(c: C, x: number, y: number, w: number, h: number, col: Colour, seed = 3, k = 1) {
  c.fillStyle = css(col);
  c.fillRect(x, y, w, h);
  const r = mulberry32(seed);
  within(c, () => c.rect(x, y, w, h), () => {
    // clouds with no edge, then the brush's crossing strokes
    for (let i = 0; i < 90 * k; i++) {
      const rx = 60 + r() * 190;
      pool(c, x + r() * w, y + r() * h, rx, rx * (0.4 + r() * 0.5), r() < 0.5 ? tone(col, 1.4) : tone(col, 0.55), 0.07 + r() * 0.1);
    }
    c.lineCap = "round";
    for (let i = 0; i < 420 * k; i++) {
      const [a, b, L, d] = [x + r() * w, y + r() * h, 30 + r() * 70, r() < 0.5 ? 0.8 : -0.8];
      line(c, [[a, b], [a + L * d, b + L * 0.7]], rgba(r() < 0.55 ? tone(col, 1.45) : tone(col, 0.6), 0.02 + r() * 0.035), 5 + r() * 16);
    }
    c.lineCap = "butt";
  });
}
/** Classic moulding: a raised frame on the wall. */
export function moulding(c: C, x: number, y: number, w: number, h: number, col: Colour) {
  for (const [d, k, lw] of [[0, 0.72, 3], [3, 1.25, 2.4], [9, 0.8, 2], [12, 1.16, 1.6]] as const) {
    c.beginPath();
    c.rect(x + d, y + d, w - 2 * d, h - 2 * d);
    c.strokeStyle = tone(col, k);
    c.lineWidth = lw;
    c.stroke();
  }
}
/** Upright flutes, each a half-round. */
export function flutes(c: C, x: number, y: number, w: number, h: number, col: Colour, pitch = 22) {
  const n = Math.round(w / pitch);
  const p = w / n;
  for (let i = 0; i < n; i++) {
    c.fillStyle = hGrad(c, x + i * p, x + (i + 1) * p, [[0, tone(col, 0.58)], [0.18, tone(col, 0.92)], [0.42, tone(col, 1.17)], [0.72, tone(col, 0.92)], [1, tone(col, 0.52)]]);
    c.fillRect(x + i * p, y, p + 0.6, h);
  }
}
/** Glazed tiles, stacked. */
export function tiling(c: C, x: number, y: number, w: number, h: number, col: Colour, tw: number, th: number, seed = 5, grout: Colour = tone(col, 0.66), second?: Colour) {
  const r = mulberry32(seed);
  c.fillStyle = css(grout);
  c.fillRect(x, y, w, h);
  within(c, () => c.rect(x, y, w, h), () => {
    for (let j = 0; j * th < h; j++) {
      for (let i = 0; i * tw < w; i++) {
        const base = second && (i + j) % 2 ? second : col;
        const [a, b, d, e] = [x + i * tw + 1, y + j * th + 1, tw - 2, th - 2];
        c.fillStyle = tone(base, 0.88 + r() * 0.26);
        c.fillRect(a, b, d, e);
        c.fillStyle = "rgba(255,255,255,.2)";
        c.fillRect(a, b, d, 1.5);
        if (r() < 0.4) c.fillRect(a + 3, b + 4, 2.5, e * 0.5);
      }
    }
  });
}
/** A skirting board along the foot of a wall. */
export function skirting(c: C, x: number, y: number, w: number, h: number, col: Colour) {
  c.fillStyle = vGrad(c, y - h, y, [[0, tone(col, 1.35)], [0.12, tone(col, 1.08)], [0.2, tone(col, 0.8)], [0.27, tone(col, 1.02)], [1, tone(col, 0.86)]]);
  c.fillRect(x, y - h, w, h);
  c.fillStyle = "rgba(10,4,6,.45)";
  c.fillRect(x, y - 2, w, 3);
}

// ——— Floors, in perspective from the wall's foot ———

/** Boards running away from us, from y0 (the wall) down to y1. */
export function boards(c: C, x0: number, x1: number, y0: number, y1: number, col: Colour, seed = 8, vx = 540, wide = 92) {
  const r = mulberry32(seed);
  const vy = y0 - 420;
  const at = (x: number, y: number) => vx + ((x - vx) * (y - vy)) / (y0 - vy);
  c.fillStyle = css(col);
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  within(c, () => c.rect(x0, y0, x1 - x0, y1 - y0), () => {
    for (let x = vx - Math.ceil((vx - x0) / wide + 1) * wide; x < x1 + wide; x += wide) {
      shape(c, [[at(x, y0), y0], [at(x + wide, y0), y0], [at(x + wide, y1), y1], [at(x, y1), y1]], tone(col, 0.84 + r() * 0.34));
      for (let i = 0; i < 9; i++) {
        const u = x + r() * wide;
        line(c, [[at(u, y0), y0], [at(u + (r() - 0.5) * 8, y1), y1]], r() < 0.6 ? rgba("#2a1206", 0.05 + r() * 0.16) : rgba("#ffe6c0", 0.04 + r() * 0.1), 0.6 + r() * 1.6);
      }
      line(c, [[at(x, y0), y0], [at(x, y1), y1]], "rgba(20,8,4,.5)", 1.8);
      const jy = lerp(y0, y1, r() * r());
      line(c, [[at(x, jy), jy], [at(x + wide, jy), jy]], "rgba(20,8,4,.42)", 1.6);
    }
  });
}
/** Two-colour squares in perspective. */
export function checks(c: C, x0: number, x1: number, y0: number, y1: number, a: Colour, b: Colour, wide = 118, vx = 540) {
  const vy = y0 - 420;
  const at = (x: number, y: number) => vx + ((x - vx) * (y - vy)) / (y0 - vy);
  const rows = [0, 0.13, 0.28, 0.46, 0.68, 0.95, 1.28].map((k) => y0 + k * 190);
  c.fillStyle = css(b);
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  within(c, () => c.rect(x0, y0, x1 - x0, y1 - y0), () => {
    for (let j = 0; j < rows.length - 1; j++) {
      const [ya, yb] = [rows[j]!, rows[j + 1]!];
      for (let i = -8; i < 9; i++) {
        const x = vx + (i - 0.5) * wide;
        const k = 0.92 + ((i * 7 + j * 13 + 90) % 5) * 0.035;
        shape(c, [[at(x, ya), ya], [at(x + wide, ya), ya], [at(x + wide, yb), yb], [at(x, yb), yb]], tone((i + j) & 1 ? a : b, k));
      }
    }
    c.fillStyle = vGrad(c, y0, y1, [[0, "rgba(255,240,220,.16)"], [0.5, "rgba(255,240,220,0)"]]);
    c.fillRect(x0, y0, x1 - x0, y1 - y0);
  });
}
/** A rug lying on the floor: a trapezium with a border and bands, or an oval. */
export function rug(c: C, x: number, y: number, w: number, h: number, cols: readonly [Colour, Colour, Colour], kind: "bands" | "round" | "border" | "check" | "wave" = "border", seed = 4) {
  const lean = h * 0.9;
  const at = (u: number, v: number): Pt => [x + (u - 0.5) * (w - 2 * lean * (1 - v)), y - h + v * h];
  const quad = (u0: number, u1: number, v0: number, v1: number, f: Fill) => shape(c, [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], f);
  pool(c, x, y - h * 0.4, w * 0.56, h * 0.78, "#0c0508", 0.34);
  if (kind === "round" || kind === "wave") {
    oval(c, x, y - h / 2, w / 2, h / 2, css(cols[0]));
    within(c, () => c.ellipse(x, y - h / 2, w / 2, h / 2, 0, 0, TAU), () => {
      if (kind === "wave") {
        for (let i = 0; i < 7; i++) {
          c.beginPath();
          for (let u = 0; u <= 1.001; u += 0.02) c.lineTo(x + (u - 0.5) * w, y - h + (i / 6) * h + Math.sin(u * 15 + i) * h * 0.06);
          c.strokeStyle = css(cols[1 + (i % 2)]!);
          c.lineWidth = h * 0.07;
          c.stroke();
        }
      } else {
        for (const [k, i] of [[0.86, 1], [0.8, 0], [0.5, 2], [0.42, 0]] as const) oval(c, x, y - h / 2, (w / 2) * k, (h / 2) * k, css(cols[i]!));
      }
    });
  } else {
    quad(0, 1, 0, 1, css(cols[0]));
    if (kind === "bands") for (let i = 0; i < 9; i++) quad(i / 9, (i + 0.5) / 9, 0, 1, css(cols[1 + (i % 2)]!));
    if (kind === "check") for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) quad(i / 12, (i + 1) / 12, j / 4, (j + 1) / 4, css(cols[1]));
    if (kind === "border") {
      quad(0.03, 0.97, 0.09, 0.91, css(cols[1]));
      quad(0.05, 0.95, 0.15, 0.85, css(cols[0]));
      for (let i = 0; i < 11; i++) {
        const u = 0.1 + (i * 0.8) / 10;
        shape(c, [at(u, 0.28), at(u + 0.032, 0.5), at(u, 0.72), at(u - 0.032, 0.5)], css(cols[i % 2 ? 1 : 2]));
      }
    }
    // the fringe
    for (let i = 0; i <= 40; i++) for (const e of [0, 1]) {
      const [ax, ay] = at(e, i / 40) as [number, number];
      line(c, [[ax, ay], [ax + (e ? 9 : -9), ay + 2]], tone(cols[0], 1.2), 1.4);
    }
  }
  // its pile
  const r = mulberry32(seed);
  within(c, () => (kind === "round" || kind === "wave" ? c.ellipse(x, y - h / 2, w / 2, h / 2, 0, 0, TAU) : poly(c, [at(0, 0), at(1, 0), at(1, 1), at(0, 1)], true)), () => {
    for (let i = 0; i < w * 1.3; i++) {
      c.fillStyle = r() < 0.5 ? "rgba(255,250,235,.12)" : "rgba(20,8,6,.13)";
      c.fillRect(x + (r() - 0.5) * w, y - r() * h, 2 + r() * 5, 1.2);
    }
  });
}

// ——— Upholstery ———

/** A stuffed form: lit from above, turning away at its edges, with a woven face. */
export function stuffed(c: C, x: number, y: number, w: number, h: number, r: number, col: Colour, k = 1, seed = 1) {
  box(c, x, y, w, h, r, vGrad(c, y, y + h, [[0, tone(col, 1.2 * k)], [0.22, tone(col, 1.04 * k)], [0.7, tone(col, 0.88 * k)], [1, tone(col, 0.62 * k)]]));
  within(c, () => rr(c, x, y, w, h, r), () => {
    c.fillStyle = hGrad(c, x, x + w, [[0, "rgba(16,6,10,.34)"], [Math.min(0.16, 26 / w), "rgba(16,6,10,0)"], [1 - Math.min(0.16, 26 / w), "rgba(16,6,10,0)"], [1, "rgba(16,6,10,.4)"]]);
    c.fillRect(x, y, w, h);
    const q = mulberry32(seed * 97 + Math.round(w));
    for (let i = 0; i < (w * h) / 90; i++) {
      c.fillStyle = q() < 0.5 ? "rgba(255,248,232,.09)" : "rgba(20,6,10,.1)";
      c.fillRect(x + q() * w, y + q() * h, 1 + q() * 3.4, 1.1);
    }
  });
  c.beginPath();
  c.moveTo(x + r, y + 1.2);
  c.lineTo(x + w - r, y + 1.2);
  c.strokeStyle = "rgba(255,246,226,.35)";
  c.lineWidth = 2;
  c.stroke();
}

export type Pattern = "plain" | "stripe" | "block" | "check" | "ikat" | "dot";
/** A scatter cushion standing at an angle, with its corners pulled out. */
export function cushion(c: C, x: number, y: number, s: number, rot: number, col: Colour, pat: Pattern = "plain", second: Colour = "#f3e4c8") {
  c.save();
  c.translate(x, y - s * 0.46);
  c.rotate(rot);
  const h = s / 2;
  const trace = () => {
    c.moveTo(-h, -h);
    c.quadraticCurveTo(0, -h * 0.86, h, -h);
    c.quadraticCurveTo(h * 0.86, 0, h, h);
    c.quadraticCurveTo(0, h * 0.9, -h, h);
    c.quadraticCurveTo(-h * 0.86, 0, -h, -h);
    c.closePath();
  };
  c.beginPath();
  trace();
  drop(c, 0.42, 12, 6);
  c.fillStyle = css(col);
  c.fill();
  noShadow(c);
  within(c, trace, () => {
    c.fillStyle = css(second);
    c.strokeStyle = css(second);
    if (pat === "stripe") for (let i = -4; i < 5; i++) c.fillRect(i * s * 0.13, -h, s * 0.045, s);
    if (pat === "check") for (let i = -4; i < 4; i++) for (let j = -4; j < 4; j++) if ((i + j) & 1) c.fillRect(i * s * 0.13, j * s * 0.13, s * 0.13, s * 0.13);
    if (pat === "dot") for (let i = -3; i < 4; i++) for (let j = -3; j < 4; j++) oval(c, (i + (j & 1) / 2) * s * 0.17, j * s * 0.16, s * 0.035, s * 0.035, css(second));
    if (pat === "block") for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) for (let a = 0; a < 6; a++) oval(c, i * s * 0.23 + Math.cos((a * TAU) / 6) * s * 0.055, j * s * 0.23 + Math.sin((a * TAU) / 6) * s * 0.055, s * 0.034, s * 0.018, css(second), (a * TAU) / 6);
    if (pat === "ikat") for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) shape(c, [[i * s * 0.26, j * s * 0.26 - s * 0.11], [i * s * 0.26 + s * 0.09, j * s * 0.26], [i * s * 0.26, j * s * 0.26 + s * 0.11], [i * s * 0.26 - s * 0.09, j * s * 0.26]], css(second));
    const g = c.createRadialGradient(-h * 0.25, -h * 0.4, s * 0.05, 0, 0, s * 0.78);
    g.addColorStop(0, "rgba(255,250,236,.24)");
    g.addColorStop(0.45, "rgba(255,250,236,0)");
    g.addColorStop(1, "rgba(18,6,10,.55)");
    c.fillStyle = g;
    c.fillRect(-h, -h, s, s);
  });
  c.restore();
}

export interface SofaStyle {
  col: Colour;
  /** Low and rounded, square with thin arms, scalloped channels, or cane sides in a timber frame. */
  form: "curve" | "track" | "channel" | "cane" | "pop";
  wood?: Colour;
  cushions?: ReadonlyArray<readonly [k: number, col: Colour, pat: Pattern, second?: Colour]>;
}
/** A sofa `w` wide standing at y: about 0.38 of its width tall. */
export function sofa(c: C, x: number, y: number, w: number, o: SofaStyle) {
  const h = w * 0.37;
  const l = x - w / 2;
  const wood = o.wood ?? "#7b4a2a";
  const leg = h * 0.15;
  const seat = y - leg - h * 0.27;
  foot(c, x, y - 2, w * 0.56, 24, 0.62);
  if (o.form === "cane") {
    // a teak frame, cane at its sides, loose cushions in it
    for (const k of [0.02, 0.965]) box(c, l + w * k, y - h * 0.72, w * 0.02, h * 0.72, 2, hGrad(c, l + w * k, l + w * (k + 0.02), [[0, tone(wood, 1.2)], [1, tone(wood, 0.7)]]));
    box(c, l + w * 0.03, y - h * 0.95, w * 0.94, h * 0.07, 4, vGrad(c, y - h * 0.95, y - h * 0.88, [[0, tone(wood, 1.35)], [1, tone(wood, 0.8)]]));
    cane(c, l + w * 0.05, y - h * 0.88, w * 0.9, h * 0.5);
    box(c, l, y - h * 0.62, w * 0.1, h * 0.055, 4, tone(wood, 1.15));
    box(c, l + w * 0.9, y - h * 0.62, w * 0.1, h * 0.055, 4, tone(wood, 1.15));
    box(c, l + w * 0.03, y - leg - h * 0.1, w * 0.94, h * 0.08, 3, vGrad(c, y - leg - h * 0.1, y - leg, [[0, tone(wood, 1.2)], [1, tone(wood, 0.65)]]));
    for (const i of [0, 1]) stuffed(c, l + w * (0.075 + i * 0.427), y - h * 0.84, w * 0.42, h * 0.5, 16, o.col, 0.95, 3 + i);
    for (const i of [0, 1]) stuffed(c, l + w * (0.055 + i * 0.447), y - leg - h * 0.31, w * 0.443, h * 0.23, 12, o.col, 1.06, 6 + i);
  } else {
    const round = o.form === "curve" || o.form === "channel" || o.form === "pop";
    const armW = w * (round ? 0.13 : 0.075);
    const armH = h * (round ? 0.62 : 0.66);
    const lc = o.form === "channel" || o.form === "track" ? metal(c, l, y - leg, l + 40, y, "#cf9d52") : tone(wood, 0.95);
    if (o.form === "pop") for (const k of [0.1, 0.9]) oval(c, l + w * k, y - leg * 0.62, leg * 0.66, leg * 0.66, css(wood));
    else for (const k of [0.09, 0.9]) shape(c, [[l + w * k - 7, y - leg - 3], [l + w * k + 7, y - leg - 3], [l + w * k + 4, y], [l + w * k - 4, y]], lc);
    // the back
    if (o.form === "channel") {
      const n = 11;
      const cw = (w * 0.9) / n;
      for (let i = 0; i < n; i++) {
        const lift = Math.sin(((i + 0.5) / n) * Math.PI) * h * 0.16;
        stuffed(c, l + w * 0.05 + i * cw, y - h * 0.86 - lift, cw + 1, h * 0.7 + lift, cw * 0.46, o.col, 0.92, 20 + i);
      }
    } else if (o.form === "curve") {
      stuffed(c, l + w * 0.03, y - h, w * 0.94, h * 0.82, h * 0.36, o.col, 0.9, 2);
    } else {
      stuffed(c, l + w * 0.02, y - h * 0.94, w * 0.96, h * 0.75, 16, o.col, 0.84, 2);
      const n = o.form === "pop" ? 3 : 2;
      for (let i = 0; i < n; i++) stuffed(c, l + armW + (i * (w - 2 * armW)) / n + 2, y - h * 0.9, (w - 2 * armW) / n - 4, h * 0.6, 20, o.col, 0.98, 5 + i);
    }
    // the seat, in two or three cushions
    const n = o.form === "curve" ? 1 : o.form === "pop" ? 3 : 2;
    box(c, l + armW * 0.6, seat + h * 0.12, w - armW * 1.2, h * 0.16, 10, vGrad(c, seat, seat + h * 0.28, [[0, tone(o.col, 0.72)], [1, tone(o.col, 0.45)]]));
    for (let i = 0; i < n; i++) stuffed(c, l + armW * 0.8 + (i * (w - armW * 1.6)) / n + 1, seat - h * 0.04, (w - armW * 1.6) / n - 2, h * 0.2, o.form === "curve" ? 22 : 12, o.col, 1.12, 11 + i);
    // the arms, nearer us
    for (const k of [0, 1]) stuffed(c, k ? l + w - armW : l, y - leg - armH, armW, armH, round ? armW * 0.48 : 9, o.col, 1.02, 31 + k);
    if (o.form === "track") for (const k of [0, 1]) line(c, [[(k ? l + w - armW : l) + 6, y - leg - armH + 7], [(k ? l + w - armW : l) + armW - 6, y - leg - armH + 7]], tone(o.col, 0.7), 1.6);
  }
  for (const [i, [k, col, pat, second]] of (o.cushions ?? []).entries()) cushion(c, l + w * k, seat + h * 0.0, h * (0.5 - (i % 2) * 0.06), (k < 0.5 ? -1 : 1) * (0.1 + (i % 3) * 0.05), col, pat, second);
}

/** Woven cane: a fine lattice you can see through. */
export function cane(c: C, x: number, y: number, w: number, h: number, col: Colour = "#dbb27a", p = 9) {
  c.fillStyle = "rgba(40,20,8,.3)";
  c.fillRect(x, y, w, h);
  within(c, () => c.rect(x, y, w, h), () => {
    for (const [d, a, lw] of [[0, 0.95, 1.5], [1, 0.75, 1.1]] as const) {
      c.strokeStyle = rgba(tone(col, d ? 0.86 : 1.12), a);
      c.lineWidth = lw;
      c.beginPath();
      if (d) {
        for (let i = -h; i < w + h; i += p) {
          c.moveTo(x + i, y);
          c.lineTo(x + i + h, y + h);
          c.moveTo(x + i, y);
          c.lineTo(x + i - h, y + h);
        }
      } else {
        for (let i = 0; i <= w; i += p) c.rect(x + i, y - 2, 0.01, h + 4);
        for (let i = 0; i <= h; i += p) c.rect(x - 2, y + i, w + 4, 0.01);
      }
      c.stroke();
    }
  });
}

/** A round, low armchair. */
export function armchair(c: C, x: number, y: number, w: number, col: Colour, wood: Colour = "#7b4a2a") {
  const h = w * 0.86;
  foot(c, x, y - 2, w * 0.62, 18, 0.6);
  for (const k of [-0.32, 0.32]) shape(c, [[x + w * k - 6, y - h * 0.16], [x + w * k + 6, y - h * 0.16], [x + w * k * 1.12 + 3, y], [x + w * k * 1.12 - 3, y]], tone(wood, 0.95));
  stuffed(c, x - w * 0.43, y - h, w * 0.86, h * 0.8, w * 0.36, col, 0.88, 3);
  stuffed(c, x - w * 0.34, y - h * 0.5, w * 0.68, h * 0.24, 18, col, 1.14, 4);
  box(c, x - w * 0.4, y - h * 0.32, w * 0.8, h * 0.18, 16, vGrad(c, y - h * 0.32, y - h * 0.14, [[0, tone(col, 0.86)], [1, tone(col, 0.5)]]));
  for (const k of [-1, 1]) stuffed(c, x + (k < 0 ? -w * 0.5 : w * 0.3), y - h * 0.62, w * 0.2, h * 0.5, w * 0.1, col, 1.04, 7 + k);
}

/** The Chandigarh chair from its side: teak in a V, cane seat and back. `d` 1 faces right. */
export function chandigarh(c: C, x: number, y: number, s: number, d: 1 | -1, wood: Colour = "#8a4f2a") {
  c.save();
  c.translate(x, y);
  c.scale(d * s, s);
  foot(c, 0, -2, 74, 12, 0.55);
  c.lineCap = "round";
  c.lineJoin = "round";
  const stick = (pts: Pt[], w: number, k: number) => {
    line(c, pts, tone(wood, k * 0.6), w + 2);
    line(c, pts, tone(wood, k), w);
    line(c, pts.map(([a, b]) => [a! - 1.5, b! - 1.5] as Pt), rgba("#ffd9a8", 0.3), w * 0.24);
  };
  stick([[4, -92], [-34, -4]], 9, 0.72); // the far leg pair
  stick([[4, -92], [42, -4]], 9, 0.72);
  stick([[-38, -104], [-66, -206]], 9, 1); // the back's post
  c.save();
  c.translate(-44, -112);
  c.rotate(-0.27);
  cane(c, -5, -92, 11, 78);
  c.restore();
  stick([[-46, -98], [50, -106]], 13, 1.02); // the seat rail
  c.fillStyle = tone("#dbb27a", 1.05);
  shape(c, [[-42, -106], [48, -114], [50, -109], [-42, -100]], tone("#e2bd88", 1.02));
  stick([[-58, -152], [42, -156]], 10, 1.1); // the arm
  stick([[-2, -152], [-44, 0]], 11, 1); // the V
  stick([[2, -152], [48, 0]], 11, 1);
  c.restore();
}
/** The same chair from the front or back: a cane panel in a teak frame, seen over a table. */
export function chairBack(c: C, x: number, y: number, w: number, h: number, wood: Colour = "#8a4f2a") {
  drop(c, 0.5, 14, 8);
  box(c, x - w / 2, y - h, w, h * 0.62, 7, tone(wood, 0.95));
  noShadow(c);
  box(c, x - w / 2 + 2, y - h + 2, w - 4, 4, 3, tone(wood, 1.3));
  within(c, () => rr(c, x - w / 2 + 10, y - h + 11, w - 20, h * 0.62 - 22, 4), () => {
    c.fillStyle = "#3a2416";
    c.fillRect(x - w, y - h, 2 * w, h);
    cane(c, x - w / 2 + 10, y - h + 11, w - 20, h * 0.62 - 22, "#dbb27a", 8);
  });
  for (const k of [-1, 1]) box(c, x + k * (w / 2 - 6) - 5, y - h * 0.4, 10, h * 0.4, 2, tone(wood, 0.82));
}

// ——— Lamps (each says where its light is) ———

export type PendantKind = "paper" | "deco" | "cane" | "pop" | "dome" | "globe";
/** A pendant hung from `top`, its shade's middle at y, about `r` in radius. */
export function pendant(c: C, x: number, top: number, y: number, r: number, kind: PendantKind, on: number, col: Colour = "#cf9d52") {
  line(c, [[x, top], [x, y]], "rgba(30,18,14,.9)", 3);
  line(c, [[x - 0.8, top], [x - 0.8, y]], "rgba(255,226,180,.35)", 1);
  box(c, x - 20, top, 40, 8, 3, metal(c, x - 20, 0, x + 20, 0, col));
  const hot = (a: Colour, b: Colour) => css(mix(a, b, on));
  if (kind === "paper") {
    // washi over hoops
    oval(c, x, y, r, r * 0.8, vGrad(c, y - r * 0.8, y + r * 0.8, [[0, hot("#b9ab98", "#ffe3b4")], [0.55, hot("#d8cbb8", "#fff3d6")], [1, hot("#a4967f", "#ffcf8f")]]));
    within(c, () => c.ellipse(x, y, r, r * 0.8, 0, 0, TAU), () => {
      for (let i = -6; i < 7; i++) {
        c.beginPath();
        c.ellipse(x, y + i * r * 0.125, r * Math.sqrt(Math.max(0, 1 - (i / 6.6) ** 2)), 5, 0, 0, Math.PI);
        c.strokeStyle = rgba("#7a5a38", 0.32);
        c.lineWidth = 1.6;
        c.stroke();
      }
    });
    box(c, x - 14, y - r * 0.84, 28, 8, 2, "#4a3626");
  }
  if (kind === "deco") {
    // three tiers of glass rods in brass rings
    for (const [i, k] of [1, 0.72, 0.42].entries()) {
      const yy = y - r * 0.55 + i * r * 0.46;
      const n = Math.round(24 * k);
      for (let j = 0; j < n; j++) {
        const w = (2 * r * k) / n;
        c.fillStyle = hGrad(c, x - r * k + j * w, x - r * k + (j + 1) * w, [[0, hot("#77706a", "#ffce86")], [0.4, hot("#d8d2c8", "#fffbe8")], [1, hot("#6b645e", "#f2b25e")]]);
        c.fillRect(x - r * k + j * w, yy, w - 1, r * 0.46);
      }
      box(c, x - r * k - 4, yy - 7, 2 * r * k + 8, 9, 2, metal(c, x - r * k, 0, x + r * k, 0));
    }
    oval(c, x, y + r * 0.85, 8, 8, metal(c, x - 8, y, x + 8, y));
  }
  if (kind === "cane") {
    const trace = () => {
      c.moveTo(x - r * 0.26, y - r * 0.72);
      c.bezierCurveTo(x - r * 0.5, y - r * 0.5, x - r * 0.95, y - r * 0.1, x - r, y + r * 0.5);
      c.lineTo(x + r, y + r * 0.5);
      c.bezierCurveTo(x + r * 0.95, y - r * 0.1, x + r * 0.5, y - r * 0.5, x + r * 0.26, y - r * 0.72);
      c.closePath();
    };
    c.beginPath();
    trace();
    c.fillStyle = hot("#5b3d22", "#f0a552");
    c.fill();
    within(c, trace, () => {
      c.lineWidth = 3;
      for (let i = -14; i < 15; i++) {
        for (const d of [-1, 1]) {
          c.beginPath();
          c.moveTo(x + i * r * 0.05, y - r * 0.8);
          c.quadraticCurveTo(x + (i + d * 3) * r * 0.1, y, x + (i + d * 5) * r * 0.15, y + r * 0.6);
          c.strokeStyle = rgba(hot("#b88a55", "#7c4a1c"), 0.85);
          c.stroke();
        }
      }
    });
    line(c, [[x - r, y + r * 0.5], [x + r, y + r * 0.5]], tone("#a87742", 1.1), 7);
    oval(c, x, y + r * 0.42, r * 0.2, r * 0.13, hot("#cbbfae", "#fffbea"));
  }
  if (kind === "pop") {
    // stacked discs and a ball
    box(c, x - r * 0.16, y - r * 0.95, r * 0.32, r * 0.5, 4, css(col));
    c.beginPath();
    c.arc(x, y, r * 0.78, Math.PI, TAU);
    c.closePath();
    c.fillStyle = hGrad(c, x - r, x + r, [[0, tone("#ff7a4d", 0.85)], [0.35, tone("#ff7a4d", 1.25)], [1, tone("#ff7a4d", 0.7)]]);
    c.fill();
    box(c, x - r, y - 2, 2 * r, r * 0.14, r * 0.07, "#ffd23f");
    c.beginPath();
    c.arc(x, y + r * 0.14, r * 0.34, 0, Math.PI);
    c.fillStyle = hot("#d8d0c4", "#fff7dc");
    c.fill();
  }
  if (kind === "dome") {
    c.beginPath();
    c.moveTo(x - r, y + r * 0.34);
    c.bezierCurveTo(x - r * 0.98, y - r * 0.5, x - r * 0.4, y - r * 0.68, x, y - r * 0.7);
    c.bezierCurveTo(x + r * 0.4, y - r * 0.68, x + r * 0.98, y - r * 0.5, x + r, y + r * 0.34);
    c.closePath();
    c.fillStyle = hGrad(c, x - r, x + r, [[0, tone(col, 0.7)], [0.3, tone(col, 1.35)], [0.55, tone(col, 0.95)], [1, tone(col, 0.6)]]);
    c.fill();
    oval(c, x, y + r * 0.34, r, r * 0.11, hot("#4b3a2a", "#fff0c4"));
    oval(c, x, y + r * 0.35, r * 0.5, r * 0.1, hot("#8a7a66", "#fffdf0"));
  }
  if (kind === "globe") {
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.08, x, y, r);
    g.addColorStop(0, hot("#e6ddd0", "#fffdf2"));
    g.addColorStop(0.6, hot("#b9ae9f", "#fff0cc"));
    g.addColorStop(1, hot("#7f7568", "#ffc880"));
    oval(c, x, y, r, r, g);
    box(c, x - r * 0.22, y - r * 1.12, r * 0.44, r * 0.2, 3, metal(c, x - 20, 0, x + 20, 0, col));
  }
}
/** A pendant's glow, laid over it. */
export function pendantLight(c: C, x: number, y: number, r: number, a: number, col: Colour = "#ffc27a") {
  additive(c, () => {
    glow(c, x, y + r * 0.2, r * 3.4, col, 0.34 * a);
    glow(c, x, y + r * 0.2, r * 1.5, "#fff0cc", 0.3 * a);
  });
}

/** A floor lamp `h` tall. */
export function floorLamp(c: C, x: number, y: number, h: number, on: number, kind: "drum" | "arc" | "paper" | "stack" = "drum", col: Colour = "#cf9d52", d: 1 | -1 = 1) {
  foot(c, x, y - 1, h * 0.12, 9, 0.6);
  oval(c, x, y - 4, h * 0.075, 6, metal(c, x - 24, 0, x + 24, 0, col));
  const hot = (a: Colour, b: Colour) => css(mix(a, b, on));
  if (kind === "arc") {
    c.beginPath();
    c.moveTo(x, y - 4);
    c.bezierCurveTo(x - d * 8, y - h * 0.8, x + d * h * 0.1, y - h * 1.02, x + d * h * 0.42, y - h * 0.86);
    c.strokeStyle = tone(col, 1);
    c.lineWidth = 5;
    c.stroke();
    const [sx, sy, r] = [x + d * h * 0.43, y - h * 0.8, h * 0.115];
    c.beginPath();
    c.arc(sx, sy, r, Math.PI, TAU);
    c.closePath();
    c.fillStyle = metal(c, sx - r, sy, sx + r, sy, col);
    c.fill();
    oval(c, sx, sy, r, r * 0.16, hot("#6d5a44", "#fff2ca"));
    return { x: sx, y: sy + 6 };
  }
  if (kind === "stack") {
    const cols = ["#ff7a4d", "#ffd23f", "#3f6fd8", "#f29bb7"];
    const s = (h * 0.66) / 5;
    for (let i = 0; i < 5; i++) {
      const g = c.createRadialGradient(x - s * 0.18, y - 10 - s * (i + 0.65), 2, x, y - 10 - s * (i + 0.5), s * 0.56);
      g.addColorStop(0, tone(cols[i % 4]!, 1.4));
      g.addColorStop(1, tone(cols[i % 4]!, 0.72));
      oval(c, x, y - 10 - s * (i + 0.5), s * 0.5, s * 0.5, g);
    }
  } else line(c, [[x, y - 6], [x, y - h * 0.74]], hGrad(c, x - 3, x + 3, [[0, tone(col, 1.3)], [1, tone(col, 0.6)]]), 6);
  const [w0, w1, y0, y1] = kind === "paper" ? [h * 0.11, h * 0.11, y - h, y - h * 0.4] : [h * 0.085, h * 0.135, y - h, y - h * 0.76];
  shape(c, [[x - w0, y0], [x + w0, y0], [x + w1, y1], [x - w1, y1]], vGrad(c, y0, y1, [[0, hot("#a89880", "#ffd9a0")], [0.55, hot("#cbbca4", "#fff2d2")], [1, hot("#94846c", "#ffc684")]]));
  if (kind === "paper") for (let i = 1; i < 9; i++) line(c, [[x - w0, lerp(y0, y1, i / 9)], [x + w0, lerp(y0, y1, i / 9)]], "rgba(90,60,34,.35)", 2);
  else line(c, [[x - w1, y1], [x + w1, y1]], tone(col, 0.9), 3);
  return { x, y: (y0 + y1) / 2 };
}
/** A mushroom table lamp standing at y. */
export function mushroom(c: C, x: number, y: number, s: number, col: Colour, on: number) {
  pool(c, x, y, s * 0.7, 6, "#0c0508", 0.5);
  shape(c, [[x - s * 0.1, y - s * 0.62], [x + s * 0.1, y - s * 0.62], [x + s * 0.3, y], [x - s * 0.3, y]], hGrad(c, x - s * 0.3, x + s * 0.3, [[0, tone(col, 0.75)], [0.4, tone(col, 1.15)], [1, tone(col, 0.6)]]));
  c.beginPath();
  c.ellipse(x, y - s * 0.6, s * 0.6, s * 0.52, 0, Math.PI, TAU);
  c.closePath();
  c.fillStyle = vGrad(c, y - s * 1.12, y - s * 0.6, [[0, css(mix(tone(col, 1.05), "#ffdca0", on * 0.7))], [1, css(mix(tone(col, 0.85), "#fff4d4", on))]]);
  c.fill();
  oval(c, x, y - s * 0.6, s * 0.6, s * 0.07, css(mix(tone(col, 0.5), "#fff2cc", on)));
}

// ——— Things ———

/** A pot with a glaze. */
export function pot(c: C, x: number, y: number, w: number, h: number, col: Colour, kind: "taper" | "round" | "jar" = "taper") {
  foot(c, x, y - 1, w * 0.8, 9, 0.5);
  const g = hGrad(c, x - w / 2, x + w / 2, [[0, tone(col, 0.68)], [0.3, tone(col, 1.2)], [0.55, tone(col, 0.98)], [1, tone(col, 0.52)]]);
  c.beginPath();
  if (kind === "taper") poly(c, [[x - w / 2, y - h], [x + w / 2, y - h], [x + w * 0.36, y], [x - w * 0.36, y]], true);
  else {
    const neck = kind === "jar" ? 0.2 : 0.3;
    c.moveTo(x - w * neck, y - h);
    c.bezierCurveTo(x - w * neck, y - h * 0.8, x - w * 0.58, y - h * 0.76, x - w * 0.5, y - h * 0.42);
    c.bezierCurveTo(x - w * 0.44, y - h * 0.14, x - w * 0.28, y - 2, x - w * 0.24, y);
    c.lineTo(x + w * 0.24, y);
    c.bezierCurveTo(x + w * 0.28, y - 2, x + w * 0.44, y - h * 0.14, x + w * 0.5, y - h * 0.42);
    c.bezierCurveTo(x + w * 0.58, y - h * 0.76, x + w * neck, y - h * 0.8, x + w * neck, y - h);
    c.closePath();
  }
  c.fillStyle = g;
  c.fill();
  const rim = kind === "taper" ? w / 2 : w * (kind === "jar" ? 0.2 : 0.3);
  oval(c, x, y - h, rim, rim * 0.16, tone(col, 0.42));
  c.beginPath();
  c.ellipse(x, y - h, rim, rim * 0.16, 0, 0, TAU);
  c.strokeStyle = tone(col, 1.25);
  c.lineWidth = 2;
  c.stroke();
}

function leaf(c: C, x: number, y: number, a: number, len: number, fat: number, col: Colour) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  const g = c.createLinearGradient(0, -fat, 0, fat);
  g.addColorStop(0, tone(col, 1.22));
  g.addColorStop(0.5, tone(col, 0.94));
  g.addColorStop(0.52, tone(col, 0.76));
  g.addColorStop(1, tone(col, 0.6));
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.25, -fat * 1.3, len * 0.72, -fat, len, 0);
  c.bezierCurveTo(len * 0.72, fat, len * 0.25, fat * 1.3, 0, 0);
  c.fillStyle = g;
  c.fill();
  line(c, [[0, 0], [len * 0.94, 0]], rgba(tone(col, 1.5), 0.4), 1.2);
  c.restore();
}
export type PlantKind = "fiddle" | "palm" | "olive" | "snake" | "monstera";
/** A plant `h` tall in its pot. */
export function plant(c: C, x: number, y: number, h: number, kind: PlantKind, potCol: Colour = "#d9c4a4", green: Colour = "#4e7a4c", seed = 3) {
  const r = mulberry32(seed);
  const ph = h * 0.23;
  pot(c, x, y, h * 0.24, ph, potCol, kind === "palm" || kind === "olive" ? "round" : "taper");
  const y0 = y - ph;
  if (kind === "fiddle") {
    line(c, [[x, y0], [x - 4, y - h * 0.6], [x + 4, y - h * 0.9]], "#5b3b22", 6);
    for (let i = 0; i < 17; i++) {
      const k = i / 16;
      const d = i % 2 ? 1 : -1;
      const a = d > 0 ? lerp(0.35, -1.2, k) : Math.PI - lerp(0.35, -1.2, k);
      leaf(c, x, lerp(y0 - h * 0.13, y - h * 0.9, k), a + (r() - 0.5) * 0.4, h * (0.23 - k * 0.05), h * 0.066, mix(green, i % 3 ? "#2c5238" : "#86a85e", 0.35));
    }
  }
  if (kind === "palm") {
    for (let i = 0; i < 11; i++) {
      const a = -Math.PI / 2 + (i - 5) * 0.27 + (r() - 0.5) * 0.1;
      const L = h * (0.62 + r() * 0.16) * (1 - Math.abs(i - 5) * 0.035);
      const bend = (i - 5) * h * 0.028;
      let [lx, ly] = [x, y0];
      for (let j = 1; j <= 16; j++) {
        const k = j / 16;
        const [nx, ny] = [x + Math.cos(a) * L * k + bend * k * k * 2.4, y0 + Math.sin(a) * L * k + Math.abs(bend) * k * k * 2.2];
        line(c, [[lx, ly], [nx, ny]], tone(green, 0.8), 3 * (1 - k * 0.6));
        if (j > 4) for (const d of [-1, 1]) leaf(c, nx, ny, Math.atan2(ny - ly, nx - lx) + d * 0.72, h * 0.13 * Math.sin(k * 2.7 + 0.25), h * 0.009, mix(green, i % 2 ? "#7ea35a" : "#2f5a3e", 0.3));
        [lx, ly] = [nx, ny];
      }
    }
  }
  if (kind === "olive") {
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.2 + (r() - 0.5) * 0.2;
      const L = h * (0.5 + r() * 0.26);
      line(c, [[x, y0], [x + Math.cos(a) * L * 0.4, y0 + Math.sin(a) * L * 0.5], [x + Math.cos(a) * L, y0 + Math.sin(a) * L]], "#6b5138", 2.6);
      for (let j = 3; j < 13; j++) for (const d of [-1, 1]) leaf(c, x + Math.cos(a) * L * (j / 12), y0 + Math.sin(a) * L * (j / 12), a + d * (0.7 + r() * 0.4), h * 0.075, h * 0.011, mix("#8fa37c", "#4f6b4c", r()));
    }
  }
  if (kind === "snake") {
    for (let i = 0; i < 9; i++) {
      const u = (i - 4) / 4;
      const L = h * (0.76 - Math.abs(u) * 0.24 + r() * 0.06);
      leaf(c, x + u * h * 0.06, y0 + 4, -Math.PI / 2 + u * 0.3, L, h * 0.026, mix(green, i % 2 ? "#a8b86a" : "#2c5238", 0.3));
    }
  }
  if (kind === "monstera") {
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.33 + (r() - 0.5) * 0.12;
      const L = h * (0.42 + r() * 0.24);
      const [ex, ey] = [x + Math.cos(a) * L, y0 + Math.sin(a) * L];
      c.beginPath();
      c.moveTo(x, y0);
      c.quadraticCurveTo(x + Math.cos(a) * L * 0.3, y0 + Math.sin(a) * L * 0.8, ex, ey);
      c.strokeStyle = tone(green, 0.85);
      c.lineWidth = 4;
      c.stroke();
      const tilt = a * 0.4 + (i - 4) * 0.12;
      const s = h * 0.135;
      for (let j = -3; j <= 3; j++) leaf(c, ex, ey, tilt - 0.6 + j * 0.42, s * (1.15 - Math.abs(j) * 0.1), s * 0.25, mix(green, i % 2 ? "#79a355" : "#2a5a3c", 0.32));
    }
  }
}
/** Dry stems fanning out of a jar: pampas, or bare branches. */
export function stems(c: C, x: number, y: number, h: number, jar: Colour, kind: "pampas" | "branch" | "marigold" = "pampas", seed = 6) {
  const r = mulberry32(seed);
  const jh = h * 0.36;
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i - 3.5) * 0.11 + (r() - 0.5) * 0.08;
    const L = h * (0.5 + r() * 0.16);
    const [ex, ey] = [x + Math.cos(a) * L * 1.2, y - jh + Math.sin(a) * L];
    line(c, [[x, y - jh + 4], [ex, ey]], kind === "branch" ? "#6b4a34" : "#b89a68", 2);
    if (kind === "pampas") for (let j = 0; j < 26; j++) {
      const k = j / 26;
      leaf(c, lerp(ex, lerp(x, ex, 0.5), k), lerp(ey, lerp(y - jh, ey, 0.5), k), a + (j % 2 ? 0.5 : -0.5), h * 0.075 * Math.sin(k * 2.7 + 0.3), 2.4, mix("#ecd6ae", "#c39b6a", r()));
    }
    if (kind === "branch") for (let j = 0; j < 5; j++) oval(c, lerp(ex, x, j * 0.13) + (r() - 0.5) * 16, lerp(ey, y - jh, j * 0.13) + (r() - 0.5) * 12, 5.4, 4.6, tone(j % 2 ? "#f3c9bd" : "#e89f94", 1));
    if (kind === "marigold") for (let j = 0; j < 3; j++) oval(c, ex + (r() - 0.5) * 24, ey + (r() - 0.5) * 26, 11, 10, j % 2 ? "#f6a21c" : "#ee7a1a");
  }
  pot(c, x, y, h * 0.24, jh, jar, "jar");
}

export type ArtKind = "arch" | "sun" | "lines" | "blocks" | "jali" | "squiggle" | "hill" | "lotus";
/** A framed print, hung with its shadow on the wall. */
export function art(c: C, x: number, y: number, w: number, h: number, kind: ArtKind, cols: readonly [Colour, Colour, Colour, Colour], frame: Colour = "#c79a56", mount = 0.1) {
  c.save();
  drop(c, 0.5, 16, 10, 4);
  box(c, x, y, w, h, 2, tone(frame, 0.95));
  noShadow(c);
  c.strokeStyle = tone(frame, 1.35);
  c.lineWidth = 1.6;
  c.strokeRect(x + 1, y + 1, w - 2, h - 2);
  const b = Math.max(4, w * 0.035);
  c.fillStyle = "#f4ead8";
  c.fillRect(x + b, y + b, w - 2 * b, h - 2 * b);
  const m = b + w * mount;
  const [ax, ay, aw, ah] = [x + m, y + m, w - 2 * m, h - 2 * m];
  within(c, () => c.rect(ax, ay, aw, ah), () => {
    c.fillStyle = css(cols[0]);
    c.fillRect(ax, ay, aw, ah);
    const X = (k: number) => ax + aw * k;
    const Y = (k: number) => ay + ah * k;
    if (kind === "arch") for (const [i, k] of [0.42, 0.31, 0.2, 0.1].entries()) {
      c.beginPath();
      c.arc(X(0.5), Y(0.62), aw * k, Math.PI, TAU);
      c.lineTo(X(0.5 + k), Y(1.1));
      c.lineTo(X(0.5 - k), Y(1.1));
      c.fillStyle = css(cols[1 + (i % 3)]!);
      c.fill();
    }
    if (kind === "sun") {
      oval(c, X(0.6), Y(0.34), aw * 0.24, aw * 0.24, css(cols[1]));
      for (const [i, k] of [0.62, 0.74, 0.86].entries()) {
        c.beginPath();
        c.moveTo(X(0), Y(1));
        for (let u = 0; u <= 1.01; u += 0.1) c.lineTo(X(u), Y(k + Math.sin(u * 5 + i * 1.7) * 0.05));
        c.lineTo(X(1), Y(1));
        c.fillStyle = css(cols[1 + ((i + 1) % 3)]!);
        c.fill();
      }
    }
    if (kind === "lines") {
      c.lineWidth = aw * 0.035;
      for (let i = 0; i < 7; i++) {
        c.beginPath();
        for (let v = 0; v <= 1.01; v += 0.05) c.lineTo(X(0.14 + i * 0.12 + Math.sin(v * 6 + i * 0.6) * 0.05), Y(v));
        c.strokeStyle = css(cols[1 + (i % 3)]!);
        c.stroke();
      }
    }
    if (kind === "blocks") for (const [u, v, a, d, i] of [[0.1, 0.12, 0.45, 0.4, 1], [0.48, 0.34, 0.42, 0.5, 2], [0.2, 0.6, 0.36, 0.28, 3]] as const) c.fillStyle = rgba(cols[i], 0.92), c.fillRect(X(u), Y(v), aw * a, ah * d);
    if (kind === "jali") for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) for (let a = 0; a < 8; a++) oval(c, X(0.1 + i * 0.2) + Math.cos((a * TAU) / 8) * aw * 0.055, Y(0.07 + j * 0.143) + Math.sin((a * TAU) / 8) * aw * 0.055, aw * 0.035, aw * 0.014, css(cols[1 + ((i + j) % 3)]!), (a * TAU) / 8);
    if (kind === "squiggle") {
      c.lineCap = "round";
      c.lineWidth = aw * 0.1;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        for (let u = 0.08; u <= 0.93; u += 0.02) c.lineTo(X(u), Y(0.24 + i * 0.26 + Math.sin(u * 17 + i) * 0.07));
        c.strokeStyle = css(cols[1 + i]!);
        c.stroke();
      }
    }
    if (kind === "hill") for (const [i, k] of [0.35, 0.52, 0.7].entries()) {
      c.beginPath();
      c.ellipse(X(0.2 + i * 0.32), Y(k + 0.42), aw * 0.62, ah * 0.46, 0, 0, TAU);
      c.fillStyle = css(cols[1 + i]!);
      c.fill();
    }
    if (kind === "lotus") {
      for (const [n, L, i] of [[9, 0.44, 1], [7, 0.34, 2], [5, 0.22, 3]] as const) for (let a = 0; a < n; a++) leaf(c, X(0.5), Y(0.74), -Math.PI + (Math.PI * (a + 0.5)) / n, aw * L, aw * 0.075, cols[i]);
    }
    const g = c.createLinearGradient(ax, ay, ax + aw, ay + ah);
    g.addColorStop(0, "rgba(255,255,255,.14)");
    g.addColorStop(0.5, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(ax, ay, aw, ah);
  });
  c.restore();
}

/** A low sideboard on legs. */
export function console_(c: C, x: number, y: number, w: number, h: number, col: Colour, face: "flute" | "cane" | "doors" | "deco" = "doors", legs = 26) {
  foot(c, x, y - 1, w * 0.54, 15, 0.6);
  const [l, t, bh] = [x - w / 2, y - h, h - legs];
  for (const k of [0.05, 0.93]) box(c, l + w * k, y - legs - 1, w * 0.016 + 4, legs, 2, metal(c, l, y - legs, l + 14, y));
  box(c, l, t, w, bh, 5, tone(col, 0.7));
  const n = Math.max(2, Math.round(w / 135));
  const dw = (w - 12) / n;
  for (let i = 0; i < n; i++) {
    const [a, b, d, e] = [l + 6 + i * dw + 1.5, t + 15, dw - 3, bh - 21];
    if (face === "flute") flutes(c, a, b, d, e, col, 11);
    else {
      box(c, a, b, d, e, 3, vGrad(c, b, b + e, [[0, tone(col, 1.1)], [1, tone(col, 0.82)]]));
      if (face === "cane") cane(c, a + 9, b + 9, d - 18, e - 18, "#e0bd88", 8);
      if (face === "deco") for (let j = 1; j < 6; j++) {
        c.beginPath();
        c.arc(i % 2 ? a : a + d, b + e, (j * d) / 5.4, i % 2 ? -Math.PI / 2 : Math.PI, i % 2 ? 0 : 1.5 * Math.PI);
        c.strokeStyle = tone("#cf9d52", 1.1);
        c.lineWidth = 2;
        c.stroke();
      }
      if (face === "doors") c.fillStyle = "rgba(255,240,216,.25)", c.fillRect(a, b, d, 1.6);
    }
    box(c, i % 2 ? a + 7 : a + d - 11, b + e * 0.36, 4, e * 0.24, 2, tone("#cf9d52", 1.2));
  }
  box(c, l - 4, t, w + 8, 11, 3, vGrad(c, t, t + 11, [[0, tone(col, 1.35)], [1, tone(col, 0.85)]]));
}
/** A low table: a round top on a drum or on legs. */
export function lowTable(c: C, x: number, y: number, w: number, h: number, col: Colour, kind: "drum" | "legs" | "slab" | "pop" = "drum", legCol: Colour = "#cf9d52") {
  foot(c, x, y - 2, w * 0.56, 18, 0.62);
  const ry = w * 0.1;
  if (kind === "drum") {
    c.beginPath();
    c.moveTo(x - w * 0.36, y - h);
    c.lineTo(x - w * 0.36, y - 6);
    c.ellipse(x, y - 6, w * 0.36, ry * 0.7, 0, Math.PI, 0, true);
    c.lineTo(x + w * 0.36, y - h);
    c.closePath();
    c.fillStyle = hGrad(c, x - w * 0.36, x + w * 0.36, [[0, tone(col, 0.5)], [0.3, tone(col, 0.98)], [0.6, tone(col, 0.8)], [1, tone(col, 0.4)]]);
    c.fill();
  } else if (kind === "slab") for (const k of [-0.34, 0.24]) box(c, x + w * k, y - h, w * 0.1, h, 5, hGrad(c, x + w * k, x + w * (k + 0.1), [[0, tone(col, 1)], [1, tone(col, 0.55)]]));
  else for (const k of [-0.36, -0.05, 0.36]) line(c, [[x + w * k * 0.86, y - h], [x + w * k, y - (k === -0.05 ? 0 : 7)]], kind === "pop" ? css(legCol) : tone(legCol, 1), kind === "pop" ? 13 : 6);
  oval(c, x, y - h + 9, w / 2, ry, tone(col, 0.52));
  oval(c, x, y - h, w / 2, ry, hGrad(c, x - w / 2, x + w / 2, [[0, tone(col, 0.98)], [0.35, tone(col, 1.28)], [1, tone(col, 0.92)]]));
}
/** A short pile of books standing at y; gives back the height of its top. */
export function books(c: C, x: number, y: number, w: number, cols: readonly Colour[], seed = 2) {
  const r = mulberry32(seed);
  let top = y;
  for (const col of cols) {
    const [h, d, o] = [w * (0.11 + r() * 0.05), w * (0.84 + r() * 0.16), (r() - 0.5) * w * 0.1];
    box(c, x - d / 2 + o, top - h, d, h, 2, vGrad(c, top - h, top, [[0, tone(col, 1.2)], [1, tone(col, 0.74)]]));
    c.fillStyle = "rgba(255,246,226,.85)";
    c.fillRect(x + d / 2 + o - 5, top - h + 2.5, 4, h - 5);
    top -= h;
  }
  return top;
}
/** A bowl of fruit. */
export function bowl(c: C, x: number, y: number, w: number, col: Colour, fruit: Colour) {
  for (const [dx, dy] of [[-0.24, -0.36], [0.02, -0.42], [0.25, -0.36], [-0.1, -0.52], [0.14, -0.53]] as const) {
    const g = c.createRadialGradient(x + w * dx - 4, y + w * dy - 5, 1, x + w * dx, y + w * dy, w * 0.15);
    g.addColorStop(0, tone(fruit, 1.45));
    g.addColorStop(1, tone(fruit, 0.68));
    oval(c, x + w * dx, y + w * dy, w * 0.14, w * 0.14, g);
  }
  c.beginPath();
  c.ellipse(x, y - w * 0.34, w / 2, w * 0.34, 0, 0, Math.PI);
  c.fillStyle = hGrad(c, x - w / 2, x + w / 2, [[0, tone(col, 0.72)], [0.35, tone(col, 1.2)], [1, tone(col, 0.6)]]);
  c.fill();
}
/** Curtains hung from y0 to y1: soft folds. */
export function curtain(c: C, x: number, y0: number, w: number, y1: number, col: Colour, n = 6) {
  const p = w / n;
  for (let i = 0; i < n; i++) {
    c.fillStyle = hGrad(c, x + i * p, x + (i + 1) * p, [[0, tone(col, 0.6)], [0.35, tone(col, 1.2)], [0.6, tone(col, 0.98)], [1, tone(col, 0.62)]]);
    c.beginPath();
    c.moveTo(x + i * p, y0);
    c.lineTo(x + (i + 1) * p + 0.8, y0);
    c.lineTo(x + (i + 1) * p + 0.8 + (i - n / 2) * 0.8, y1 + (i % 2) * 4);
    c.lineTo(x + i * p + (i - n / 2) * 0.8, y1 + ((i + 1) % 2) * 4);
    c.closePath();
    c.fill();
  }
}
/** A window with its frame, and what is outside: `sky` top and foot, and rain, a skyline or hills. */
export function windowPane(c: C, x: number, y: number, w: number, h: number, sky: readonly [Colour, Colour], view: "city" | "rain" | "hill" | "none" = "none", frame: Colour = "#e8dcc6", arched = false, seed = 9) {
  const trace = (g: number) => {
    if (!arched) return c.rect(x - g, y - g, w + 2 * g, h + 2 * g);
    c.moveTo(x - g, y + h + g);
    c.lineTo(x - g, y + w / 2);
    c.arc(x + w / 2, y + w / 2, w / 2 + g, Math.PI, TAU);
    c.lineTo(x + w + g, y + h + g);
    c.closePath();
  };
  c.beginPath();
  trace(9);
  drop(c, 0.35, 12, 6);
  c.fillStyle = tone(frame, 1);
  c.fill();
  noShadow(c);
  const r = mulberry32(seed);
  within(c, () => trace(0), () => {
    c.fillStyle = vGrad(c, y, y + h, [[0, css(sky[0])], [1, css(sky[1])]]);
    c.fillRect(x, y, w, h);
    if (view === "city") for (let i = 0; i < 9; i++) {
      const [bw, bh] = [w * (0.1 + r() * 0.1), h * (0.18 + r() * 0.34)];
      const bx = x + (i / 9) * w - 4;
      c.fillStyle = tone(sky[0], 0.5 + r() * 0.15);
      c.fillRect(bx, y + h - bh, bw, bh);
      for (let j = 0; j < 14; j++) if (r() < 0.45) c.fillStyle = rgba("#ffd68a", 0.9), c.fillRect(bx + 3 + r() * (bw - 8), y + h - bh + 5 + r() * (bh - 10), 3, 4);
    }
    if (view === "hill") for (const [i, k] of [0.62, 0.76].entries()) {
      c.beginPath();
      c.moveTo(x, y + h);
      for (let u = 0; u <= 1.01; u += 0.1) c.lineTo(x + u * w, y + h * (k + Math.sin(u * 6 + i * 2) * 0.05));
      c.lineTo(x + w, y + h);
      c.fillStyle = i ? "#3f6b48" : "#6d9168";
      c.fill();
    }
    if (view === "rain") for (let i = 0; i < 90; i++) {
      const [a, b] = [x + r() * w, y + r() * h];
      line(c, [[a, b], [a - 2, b + 8 + r() * 16]], "rgba(235,244,255,.4)", 1.3);
    }
  });
  c.strokeStyle = tone(frame, 1.05);
  c.lineWidth = 6;
  line(c, [[x + w / 2, y], [x + w / 2, y + h]], tone(frame, 0.95), 6);
  line(c, [[x, y + h * 0.42], [x + w, y + h * 0.42]], tone(frame, 0.95), 5);
}

// ——— Raised lettering ———

/** Raised metal letters on a wall: their shadow, their thickness, their brushed face. */
export function raised(c: C, text: string, x: number, y: number, size: number, col: Colour = "#d9a552", o: { depth?: number; font?: string; shade?: number; align?: CanvasTextAlign } = {}) {
  const { depth = Math.max(3, size * 0.035), font = `700 ${size}px ${FONT_DISPLAY}`, shade = 0.6, align = "center" } = o;
  c.save();
  c.font = font;
  c.textAlign = align;
  c.textBaseline = "alphabetic";
  drop(c, shade, size * 0.07, size * 0.05, size * 0.015);
  c.fillStyle = tone(col, 0.35);
  c.fillText(text, x + 1, y + 2);
  noShadow(c);
  for (let i = Math.ceil(depth); i > 0; i--) {
    c.fillStyle = tone(col, lerp(0.62, 0.3, i / depth));
    c.fillText(text, x + i * 0.4, y + i * 0.85);
  }
  c.fillStyle = tone(col, 1.75);
  c.fillText(text, x - 0.8, y - 1.2);
  c.fillStyle = vGrad(c, y - size * 0.72, y + 3, [[0, tone(col, 1.55)], [0.16, tone(col, 1.18)], [0.4, tone(col, 0.86)], [0.54, tone(col, 1.22)], [0.72, tone(col, 0.74)], [1, tone(col, 0.56)]]);
  c.fillText(text, x, y);
  c.restore();
}

/** Eased 0 to 1 between two times. */
export const go = (t: number, a: number, b: number, ease: (x: number) => number = E.inOut) => ease(clamp01((t - a) / (b - a)));

/** Lays a texture of the frame's width in the frame, carried on past its sides and gone into the night within half a room, so a wide screen shows neither an edge nor a second lamp. */
export function lay(env: RoomEnv, cv: HTMLCanvasElement, h: number, a = 1) {
  if (a <= 0) return;
  const { c } = env;
  const { left, right } = edges(env);
  c.save();
  c.globalAlpha *= clamp01(a);
  const base = c.globalAlpha;
  c.drawImage(cv, 0, 0, W, h);
  for (const d of [-1, 1]) {
    for (let k = 1; d < 0 ? -(k - 1) * W > left : k * W < right; k++) {
      c.save();
      c.translate(d * k * W + (k % 2 ? W : 0), 0);
      c.scale(k % 2 ? -1 : 1, 1);
      // it sinks into the night a little at a time, so there is no seam where the room's own picture ends
      const n = 120;
      const s = cv.width / W;
      for (let i = 0; i < n; i++) {
        const far = (k - 1) * W + (d < 0 === (k % 2 === 1) ? i : n - 1 - i) * (W / n);
        const shade = base * Math.pow(0.5, Math.pow(far / 95, 1.35));
        if (shade < 0.02) continue;
        c.globalAlpha = shade;
        c.drawImage(cv, (i * W * s) / n, 0, (W * s) / n, cv.height, (i * W) / n, 0, W / n, h);
      }
      c.restore();
    }
  }
  c.restore();
}

/** The studio's logo on a plate of its own ground in a metal rim, centred on (x, y) and fitted to w × h; `on` lights it. */
export function sign(env: RoomEnv, art: LogoArt, x: number, y: number, w: number, h: number, on: number, col: Colour) {
  const { c } = env;
  const b = logoBox(art, w - 90, h - 70);
  const [pw, ph] = [Math.max(260, b.w + 90), Math.max(150, b.h + 70)];
  additive(c, () => pool(c, x, y, pw * 0.95, ph * 1.5, "#ffcf8a", 0.42 * on));
  c.save();
  drop(c, 0.55, 26, 14);
  box(c, x - pw / 2 - 7, y - ph / 2 - 7, pw + 14, ph + 14, 20, metal(c, x - pw / 2, y - ph / 2, x + pw / 2, y + ph / 2, col));
  noShadow(c);
  box(c, x - pw / 2, y - ph / 2, pw, ph, 14, ground(c, art, y, b.h));
  drawArt(c, art, x, y, b.w, b.h);
  within(c, () => rr(c, x - pw / 2, y - ph / 2, pw, ph, 14), () => {
    c.fillStyle = vGrad(c, y - ph / 2, y + ph / 2, [[0, "rgba(255,250,236,.16)"], [0.3, "rgba(255,250,236,0)"]]);
    c.fillRect(x - pw / 2, y - ph / 2, pw, ph);
  });
  c.restore();
  return { w: pw, h: ph };
}
