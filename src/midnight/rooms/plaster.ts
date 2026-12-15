/**
 * Lime Plaster: sienna plaster goes on in trowel strokes between walnut slats. Twelve
 * brass pins light in a circle, a cove comes on at midnight and washes the wall, and a
 * recess forms where a brass inlay draws round the studio's logo.
 */
import {
  H,
  INTRO,
  RES,
  TAU,
  W,
  additive,
  appear,
  arcPts,
  brass,
  drawYear,
  dropShadow,
  E,
  fillPlate,
  glow,
  ground,
  hGrad,
  hour,
  layWall,
  lerp,
  lit,
  mix,
  motes,
  mulberry32,
  partial,
  pin,
  plaster as surface,
  plate,
  plateLogo,
  rgba,
  rimPlate,
  rr,
  seg,
  shade,
  stroke,
  tracePlate,
  vGrad,
  wall,
  wood,
  yearLeft,
  bodyOf,
  type Plate,
  type Room,
} from "./kit.ts";

/** The trowel's strokes, seeded once. */
const TROWELS = Array.from({ length: 11 }, (_, i) => {
  const r = mulberry32(300 + i);
  const x = 200 + r() * 680;
  const y = 250 + r() * 720;
  const radius = 120 + r() * 240;
  const from = r() * TAU;
  return { pts: arcPts(x, y, radius, from, from + 0.9 + r() * 1.3, 30), w: 46 + r() * 86, at: 0.4 + i * 0.27, dark: i % 3 === 0 };
});

/** The round plate the wall shows before the recess takes the logo's shape. */
const ROUNDEL: Plate = { shape: "medallion", hw: 236, hh: 236, logo: { x: 0, y: 0, w: 0, h: 0 }, unit: 236 };
const CY = 560;

