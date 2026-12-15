/**
 * Twelve Steps: a flight of lime plaster climbs, one tread lighting with each hour, to an
 * arched niche on the landing, where the studio's logo takes the year's place.
 */
import {
  INTRO,
  MIDNIGHT,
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
  hour,
  hoursLit,
  metalOf,
  mix,
  motes,
  oval,
  partial,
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

const STEP = { x0: 20, run: 34, rise: 32, foot: 1100 };
/** The niche's centre line. */
const NICHE = 668;

export const stairs: Room = {
  stars: { share: 0.75, to: 300 },
  draw(env) {
    const { c, ft, t, s, pal, art, right } = env;
    const on = appear(ft, MIDNIGHT, MIDNIGHT + 0.9);
    const { x0, run, rise, foot } = STEP;
    const landing = foot - 12 * rise;
    const endX = x0 + 12 * run;
    const hours = hoursLit(ft);
    const body = bodyOf(pal);
    const far = Math.max(W, right);
    additive(c, () => oval(c, 670, 470, 560, 520, pal.lit, 0.08 * hours + 0.14 * on));

    // the niche on the landing
    const nl = NICHE - 216;
    const nr = NICHE + 216;
    c.save();
    c.globalAlpha = appear(ft, 0.6, 2.0);
    c.beginPath();
    archPath(c, nl, nr, 214, landing);
    c.closePath();
    c.save();
    c.fillStyle = "rgba(8,9,24,.6)";
    c.fill();
    c.clip();
    additive(c, () => oval(c, NICHE, landing, 300, 520, pal.lit, 0.1 * hours + 0.46 * on));
    c.restore();
    c.beginPath();
    archPath(c, nl, nr, 214, landing);
    stroke(c, rgba(mix(body, "#fff3dc", on), 0.9), 9);
    c.stroke();
    c.beginPath();
    archPath(c, nl - 26, nr + 26, 188, landing);
    stroke(c, rgba(body, 0.3), 2.5);
    c.stroke();
    c.restore();

    // the stair, one solid of lime plaster
    c.save();
    c.globalAlpha = appear(ft, 0.2, 1.4);
    c.beginPath();
    c.moveTo(x0, foot);
    for (let i = 0; i < 12; i++) {
      c.lineTo(x0 + i * run, foot - (i + 1) * rise);
      c.lineTo(x0 + (i + 1) * run, foot - (i + 1) * rise);
    }
    c.lineTo(far, landing);
    c.lineTo(far, foot + 4);
    c.closePath();
    c.fillStyle = vGrad(c, landing, foot, [
      [0, rgba(mix(pal.sky[2], body, 0.34 + 0.3 * on), 1)],
      [1, rgba(mix(pal.sky[2], body, 0.05), 0)],
    ]);
    c.fill();
    c.restore();
    for (let i = 0; i < 12; i++) {
      const y = foot - (i + 1) * rise;
      const a = x0 + i * run;
      const k = hour(ft, i);
      stroke(c, rgba(mix(body, "#fff3d8", k), 0.55 + 0.45 * k), 3 + 2 * k);
      c.save();
      c.globalAlpha = appear(ft, 0.3 + i * 0.09, 1.0 + i * 0.09);
      c.beginPath();
      c.moveTo(a - 4, y);
      c.lineTo(a + run + 4, y);
      c.stroke();
      c.restore();
      if (k > 0) additive(c, () => oval(c, a + run / 2, y + 12, 52, 30, pal.lit, 0.62 * k + 0.14 * on));
    }
    c.save();
    c.globalAlpha = appear(ft, 1.2, 2.2);
    stroke(c, rgba(mix(body, "#fff3d8", on), 0.8), 4);
    c.beginPath();
    c.moveTo(endX, landing);
    c.lineTo(far, landing);
    c.stroke();
    c.restore();

    // a brass handrail climbs with you
    c.save();
    c.lineCap = "round";
    const rail: Array<[number, number]> = [
      [x0 - 10, foot - 150],
      [endX - 14, landing - 134],
      [endX + 6, landing - 144],
      [endX + 34, landing - 146],
    ];
    stroke(c, brass(c, 0, landing - 160, endX, foot - 120, pal), 10);
    partial(c, rail, E.inOut(seg(ft, 1.6, 3.4)));
    stroke(c, rgba(metalOf(pal), 0.8), 3.5);
    for (let i = 1; i < 12; i += 2) {
      const px = x0 + i * run + run / 2;
      const py = foot - (i + 1) * rise;
      const ry = foot - 150 - ((px - (x0 - 10)) / (endX - 14 - (x0 - 10))) * (foot - 150 - (landing - 134));
      c.globalAlpha = appear(ft, 2.0 + i * 0.08, 2.6 + i * 0.08);
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(px, ry);
      c.stroke();
    }
    c.restore();

    // a tall vessel with one branch
    c.save();
    c.globalAlpha = appear(ft, 1.8, 3.0);
    c.fillStyle = rgba(mix("#141228", "#b9785a", 0.3 + 0.4 * on), 1);
    c.beginPath();
    c.moveTo(958, landing);
    c.bezierCurveTo(918, landing - 80, 936, landing - 170, 962, landing - 186);
    c.lineTo(958, landing - 212);
    c.lineTo(998, landing - 212);
    c.lineTo(994, landing - 186);
    c.bezierCurveTo(1022, landing - 170, 1040, landing - 80, 998, landing);
    c.fill();
    stroke(c, rgba(mix("#4a4468", body, on), 0.9), 3.5);
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(978, landing - 210);
    c.bezierCurveTo(986, landing - 320, 950, landing - 370, 966, landing - 450);
    c.moveTo(975, landing - 300);
    c.quadraticCurveTo(1010, landing - 350, 1024, landing - 398);
    c.stroke();
    c.restore();

    drawYear(env, NICHE, 490, 152, { color: pal.ink, warm: "#fff2da", glowCol: pal.lit, alpha: appear(ft, 2.4, 3.3) * yearLeft(env, INTRO, 7.1) });
    const inK = E.out(seg(ft, 6.8, 7.8));
    if (art && inK > 0) {
      const pl = plate(art, 178, 192, 210);
      c.save();
      c.translate(NICHE, 478 + (1 - inK) * 36);
      c.globalAlpha = inK;
      additive(c, () => glow(c, 0, 0, 360, pal.lit, 0.32));
      c.save();
      dropShadow(c, s, 34, 14);
      fillPlate(c, pl, art.disc);
      c.restore();
      fillPlate(c, pl, ground(c, art, pl.logo.y, pl.logo.h));
      rimPlate(c, pl, brass(c, -pl.hw, -pl.hh, pl.hw, pl.hh, pal), 7);
      plateLogo(c, art, pl, appear(ft, 7.1, 7.9));
      c.restore();
    }
    motes(c, pal.lit, t, { x0: 460, x1: 880, y0: 250, y1: 700, n: 20, a: 0.45 * on, seed: 101 });
  },
};
