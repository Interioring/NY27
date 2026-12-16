/**
 * Material Board: travertine, marble, brass, walnut, terracotta, bouclé, cane and linen
 * settle onto a studio's pinboard one by one, round a card that turns, at midnight, to
 * the studio's logo.
 */
import type { FilmPalette } from "../palettes.ts";
import {
  MIDNIGHT,
  TAU,
  W,
  E,
  additive,
  appear,
  brass,
  clamp01,
  drawArt,
  drawYear,
  dropShadow,
  flip,
  ground,
  hour,
  layer,
  layWall,
  lerp,
  linen,
  logoBox,
  marble,
  metalOf,
  mix,
  mulberry32,
  oval,
  pin,
  plaster,
  rgba,
  rr,
  seg,
  shade,
  stroke,
  travertine,
  wall,
  wood,
  type Room,
} from "./kit.ts";

type Swatch = "travertine" | "marble" | "walnut" | "terracotta" | "boucle" | "cane" | "linen";

function swatchArt(kind: Swatch) {
  return layer(`swatch:${kind}`, 320, 320, (c) => {
    if (kind === "travertine") c.drawImage(travertine("t:sw-trav", 320, 320, "#c4a47c"), 0, 0, 320, 320);
    else if (kind === "marble") c.drawImage(marble("t:sw-marble", 320, 320, "#1d5a44", "#dcefe3", 21), 0, 0, 320, 320);
    else if (kind === "walnut") c.drawImage(wood("t:sw-walnut", 320, 320, "#6a3f22", 24), 0, 0, 320, 320);
    else if (kind === "terracotta") c.drawImage(plaster("t:sw-terra", 320, 320, "#b65f3c", 27), 0, 0, 320, 320);
    else if (kind === "linen") c.drawImage(linen("t:sw-linen", 320, 320, "#7c8a72", 29), 0, 0, 320, 320);
    else if (kind === "boucle") {
      const r = mulberry32(677);
      c.fillStyle = "#d8ccb6";
      c.fillRect(0, 0, 320, 320);
      for (let i = 0; i < 1500; i++) {
        const x = r() * 320;
        const y = r() * 320;
        stroke(c, r() < 0.5 ? "rgba(255,250,238,.8)" : "rgba(120,100,74,.45)", 2.6);
        c.beginPath();
        c.arc(x, y, 3 + r() * 4, r() * TAU, r() * TAU + 4);
        c.stroke();
      }
    } else {
      c.fillStyle = "#3a2614";
      c.fillRect(0, 0, 320, 320);
      stroke(c, "#c99d5c", 6);
      for (let i = -320; i < 640; i += 26) {
        c.beginPath();
        c.moveTo(i, 0);
        c.lineTo(i + 320, 320);
        c.moveTo(i + 320, 0);
        c.lineTo(i, 320);
        c.stroke();
      }
      stroke(c, "rgba(233,196,134,.9)", 5);
      for (let i = 0; i < 320; i += 26) {
        c.beginPath();
        c.moveTo(0, i);
        c.lineTo(320, i);
        c.moveTo(i, 0);
        c.lineTo(i, 320);
        c.stroke();
      }
    }
  });
}

/** What is pinned where: kind, centre, size, tilt, and when it lands. */
const ITEMS: ReadonlyArray<readonly [Swatch | "brass" | "chips" | "ring", number, number, number, number, number, number]> = [
  ["travertine", 196, 372, 250, 250, -0.08, 0.5],
  ["marble", 878, 400, 226, 290, 0.07, 0.95],
  ["brass", 190, 664, 176, 176, 0.11, 1.4],
  ["walnut", 892, 738, 170, 300, -0.05, 1.85],
  ["terracotta", 234, 920, 236, 208, -0.11, 2.3],
  ["boucle", 846, 986, 258, 170, 0.06, 2.75],
  ["cane", 540, 1000, 226, 146, -0.03, 3.2],
  ["linen", 494, 222, 168, 150, -0.14, 3.75],
  ["chips", 700, 214, 190, 150, 0.1, 4.3],
  ["ring", 318, 196, 118, 118, 0, 4.85],
];

/** A brass ring, a fan of paint chips, or a sample of a material, about its own centre. */
function sample(c: CanvasRenderingContext2D, kind: (typeof ITEMS)[number][0], w: number, h: number, k: number, on: number, s: number, pal: FilmPalette) {
  if (kind === "ring") {
    dropShadow(c, s, 24, 14);
    c.beginPath();
    c.arc(0, 0, w / 2, 0, TAU);
    c.arc(0, 0, w / 2 - 17, 0, TAU, true);
    c.fillStyle = brass(c, -w / 2, -h / 2, w / 2, h / 2, pal);
    c.fill();
    return;
  }
  if (kind === "chips") {
    ["#e7dccb", "#c98d68", "#7e8b72", "#3f4a52"].forEach((col, i) => {
      c.save();
      c.rotate((i - 1.5) * 0.24);
      dropShadow(c, s, 14, 8, 0.45);
      c.beginPath();
      rr(c, -34, -h / 2, 68, h, 6);
      c.fillStyle = "#f4efe4";
      c.fill();
      c.shadowColor = "transparent";
      c.fillStyle = col;
      c.fillRect(-28, -h / 2 + 6, 56, h * 0.68);
      c.restore();
    });
    pin(c, 0, h / 2 - 16, 9, pal);
    return;
  }
  c.save();
  dropShadow(c, s, 26, lerp(30, 14, E.out(k)));
  c.fillStyle = "#222";
  c.fillRect(-w / 2, -h / 2, w, h);
  c.restore();
  if (kind === "brass") {
    c.fillStyle = brass(c, -w / 2, -h / 2, w / 2, h / 2, pal);
    c.fillRect(-w / 2, -h / 2, w, h);
  } else c.drawImage(swatchArt(kind), -w / 2, -h / 2, w, h);
  c.fillStyle = rgba("#140d06", lerp(0.42, 0.16, on));
  c.fillRect(-w / 2, -h / 2, w, h);
  stroke(c, "rgba(255,244,222,.22)", 2);
  c.strokeRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2);
}