export const plaster: Room = {
  stars: { share: 0, to: H },
  draw(env) {
    const { c, ft, t, s, pal, art } = env;
    const on = lit(ft, 1.0);
    layWall(env, wall("plaster", () => surface("t:sienna", W, 970, "#8a3f22", 7), 130, 1100), appear(ft, 0, 0.9));
    c.save();
    c.beginPath();
    c.rect(0, 130, W, 930);
    c.clip();
    c.lineCap = "round";
    for (const tr of TROWELS) {
      const k = E.inOut(seg(ft, tr.at, tr.at + 0.75));
      stroke(c, tr.dark ? "rgba(40,10,0,.13)" : "rgba(255,206,168,.09)", tr.w);
      partial(c, tr.pts, k);
      stroke(c, tr.dark ? "rgba(30,6,0,.2)" : "rgba(255,226,200,.2)", 3);
      partial(
        c,
        tr.pts.map(([x, y]) => [x, y - tr.w * 0.4] as const),
        k,
      );
    }
    c.restore();
    shade(env, pal.sky[0], lerp(0.6, 0.36, on));

    // wall washers from a cove
    c.fillStyle = "rgba(12,4,0,.75)";
    c.beginPath();
    rr(c, 204, 150, 672, 20, 4);
    c.fill();
    if (on > 0)
      additive(c, () => {
        c.fillStyle = rgba(pal.lit, 0.95 * on);
        c.fillRect(214, 166, 652, 4);
        for (const x of [300, 540, 780]) {
          c.save();
          c.translate(x, 168);
          c.scale(1, 3.2);
          const g = c.createRadialGradient(0, 0, 0, 0, 0, 250);
          g.addColorStop(0, rgba(pal.lit, 0.42 * on));
          g.addColorStop(0.55, rgba(pal.lit, 0.13 * on));
          g.addColorStop(1, rgba(pal.lit, 0));
          c.fillStyle = g;
          c.beginPath();
          c.arc(0, 0, 250, 0, Math.PI);
          c.fill();
          c.restore();
        }
      });

    // walnut slats either side
    const timber = wood("t:slat", 200, 970, "#4b2913", 31);
    c.save();
    c.globalAlpha = appear(ft, 0.3, 1.5);
    for (const x0 of [0, 912]) {
      c.fillStyle = vGrad(c, 180, 1100, [
        [0, "rgba(14,5,0,0)"],
        [0.1, "rgba(14,5,0,.85)"],
        [0.86, "rgba(14,5,0,.85)"],
        [1, "rgba(14,5,0,0)"],
      ]);
      c.fillRect(x0, 180, 168, 920);
      for (let i = 0; i < 4; i++) {
        const x = x0 + 6 + i * 42;
        c.drawImage(timber, i * 34 * RES, 0, 30 * RES, 970 * RES, x, 200, 30, 860);
        c.fillStyle = hGrad(c, x, x + 30, [
          [0, rgba(pal.lit, 0.08 + 0.2 * on)],
          [1, "rgba(0,0,0,.5)"],
        ]);
        c.fillRect(x, 200, 30, 860);
      }
    }
    c.restore();

    // console, vase and branch
    const rim = rgba(pal.lit, 0.25 + 0.6 * on);
    c.save();
    c.globalAlpha = appear(ft, 1.4, 2.8);
    c.fillStyle = "#2a1206";
    c.beginPath();
    rr(c, 270, 992, 540, 22, 5);
    c.fill();
    c.fillRect(312, 1012, 14, 82);
    c.fillRect(754, 1012, 14, 82);
    stroke(c, rim, 2.5);
    c.beginPath();
    c.moveTo(274, 993);
    c.lineTo(806, 993);
    c.stroke();
    c.fillStyle = "#3a190a";
    c.beginPath();
    c.moveTo(322, 992);
    c.bezierCurveTo(286, 940, 312, 878, 344, 866);
    c.lineTo(340, 844);
    c.lineTo(368, 844);
    c.lineTo(364, 866);
    c.bezierCurveTo(396, 878, 422, 940, 386, 992);
    c.fill();
    stroke(c, rim, 2);
    c.stroke();
    stroke(c, "#1f0c03", 4);
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(354, 848);
    c.quadraticCurveTo(330, 760, 252, 708);
    c.moveTo(346, 800);
    c.quadraticCurveTo(318, 736, 330, 668);
    c.stroke();
    c.fillStyle = "#241005";
    for (const [x, y, a] of [
      [262, 712, 0.5],
      [284, 734, -0.7],
      [306, 748, 0.9],
      [330, 672, 0.1],
      [320, 700, -0.8],
      [334, 732, 0.8],
      [240, 696, 1.2],
    ] as const) {
      c.beginPath();
      c.ellipse(x, y, 8, 20, a, 0, TAU);
      c.fill();
    }
    c.fillStyle = "#4a2010";
    c.fillRect(690, 974, 84, 18);
    c.fillRect(700, 958, 70, 16);
    c.beginPath();
    c.arc(735, 940, 18, 0, TAU);
    c.fillStyle = brass(c, 717, 922, 753, 958, pal);
    c.fill();
    c.restore();

    // the roundel pressed into the wall, taking the logo's shape
    const pl = art ? plate(art, 232, 300, 236) : ROUNDEL;
    const inset = appear(ft, 1.9, 3.0);
    const morph = art ? E.inOut(seg(ft, INTRO, 7.2)) : 0;
    const host = morph < 0.5 ? ROUNDEL : pl;
    c.save();
    c.translate(540, CY);
    c.save();
    c.globalAlpha = inset * Math.abs(1 - 2 * morph);
    fillPlate(c, host, "rgba(40,12,2,.45)");
    // the recess's inner shadow: everything outside its edge casts into it
    c.beginPath();
    tracePlate(c, host);
    c.clip();
    dropShadow(c, s, 30, 16, 0.75);
    c.beginPath();
    c.rect(-700, -700, 1400, 1400);
    tracePlate(c, host);
    c.fillStyle = "#000";
    c.fill("evenodd");
    c.restore();
    drawYear(env, 0, 0, 180, { color: mix(bodyOf(pal), "#ffcfa8", 0.45), warm: "#ffe0b8", alpha: appear(ft, 2.4, 3.3) * yearLeft(env, INTRO, 7.0), carve: true });
    if (art && morph > 0.5) {
      c.save();
      c.globalAlpha = appear(ft, 6.95, 7.55);
      fillPlate(c, pl, ground(c, art, pl.logo.y, pl.logo.h));
      c.restore();
      plateLogo(c, art, pl, appear(ft, 7.2, 7.95));
      // the brass inlay draws itself round
      const len = 4 * (pl.hw + pl.hh);
      c.save();
      c.setLineDash([len, len]);
      c.lineDashOffset = len * (1 - E.inOut(seg(ft, 7.0, 8.0)));
      rimPlate(c, pl, brass(c, -pl.hw, -pl.hh, pl.hw, pl.hh, pal), 9, 2);
      c.restore();
    }
    c.restore();

    // twelve brass pins mark the hours round the roundel
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + ((i + 1) / 12) * TAU;
      const k = hour(ft, i);
      const x = 540 + Math.cos(a) * 300;
      const y = CY + Math.sin(a) * 300;
      c.save();
      c.globalAlpha = inset * (1 - 0.45 * morph);
      pin(c, x, y, 6, pal);
      c.restore();
      if (k > 0) additive(c, () => glow(c, x, y, 30, pal.lit, 0.75 * k * (1 - 0.5 * morph)));
    }
    motes(c, pal.lit, t, { x0: 220, x1: 860, y0: 200, y1: 900, n: 24, a: 0.34 * on, seed: 33 });
  },
};
