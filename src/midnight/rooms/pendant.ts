/**
 * Pendant Hour: a brass ring chandelier lowers into a panelled room, its twelve opal
 * globes coming on one an hour. At midnight the room opens up, and the opal pane in
 * the ring takes the shape of the studio's logo and lights it from behind.
 */
import {
  H,
  INTRO,
  TAU,
  additive,
  appear,
  brass,
  drawYear,
  dropShadow,
  E,
  fillPlate,
  glow,
  ground,
  hour,
  hoursLit,
  lit,
  metalOf,
  mix,
  motes,
  oval,
  plate,
  plateLogo,
  rgba,
  rimPlate,
  rr,
  seg,
  stroke,
  yearLeft,
  type Room,
} from "./kit.ts";

export const pendant: Room = {
  stars: { share: 0, to: H },
  draw(env) {
    const { c, ft, t, s, pal, art } = env;
    const on = lit(ft);
    const metal = metalOf(pal);
    const warm = hoursLit(ft);
    // panelled wall
    c.save();
    c.globalAlpha = appear(ft, 0.1, 1.4);
    for (const x of [50, 300, 560, 820]) {
      for (const [inset, a] of [
        [0, 0.2],
        [20, 0.12],
      ] as const) {
        stroke(c, rgba(mix(metal, pal.lit, warm), a + 0.12 * warm), 2);
        c.strokeRect(x + inset, 180 + inset, 210 - inset * 2, 690 - inset * 2);
        c.strokeRect(x + inset, 900 + inset, 210 - inset * 2, 170 - inset * 2);
      }
    }
    c.restore();
    additive(c, () => oval(c, 540, 620, 640, 600, pal.lit, 0.24 * warm + 0.1 * on));

    const drop = (1 - E.out(seg(ft, 0.4, 3.4))) * -260;
    const sway = Math.sin(t * 0.7) * 3 * (1 - on * 0.6);
    const cx = 540 + sway;
    const cy = 610 + drop;
    const R = 362;
    stroke(c, rgba(metal, 0.85), 2.5);
    for (const a of [-Math.PI / 2, Math.PI * 0.83, Math.PI * 0.17]) {
      c.beginPath();
      c.moveTo(540, 96);
      c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      c.stroke();
    }
    c.beginPath();
    c.ellipse(540, 96, 74, 18, 0, 0, TAU);
    c.fillStyle = brass(c, 466, 78, 614, 114, pal);
    c.fill();
    c.beginPath();
    c.arc(cx, cy, R, 0, TAU);
    stroke(c, brass(c, cx - R, cy - R, cx + R, cy + R, pal), 12);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, R - 20, 0, TAU);
    stroke(c, rgba(metal, 0.45), 2);
    c.stroke();

    // the twelve globes, clockwise from one o'clock
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + ((i + 1) / 12) * TAU;
      const k = hour(ft, i, 0.35);
      const x = cx + Math.cos(a) * R;
      const y = cy + Math.sin(a) * R;
      const r = i === 11 ? 48 : 38;
      if (k > 0) additive(c, () => glow(c, x, y, 170 + 50 * on, pal.lit, 0.42 * k + 0.1 * on));
      const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
      g.addColorStop(0, rgba(mix("#8a7d78", "#fffdf6", k), 1));
      g.addColorStop(0.7, rgba(mix("#4a3d40", "#ffe7c4", k), 1));
      g.addColorStop(1, rgba(mix("#2a2025", "#f0b978", k), 1));
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fillStyle = g;
      c.fill();
      c.beginPath();
      rr(c, x - 13, y - r - 11, 26, 16, 4);
      c.fillStyle = brass(c, x - 13, y - r - 11, x + 13, y - r + 5, pal);
      c.fill();
    }

    // the opal pane in the middle: the year, then the studio
    const swap = art ? E.inOut(seg(ft, INTRO, 7.6)) : 0;
    c.save();
    c.translate(cx, cy);
    if (swap < 1) {
      c.save();
      c.globalAlpha = (1 - swap) * appear(ft, 1.8, 3.0);
      c.save();
      dropShadow(c, s, 40, 14);
      c.beginPath();
      c.arc(0, 0, 222, 0, TAU);
      c.fillStyle = rgba(mix("#2b1f25", "#fbeedd", on), 1);
      c.fill();
      c.restore();
      c.beginPath();
      c.arc(0, 0, 222, 0, TAU);
      stroke(c, brass(c, -222, -222, 222, 222, pal), 9);
      c.stroke();
      c.restore();
    }
    drawYear(env, 0, 0, 176, { color: pal.ink, warm: "#3c2418", alpha: appear(ft, 2.4, 3.3) * yearLeft(env, INTRO, 7.1) });
    if (art && swap > 0) {
      const pl = plate(art, 228, 270, 240);
      const k = 0.9 + 0.1 * E.back(swap);
      c.globalAlpha = swap;
      c.scale(k, k);
      additive(c, () => glow(c, 0, 0, 390, pal.lit, 0.3));
      c.save();
      dropShadow(c, s, 40, 14);
      fillPlate(c, pl, art.disc);
      c.restore();
      fillPlate(c, pl, ground(c, art, pl.logo.y, pl.logo.h));
      rimPlate(c, pl, brass(c, -pl.hw, -pl.hh, pl.hw, pl.hh, pal), 10);
      rimPlate(c, pl, rgba(metal, 0.55), 2, 18);
      plateLogo(c, art, pl, appear(ft, 7.0, 7.9));
    }
    c.restore();

    // the table beneath
    c.save();
    c.globalAlpha = appear(ft, 1.0, 2.4);
    c.fillStyle = rgba(mix("#170e10", "#2c1c18", on), 1);
    c.beginPath();
    rr(c, 210, 1040, 660, 18, 9);
    c.fill();
    c.fillRect(262, 1056, 12, 44);
    c.fillRect(806, 1056, 12, 44);
    c.beginPath();
    c.ellipse(540, 1030, 74, 20, 0, 0, Math.PI);
    c.fill();
    stroke(c, rgba(pal.lit, 0.7 * warm), 2.5);
    c.beginPath();
    c.moveTo(214, 1041);
    c.lineTo(866, 1041);
    c.stroke();
    c.restore();
    additive(c, () => oval(c, 540, 1046, 380, 46, pal.lit, 0.34 * on));
    motes(c, pal.lit, t, { x0: 200, x1: 880, y0: 250, y1: 1000, n: 30, a: 0.36 * on, seed: 23 });
  },
};
