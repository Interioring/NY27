/**
 * Candlelit Table: eight candles are struck, hour by hour, on a long table under arches,
 * with a place card at its head that turns, at midnight, to the studio's logo.
 */
import type { FilmPalette } from "../palettes.ts";
import {
  HOURS,
  MIDNIGHT,
  TAU,
  W,
  E,
  additive,
  appear,
  archPath,
  brass,
  clamp01,
  drawArt,
  drawYear,
  dropShadow,
  flip,
  glow,
  ground,
  hGrad,
  hour,
  layWall,
  lerp,
  logoBox,
  mix,
  motes,
  oval,
  plaster,
  rgba,
  rr,
  seg,
  shade,
  stroke,
  vGrad,
  wall,
  type Room,
} from "./kit.ts";

/** Each candle's place, height, and the hour that lights it. */
const CANDLES: ReadonlyArray<readonly [number, number, number]> = [
  [92, 392, 0],
  [178, 296, 3],
  [264, 214, 6],
  [816, 236, 7],
  [902, 330, 4],
  [988, 402, 1],
  [236, 112, 9],
  [846, 120, 10],
];
/** The arches on the wall behind: left, width, top. */
const ARCHES: ReadonlyArray<readonly [number, number, number]> = [
  [52, 250, 330],
  [378, 324, 190],
  [778, 250, 330],
];

function flame(c: CanvasRenderingContext2D, x: number, y: number, k: number, t: number, i: number, pal: FilmPalette) {
  if (k <= 0) return;
  const f = 1 + 0.09 * Math.sin(t * 9 + i * 2.3) + 0.06 * Math.sin(t * 17 + i);
  const lean = Math.sin(t * 2.6 + i) * 2.4;
  const h = 44 * k * f;
  additive(c, () => {
    glow(c, x, y - 22, 150, pal.lit, 0.34 * k * f);
    glow(c, x, y - 20, 46, pal.lit, 0.75 * k);
  });
  c.beginPath();
  c.moveTo(x, y);
  c.bezierCurveTo(x - 13, y - h * 0.18, x - 8, y - h * 0.62, x + lean, y - h);
  c.bezierCurveTo(x + 8, y - h * 0.62, x + 13, y - h * 0.18, x, y);
  c.fillStyle = vGrad(c, y - h, y, [
    [0, "#ff9b42"],
    [0.45, "#ffdc8a"],
    [0.85, "#fff8e6"],
    [1, "#8fa8e8"],
  ]);
  c.fill();
}

