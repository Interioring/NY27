/**
 * Fluted Reveal: two panels of reeded glass stand over a lit room; twelve slats of light
 * count the hours, and at midnight the panels slide into the wall to show the studio's
 * logo.
 */
import type { FilmPalette } from "../palettes.ts";
import {
  H,
  INTRO,
  MIDNIGHT,
  RES,
  TAU,
  W,
  E,
  additive,
  appear,
  archPath,
  bodyOf,
  brass,
  drawYear,
  dropShadow,
  fillPlate,
  glow,
  ground,
  hGrad,
  hoursLit,
  hour,
  layer,
  lerp,
  metalOf,
  mix,
  motes,
  oval,
  plate,
  plateLogo,
  rgba,
  rimPlate,
  seg,
  stroke,
  vGrad,
  yearLeft,
  type Room,
} from "./kit.ts";

/** The reveal in the wall. */
const X0 = 180;
const X1 = 900;
const Y0 = 220;
const Y1 = 1060;

/** The room on the other side of the glass. */
function behindGlass() {
  return layer("t:behind", W, H, (c) => {
    c.fillStyle = vGrad(c, 220, 1060, [
      [0, "#0f4a55"],
      [0.75, "#1f6a70"],
      [1, "#0a2c33"],
    ]);
    c.fillRect(180, 220, 720, 840);
    c.fillStyle = "#0a2f37";
    c.fillRect(180, 920, 720, 140);
    c.beginPath();
    archPath(c, 390, 690, 300, 900);
    c.closePath();
    c.fillStyle = "#8fc4bb";
    c.fill();
    stroke(c, "#e3b566", 14);
    c.stroke();
    // a lamp, a vase of leaves and a bench
    c.fillStyle = "#f0c98a";
    c.beginPath();
    c.arc(312, 520, 62, 0, TAU);
    c.fill();
    stroke(c, "#c49150", 8);
    c.beginPath();
    c.moveTo(312, 582);
    c.lineTo(312, 920);
    c.stroke();
    c.fillStyle = "#c4603c";
    c.beginPath();
    c.moveTo(720, 920);
    c.bezierCurveTo(668, 820, 712, 744, 748, 730);
    c.lineTo(742, 690);
    c.lineTo(792, 690);
    c.lineTo(786, 730);
    c.bezierCurveTo(822, 744, 866, 820, 814, 920);
    c.fill();
    c.fillStyle = "#cfe0b8";
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.3;
      c.beginPath();
      c.ellipse(767 + Math.cos(a) * 130, 650 + Math.sin(a) * 160, 20, 62, a + Math.PI / 2, 0, TAU);
      c.fill();
    }
    c.fillStyle = "#d9a45c";
    c.fillRect(250, 914, 580, 14);
  });
}

/** Reeded glass from x0 to x1: each flute shows a wider slice of what is behind it, squeezed. */
function reeded(c: CanvasRenderingContext2D, src: HTMLCanvasElement, x0: number, x1: number, on: number) {
  const fw = 36;
  c.save();
  c.beginPath();
  c.rect(x0, Y0, x1 - x0, Y1 - Y0);
  c.clip();
  for (let x = x0; x < x1; x += fw) {
    c.drawImage(src, (x - fw * 0.65) * RES, Y0 * RES, fw * 2.3 * RES, (Y1 - Y0) * RES, x, Y0, fw, Y1 - Y0);
    c.fillStyle = hGrad(c, x, x + fw, [
      [0, "rgba(0,18,22,.55)"],
      [0.28, rgba("#e9fffb", 0.2 + 0.1 * on)],
      [0.55, "rgba(180,240,232,.05)"],
      [1, "rgba(0,18,22,.45)"],
    ]);
    c.fillRect(x, Y0, fw, Y1 - Y0);
  }
  c.fillStyle = "rgba(14,62,70,.3)";
  c.fillRect(x0, Y0, x1 - x0, Y1 - Y0);
  c.restore();
}

/** One sliding panel from a to b, with its brass frame and pull. */
function panel(c: CanvasRenderingContext2D, src: HTMLCanvasElement, a: number, b: number, dir: number, on: number, dim: number, pal: FilmPalette) {
  reeded(c, src, Math.max(a, X0), Math.min(b, X1), on);
  c.fillStyle = rgba(pal.sky[0], dim);
  c.fillRect(a, Y0, b - a, Y1 - Y0);
  stroke(c, brass(c, a, Y0, b, Y1, pal), 9);
  c.strokeRect(a + 4, Y0 + 4, b - a - 8, Y1 - Y0 - 8);
  const hx = dir < 0 ? b - 30 : a + 30;
  c.lineCap = "round";
  stroke(c, brass(c, hx - 5, 560, hx + 5, 720, pal), 9);
  c.beginPath();
  c.moveTo(hx, 570);
  c.lineTo(hx, 720);
  c.stroke();
  c.lineCap = "butt";
}