export const board: Room = {
  stars: { share: 0, to: 0 },
  draw(env) {
    const { c, ft, t, s, pal, art } = env;
    const on = appear(ft, MIDNIGHT, MIDNIGHT + 0.9);
    layWall(env, wall("board", () => linen("t:board", W, 970, "#6e6253", 9), 130, 1100), appear(ft, 0, 1.0));
    shade(env, pal.sky[0], lerp(0.6, 0.42, on));
    for (const [kind, x, y, w, h, rot, at] of ITEMS) {
      const k = seg(ft, at, at + 0.75);
      if (k <= 0) continue;
      const e = E.back(k);
      const dx = x - 540;
      const dy = y - 620;
      const d = Math.hypot(dx, dy) || 1;
      c.save();
      c.globalAlpha = E.out(clamp01(k * 2));
      c.translate(x + (dx / d) * (1 - e) * 240, y + (dy / d) * (1 - e) * 240);
      c.rotate(rot + (1 - e) * 0.22 * (dx > 0 ? 1 : -1));
      const lift = 1 + (1 - E.out(k)) * 0.12;
      c.scale(lift, lift);
      sample(c, kind, w, h, k, on, s, pal);
      c.restore();
    }

    // pampas, in front
    c.save();
    c.globalAlpha = appear(ft, 2.9, 4.2);
    c.lineCap = "round";
    const r = mulberry32(71);
    for (let j = 0; j < 4; j++) {
      const tx = 96 + j * 34;
      const ty = 470 + j * 46;
      stroke(c, "rgba(206,180,134,.75)", 3);
      c.beginPath();
      c.moveTo(70, 1098);
      c.quadraticCurveTo(58 + j * 20, 780, tx, ty);
      c.stroke();
      for (let i = 0; i < 46; i++) {
        const y = ty + i * 3.1;
        const spread = Math.sin((i / 46) * Math.PI) * 30 + 6;
        const side = i % 2 ? 1 : -1;
        stroke(c, `rgba(233,212,170,${0.28 + r() * 0.4})`, 2);
        c.beginPath();
        c.moveTo(tx - i * 0.55, y);
        c.quadraticCurveTo(tx + side * spread * 0.6, y - 6, tx + side * spread + Math.sin(t * 1.2 + i) * 2, y - 16 - r() * 14);
        c.stroke();
      }
    }
    c.restore();

    const cardIn = appear(ft, 2.0, 2.9);
    // the window light falls from the upper left, soft on every side
    additive(c, () => {
      oval(c, 170, 400, 760, 640, pal.lit, 0.2 * on);
      oval(c, 540, 590, 420, 430, pal.lit, 0.18 * on);
    });

    // the card: the year on its face, the logo on its back
    const f = flip(env);
    const logo = f.back ? art : null;
    const box = logo ? logoBox(logo, 400, 290) : null;
    const w = box ? Math.max(380, box.w + 90) : 430;
    const h = box ? Math.max(300, box.h + 150) : 480;
    c.save();
    c.translate(540, 590 + (1 - cardIn) * 40);
    c.scale(f.sx, 1);
    c.globalAlpha = cardIn;
    c.save();
    dropShadow(c, s, 56, 26, 0.6);
    c.beginPath();
    rr(c, -w / 2, -h / 2, w, h, 6);
    c.fillStyle = logo && box ? ground(c, logo, 6, box.h) : "#f3ecdf";
    c.fill();
    c.restore();
    if (logo && box) drawArt(c, logo, 0, 6, box.w, box.h, 1);
    else {
      stroke(c, "rgba(90,70,44,.35)", 1.6);
      c.strokeRect(-w / 2 + 24, -h / 2 + 46, w - 48, h - 70);
      drawYear(env, 0, 8, 170, { color: "#4b3926", warm: "#3a2a18", alpha: appear(ft, 2.4, 3.3), carve: true });
      // the twelve hours, as pins across the foot of the card
      for (let i = 0; i < 12; i++) {
        const k = hour(ft, i);
        c.beginPath();
        c.arc(-154 + i * 28, 150, 5, 0, TAU);
        c.fillStyle = k > 0 ? rgba(mix("#c9bda8", metalOf(pal), k), 1) : "rgba(90,70,44,.22)";
        c.fill();
      }
    }
    pin(c, 0, -h / 2 + 24, 13, pal);
    c.restore();
  },
};