export const table: Room = {
  stars: { share: 0, to: 0 },
  draw(env) {
    const { c, ft, t, s, pal, art, left, right } = env;
    const on = appear(ft, MIDNIGHT, MIDNIGHT + 0.9);
    const alight = CANDLES.reduce((sum, [, , i]) => sum + hour(ft, i) / CANDLES.length, 0);
    const x0 = Math.min(0, left);
    const x1 = Math.max(W, right);
    layWall(env, wall("table", () => plaster("t:oxblood", W, 970, "#63202a", 19), 130, 1100), appear(ft, 0, 1.0));
    shade(env, pal.sky[0], lerp(0.74, 0.46, Math.max(alight * 0.8, on)));
    for (const [x, w, top] of ARCHES) {
      stroke(c, rgba(pal.lit, 0.1 + 0.16 * alight), 2.5);
      c.beginPath();
      archPath(c, x, x + w, top, 930);
      c.closePath();
      c.stroke();
      stroke(c, rgba(pal.lit, 0.06 + 0.1 * alight), 1.6);
      c.beginPath();
      archPath(c, x + 20, x + w - 20, top + 20, 910);
      c.closePath();
      c.stroke();
    }
    additive(c, () => oval(c, 540, 880, 640, 540, pal.lit, 0.13 * alight + 0.1 * on));

    // the table
    c.fillStyle = vGrad(c, 976, 1102, [
      [0, "#2a0f0c"],
      [0.25, "#1b0807"],
      [1, "rgba(27,8,7,0)"],
    ]);
    c.fillRect(x0, 976, x1 - x0, 126);
    c.fillStyle = rgba(mix("#6c5a4a", "#e6cfae", 0.2 + 0.5 * on), 0.5);
    c.beginPath();
    c.moveTo(220, 990);
    c.lineTo(860, 990);
    c.lineTo(930, 1102);
    c.lineTo(150, 1102);
    c.fill();
    stroke(c, rgba(pal.lit, 0.2 + 0.4 * on), 2.5);
    c.beginPath();
    c.moveTo(x0, 977);
    c.lineTo(x1, 977);
    c.stroke();

    for (const [x, h, i] of CANDLES) {
      const base = h < 150 ? 1052 : 1006;
      const top = base - h;
      const k = hour(ft, i, 0.25);
      c.save();
      c.globalAlpha = appear(ft, 0.6, 2.0);
      c.beginPath();
      c.ellipse(x, base, 34, 9, 0, 0, TAU);
      c.fillStyle = brass(c, x - 34, base - 9, x + 34, base + 9, pal);
      c.fill();
      c.beginPath();
      rr(c, x - 6, base - 52, 12, 52, 4);
      c.fill();
      c.beginPath();
      c.ellipse(x, base - 54, 20, 7, 0, 0, TAU);
      c.fill();
      c.fillStyle = hGrad(c, x - 10, x + 10, [
        [0, rgba(mix("#8c7a6c", "#f8e8cf", k), 1)],
        [1, rgba(mix("#554842", "#b89a7a", k), 1)],
      ]);
      c.fillRect(x - 10, top, 20, base - 56 - top);
      stroke(c, "#2a1608", 2.5);
      c.beginPath();
      c.moveTo(x, top);
      c.lineTo(x, top - 7);
      c.stroke();
      c.restore();
      const strike = seg(ft, HOURS[i]!, HOURS[i]! + 0.4);
      if (strike > 0 && strike < 1) additive(c, () => glow(c, x, top - 14, 80, [255, 230, 190], 0.8 * (1 - strike)));
      flame(c, x, top - 5, k, t, i, pal);
    }

    // plates and glasses
    c.save();
    c.globalAlpha = appear(ft, 1.2, 2.6);
    for (const x of [130, 950]) {
      for (const [rx, a] of [
        [104, 0.4],
        [70, 0.3],
      ] as const) {
        c.beginPath();
        c.ellipse(x, 1062, rx, rx * 0.2, 0, 0, TAU);
        stroke(c, rgba(pal.lit, a * (0.4 + 0.6 * on)), 2.5);
        c.stroke();
      }
    }
    for (const x of [306, 774]) {
      stroke(c, rgba("#fff0dc", 0.28 + 0.3 * on), 2.5);
      c.beginPath();
      c.moveTo(x - 30, 930);
      c.bezierCurveTo(x - 30, 1000, x + 30, 1000, x + 30, 930);
      c.closePath();
      c.moveTo(x, 983);
      c.lineTo(x, 1036);
      c.moveTo(x - 26, 1038);
      c.lineTo(x + 26, 1038);
      c.stroke();
    }
    c.restore();

    // the place card, stood at the head of the table
    const up = E.back(seg(ft, 1.7, 2.8));
    if (up > 0) {
      const f = flip(env);
      const logo = f.back ? art : null;
      const box = logo ? logoBox(logo, 390, 270) : null;
      const w = box ? Math.max(390, box.w + 92) : 440;
      const h = box ? Math.max(270, box.h + 110) : 360;
      c.save();
      c.translate(540, 996);
      c.scale(f.sx, 1);
      c.globalAlpha = clamp01(up);
      oval(c, 0, 4, w * 0.62, 26, [0, 0, 0], 0.7);
      c.scale(1, up);
      c.beginPath();
      c.moveTo(-w / 2 - 6, 0);
      c.lineTo(-w / 2 + 8, -h);
      c.lineTo(w / 2 - 8, -h);
      c.lineTo(w / 2 + 6, 0);
      c.closePath();
      c.save();
      dropShadow(c, s, 40, 10, 0.55);
      c.fillStyle = logo && box ? ground(c, logo, -h / 2, box.h) : "#f6ecdd";
      c.fill();
      c.restore();
      c.fillStyle = "rgba(120,88,52,.28)";
      c.beginPath();
      c.moveTo(-w / 2 + 8, -h);
      c.lineTo(-w / 2 + 30, -h - 26);
      c.lineTo(w / 2 - 30, -h - 26);
      c.lineTo(w / 2 - 8, -h);
      c.fill();
      stroke(c, brass(c, -w / 2, -h, w / 2, 0, pal), 3.5);
      c.strokeRect(-w / 2 + 28, -h + 24, w - 56, h - 48);
      if (logo && box) drawArt(c, logo, 0, -h / 2, box.w, box.h, 1);
      else drawYear(env, 0, -h / 2, 160, { color: "#5a1c22", warm: "#4a1218", alpha: appear(ft, 2.4, 3.3) });
      c.fillStyle = vGrad(c, -h, 0, [
        [0, rgba(pal.lit, 0)],
        [1, rgba(pal.lit, 0.16 * on)],
      ]);
      c.fillRect(-w / 2, -h, w, h);
      c.restore();
    }
    motes(c, pal.lit, t, { x0: 120, x1: 960, y0: 300, y1: 960, n: 28, a: 0.34 * alight, seed: 88 });
  },
};