export const fluted: Room = {
  stars: { share: 0, to: 0 },
  draw(env) {
    const { c, ft, t, s, pal, art, left, right } = env;
    const on = appear(ft, MIDNIGHT, MIDNIGHT + 0.9);
    const open = E.inOut(seg(ft, INTRO, 7.9));
    const hours = hoursLit(ft);
    // reeds on the wall either side, running on to the edges of a wide screen
    c.save();
    c.globalAlpha = appear(ft, 0, 1.0);
    const first = 20 - Math.ceil(Math.max(0, 20 - left) / 64) * 64;
    for (let x = first; x < Math.max(W, right); x += 64) {
      if (x > 110 && x < 910) continue;
      c.fillStyle = hGrad(c, x, x + 44, [
        [0, rgba(bodyOf(pal), 0.5)],
        [1, "rgba(0,0,0,.35)"],
      ]);
      c.fillRect(x, 170, 44, 900);
    }
    c.restore();
    additive(c, () => oval(c, 540, 640, 620, 560, pal.lit, 0.1 * hours + 0.16 * on));

    const src = behindGlass();
    c.save();
    c.beginPath();
    c.rect(X0, Y0, X1 - X0, Y1 - Y0);
    c.clip();
    c.drawImage(src, 0, 0, W, H);
    c.fillStyle = rgba(pal.sky[0], lerp(0.78, 0.12, Math.max(hours * 0.55, on)));
    c.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    additive(c, () => {
      glow(c, 312, 520, 240, pal.lit, 0.3 * hours + 0.3 * on);
      glow(c, 540, 620, 420, pal.lit, 0.26 * on);
    });
    if (open > 0) {
      c.fillStyle = rgba(pal.sky[0], 0.42 * open);
      c.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    }
    // the two reeded panels slide into the wall
    const mid = (X0 + X1) / 2;
    const move = open * 372;
    const dim = lerp(0.5, 0, Math.max(hours * 0.6, on));
    for (const dir of [-1, 1]) {
      const a = dir < 0 ? X0 - move : mid + move;
      const b = a + (X1 - X0) / 2;
      if (b > X0 && a < X1) panel(c, src, a, b, dir, on, dim, pal);
    }
    c.restore();
    stroke(c, brass(c, X0, Y0, X1, Y1, pal), 16);
    c.strokeRect(X0 - 8, Y0 - 8, X1 - X0 + 16, Y1 - Y0 + 16);
    stroke(c, rgba(metalOf(pal), 0.5), 2.5);
    c.strokeRect(X0 - 30, Y0 - 30, X1 - X0 + 60, Y1 - Y0 + 60);
    // twelve slats of light over the frame
    for (let i = 0; i < 12; i++) {
      const x = 222 + i * 56;
      const k = hour(ft, i);
      c.fillStyle = rgba(mix("#173b40", "#fff0cd", k), 1);
      c.fillRect(x, 154, 22, 8);
      if (k > 0) additive(c, () => oval(c, x + 11, 160, 40, 30, pal.lit, 0.75 * k));
    }

    drawYear(env, 540, 610, 200, { color: "#e8fffb", warm: "#fff1d4", glowCol: pal.lit, alpha: appear(ft, 2.4, 3.3) * yearLeft(env, 6.45, 6.9) });
    const inK = E.out(seg(ft, 7.0, 7.9));
    if (art && inK > 0) {
      const pl = plate(art, 234, 320, 250);
      const k = lerp(0.93, 1, inK);
      c.save();
      c.translate(540, 610);
      c.scale(k, k);
      c.globalAlpha = inK;
      additive(c, () => glow(c, 0, 0, 440, pal.lit, 0.44));
      c.save();
      dropShadow(c, s, 40, 16);
      fillPlate(c, pl, art.disc);
      c.restore();
      fillPlate(c, pl, ground(c, art, pl.logo.y, pl.logo.h));
      rimPlate(c, pl, brass(c, -pl.hw, -pl.hh, pl.hw, pl.hh, pal), 9);
      plateLogo(c, art, pl, appear(ft, 7.2, 7.95));
      c.restore();
    }
    motes(c, pal.lit, t, { x0: 220, x1: 860, y0: 260, y1: 1030, n: 24, a: 0.36 * on, seed: 99 });
  },
};
