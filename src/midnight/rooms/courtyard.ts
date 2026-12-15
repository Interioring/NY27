/**
 * Courtyard Light: an open courtyard at dusk. A shaft of light crosses the wall like a
 * sundial while twelve lamps come on along the water; at midnight the niche fills with
 * light, and the studio's logo rises into it.
 */
import {
  INTRO,
  TAU,
  W,
  additive,
  appear,
  archPath,
  bodyOf,
  clamp01,
  drawYear,
  dropShadow,
  E,
  fillPlate,
  glow,
  ground,
  hour,
  lerp,
  lit,
  metalOf,
  mix,
  motes,
  mulberry32,
  oval,
  plaster,
  plate,
  plateLogo,
  rgba,
  rimPlate,
  seg,
  stroke,
  vGrad,
  yearLeft,
  type Room,
  type Rgb,
} from "./kit.ts";

/** The planting's green. */
const SAGE: Rgb = [150, 176, 140];

const LEAVES = (() => {
  const r = mulberry32(61);
  const olive: Array<[number, number, number, number]> = [];
  const broad: Array<[number, number, number, number]> = [];
  for (let i = 0; i < 170; i++) {
    const a = r() * TAU;
    const q = Math.sqrt(r());
    olive.push([196 + Math.cos(a) * q * 150, 640 + Math.sin(a) * q * 165, r() * Math.PI, 13 + r() * 13]);
  }
  for (let i = 0; i < 12; i++) broad.push([900 + (r() - 0.5) * 150, 750 + r() * 210, (i - 6) * 0.23 + (r() - 0.5) * 0.3, 90 + r() * 80]);
  return { olive, broad };
})();

export const courtyard: Room = {
  stars: { share: 1, to: 420 },
  draw(env) {
    const { c, ft, t, s, pal, art, left, right } = env;
    const on = lit(ft, 1.0);
    const tex = plaster("t:terracotta", 760, 640, "#9a4d35", 17);
    // the side walls run on to the edges of a wide screen
    const out = Math.min(0, left, W - right);
    c.save();
    c.globalAlpha = appear(ft, 0, 1.0);
    // a slim moon over the open court
    c.beginPath();
    c.arc(812, 244, 38, 0, TAU);
    c.fillStyle = "#f4e6d4";
    c.fill();
    c.beginPath();
    c.arc(796, 232, 35, 0, TAU);
    c.fillStyle = pal.sky[1];
    c.fill();
    // back wall and side walls
    c.drawImage(tex, 180, 370, 720, 640);
    c.fillStyle = rgba(pal.sky[1], lerp(0.72, 0.42, on));
    c.fillRect(180, 370, 720, 640);
    for (const dir of [1, -1]) {
      const X = (x: number) => (dir === 1 ? x : W - x);
      c.save();
      c.beginPath();
      c.moveTo(X(out), 270);
      c.lineTo(X(0), 270);
      c.lineTo(X(180), 370);
      c.lineTo(X(180), 1010);
      c.lineTo(X(0), 1100);
      c.lineTo(X(out), 1100);
      c.closePath();
      c.clip();
      for (let k = 0; -k * 200 >= out - 200; k++) c.drawImage(tex, X(-k * 200) - (dir === 1 ? 0 : 200), 270, 200, 840);
      c.fillStyle = rgba(pal.sky[0], lerp(0.82, 0.62, on));
      c.fillRect(out - 40, 260, W - 2 * out + 80, 860);
      c.restore();
      stroke(c, rgba(pal.lit, 0.2 + 0.35 * on), 2.5);
      c.beginPath();
      c.moveTo(X(out), 270);
      c.lineTo(X(0), 270);
      c.lineTo(X(180), 370);
      c.lineTo(540, 370);
      c.stroke();
    }
    c.restore();
    // the sundial sweep
    const sweep = seg(ft, 3.6, 5.6);
    if (sweep > 0 && sweep < 1)
      additive(c, () => {
        c.beginPath();
        c.rect(180, 370, 720, 640);
        c.clip();
        const x = lerp(60, 1040, E.inOut(sweep));
        c.beginPath();
        c.moveTo(x - 30, 370);
        c.lineTo(x + 110, 370);
        c.lineTo(x - 90, 1010);
        c.lineTo(x - 230, 1010);
        c.closePath();
        c.fillStyle = rgba(pal.lit, 0.22 * Math.sin(Math.PI * sweep));
        c.fill();
      });
    // the niche
    c.save();
    c.beginPath();
    archPath(c, 330, 750, 420, 940);
    c.closePath();
    c.fillStyle = "rgba(30,12,10,.62)";
    c.fill();
    c.clip();
    additive(c, () => oval(c, 540, 940, 330, 520, pal.lit, 0.18 * appear(ft, 2, 3.4) + 0.5 * on));
    c.restore();
    c.beginPath();
    archPath(c, 330, 750, 420, 940);
    stroke(c, rgba(mix(bodyOf(pal), pal.lit, on), 0.95), 7);
    c.stroke();
    c.fillStyle = "#4a241c";
    c.fillRect(312, 938, 456, 16);
    if (on > 0) additive(c, () => oval(c, 540, 660, 520, 430, pal.lit, 0.16 * on));

    // planting
    const leaf = (x: number, y: number, a: number, rx: number, ry: number, k: number) => {
      c.beginPath();
      c.ellipse(x, y, rx, ry, a, 0, TAU);
      c.fillStyle = rgba(mix("#0e1612", SAGE, 0.12 + 0.34 * on * k), 1);
      c.fill();
    };
    c.save();
    c.globalAlpha = appear(ft, 0.7, 2.4);
    stroke(c, "#1b120f", 13);
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(196, 1012);
    c.quadraticCurveTo(180, 860, 206, 740);
    c.moveTo(194, 880);
    c.quadraticCurveTo(150, 790, 118, 724);
    c.stroke();
    LEAVES.olive.forEach(([x, y, a, l], i) => leaf(x + Math.sin(t * 0.8 + i) * 2.5, y, a, l, l * 0.34, clamp01((y - 480) / 330)));
    stroke(c, "#14201a", 5);
    LEAVES.broad.forEach(([x, y, a, l], i) => {
      const sway = Math.sin(t * 0.6 + i) * 0.015;
      c.beginPath();
      c.moveTo(900, 1000);
      c.quadraticCurveTo(900 + a * 40, y + 60, x, y);
      c.stroke();
      leaf(x + Math.sin(a) * l * 0.4, y - Math.cos(a) * l * 0.4, a + sway, l * 0.3, l * 0.52, 0.8);
      stroke(c, rgba(SAGE, 0.14 + 0.4 * on), 1.6);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.sin(a) * l * 0.85, y - Math.cos(a) * l * 0.85);
      c.stroke();
      stroke(c, "#14201a", 5);
    });
    c.fillStyle = "#5a2b1e";
    c.beginPath();
    c.moveTo(150, 960);
    c.lineTo(246, 960);
    c.lineTo(232, 1024);
    c.lineTo(164, 1024);
    c.fill();
    c.beginPath();
    c.moveTo(852, 966);
    c.lineTo(950, 966);
    c.lineTo(934, 1030);
    c.lineTo(868, 1030);
    c.fill();
    c.restore();
    additive(c, () => {
      oval(c, 198, 1008, 150, 90, pal.lit, 0.34 * on);
      oval(c, 900, 1012, 160, 96, pal.lit, 0.34 * on);
    });

    // the water, and twelve small lamps along its edge
    c.fillStyle = vGrad(c, 1018, 1102, [
      [0, "rgba(10,10,28,.95)"],
      [1, "rgba(10,10,28,0)"],
    ]);
    c.fillRect(276, 1018, 528, 84);
    additive(c, () => {
      for (let i = 0; i < 9; i++) {
        const y = 1028 + i * 8;
        const w = (300 - i * 16) * (0.75 + 0.25 * Math.sin(t * 2 + i * 1.7));
        c.fillStyle = rgba(pal.lit, (0.06 + 0.3 * on) * (1 - i / 10));
        c.fillRect(540 - w / 2 + Math.sin(t * 1.3 + i) * 7, y, w, 2.6);
      }
    });
    for (let i = 0; i < 12; i++) {
      const x = 290 + (i * 500) / 11;
      const k = hour(ft, i);
      c.fillStyle = rgba(mix("#4a3020", "#fff0d0", k), 1);
      c.beginPath();
      c.arc(x, 1012, 6, 0, TAU);
      c.fill();
      if (k > 0) additive(c, () => glow(c, x, 1012, 34, pal.lit, 0.8 * k));
    }

    drawYear(env, 540, 668, 160, { color: pal.ink, warm: "#fff1dc", glowCol: pal.lit, alpha: appear(ft, 2.4, 3.3) * yearLeft(env, INTRO, 7.1) });
    const inK = E.out(seg(ft, 6.8, 7.8));
    if (art && inK > 0) {
      const pl = plate(art, 176, 192, 214);
      c.save();
      c.translate(540, 690 + (1 - inK) * 30);
      c.globalAlpha = inK;
      additive(c, () => glow(c, 0, 0, 340, pal.lit, 0.36));
      c.save();
      dropShadow(c, s, 34, 14);
      fillPlate(c, pl, art.disc);
      c.restore();
      fillPlate(c, pl, ground(c, art, pl.logo.y, pl.logo.h));
      rimPlate(c, pl, rgba(metalOf(pal), 0.9), 4, 8);
      plateLogo(c, art, pl, appear(ft, 7.1, 7.9));
      c.restore();
    }
    motes(c, pal.lit, t, { x0: 240, x1: 840, y0: 420, y1: 990, n: 22, a: 0.5 * on, seed: 66 });
  },
};
