/**
 * Drawing Set: an elevation of a living room draws itself on a drafting sheet, twelve
 * ticks count the hours along the year's dimension line, the drawing lights up warm at
 * midnight, and the studio's logo is plotted into the title block.
 */
import {
  FONT_UI,
  INTRO,
  MIDNIGHT,
  TAU,
  additive,
  appear,
  arcPts,
  archPath,
  drawArt,
  drawYear,
  dropShadow,
  E,
  glow,
  ground,
  hour,
  isDark,
  lit,
  logoBox,
  mix,
  motes,
  oval,
  partial,
  rgba,
  rr,
  seg,
  stroke,
  vGrad,
  yearLeft,
  type Pts,
  type Room,
} from "./kit.ts";

/** The elevation, line by line: [drawn from, to, line width, points]. */
const SHEET_LINES: ReadonlyArray<readonly [number, number, number, Pts]> = [
  [0.45, 1.15, 4, [[60, 1030], [1020, 1030]]],
  [0.6, 1.25, 2.5, [[60, 240], [1020, 240]]],
  [0.9, 1.9, 3.5, [[140, 1030], [140, 495], ...arcPts(235, 495, 95, Math.PI, TAU, 24), [330, 1030]]],
  [1.5, 2.1, 2, [[235, 401], [235, 1030]]],
  [1.6, 2.2, 2, [[140, 640], [330, 640]]],
  [1.7, 2.3, 2, [[140, 830], [330, 830]]],
  [1.35, 2.5, 3.5, [[362, 1006], [362, 868], [382, 848], [698, 848], [718, 868], [718, 1006]]],
  [1.8, 2.6, 3, [[362, 900], [330, 900], [330, 1006], [750, 1006], [750, 900], [718, 900]]],
  [2.1, 2.7, 2, [[362, 944], [718, 944]]],
  [2.3, 2.8, 2, [[480, 850], [480, 944]]],
  [2.35, 2.85, 2, [[600, 850], [600, 944]]],
  [2.5, 2.8, 2.5, [[344, 1006], [344, 1030]]],
  [2.55, 2.85, 2.5, [[736, 1006], [736, 1030]]],
  [1.7, 2.5, 2.5, [[835, 1030], [835, 762]]],
  [2.4, 2.9, 3, [[796, 762], [874, 762], [858, 690], [812, 690], [796, 762]]],
  [2.6, 3.1, 3, [[882, 1006], [882, 928], [1000, 928], [1000, 1006], [882, 1006]]],
  [3.0, 3.5, 2.5, [[912, 928], [906, 892], [920, 872], [920, 856], [938, 856], [938, 872], [952, 892], [946, 928]]],
  [3.2, 3.8, 2, [[929, 856], [918, 792], [886, 764]]],
  [3.35, 3.9, 2, [[929, 856], [950, 788], [984, 756]]],
  [3.4, 3.9, 1.5, [[294, 1048], [786, 1048]]],
  [1.0, 1.7, 2.5, [[856, 240], [856, 372]]],
  [1.6, 2.3, 3.5, [...arcPts(856, 422, 50, Math.PI, TAU, 20), [806, 422]]],
];

export const drawing: Room = {
  stars: { share: 0.25, to: 200 },
  draw(env) {
    const { c, ft, s, pal, art, t } = env;
    const on = lit(ft);
    // the sheet and its grid
    c.save();
    c.globalAlpha = appear(ft, 0, 1.1);
    stroke(c, rgba(pal.line, 0.075), 1.4);
    c.beginPath();
    for (let x = 100; x < 1020; x += 40) {
      c.moveTo(x, 150);
      c.lineTo(x, 1090);
    }
    for (let y = 190; y < 1090; y += 40) {
      c.moveTo(60, y);
      c.lineTo(1020, y);
    }
    c.stroke();
    stroke(c, rgba(pal.line, 0.42), 2.5);
    c.strokeRect(60, 150, 960, 940);
    c.restore();

    // midnight: the drawing's window, lamps and sofa light up
    if (on > 0)
      additive(c, () => {
        c.beginPath();
        archPath(c, 140, 330, 400, 1030);
        c.fillStyle = vGrad(c, 400, 1030, [
          [0, rgba(pal.lit, 0.42 * on)],
          [1, rgba(pal.lit, 0.08 * on)],
        ]);
        c.fill();
        for (const [x, y, w] of [
          [835, 764, 190],
          [856, 424, 170],
        ] as const) {
          c.beginPath();
          c.moveTo(x - 36, y);
          c.lineTo(x + 36, y);
          c.lineTo(x + w / 2 + 30, 1030);
          c.lineTo(x - w / 2 - 30, 1030);
          c.fillStyle = vGrad(c, y, 1030, [
            [0, rgba(pal.lit, 0.34 * on)],
            [1, rgba(pal.lit, 0.02)],
          ]);
          c.fill();
          glow(c, x, y, 90, pal.lit, 0.55 * on);
        }
        c.beginPath();
        rr(c, 362, 848, 356, 158, 22);
        c.fillStyle = rgba(pal.lit, 0.13 * on);
        c.fill();
        oval(c, 540, 1040, 470, 74, pal.lit, 0.34 * on);
      });

    // the linework, the pen's point glowing as it goes
    const ink = mix(pal.line, pal.lit, on);
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    for (const [a, b, w, pts] of SHEET_LINES) {
      stroke(c, rgba(ink, 0.9), w);
      const head = partial(c, pts, E.inOut(seg(ft, a, b)));
      if (head) additive(c, () => glow(c, head[0], head[1], 30, pal.line, 0.9));
    }
    // the sheet's marks and dimensions
    c.globalAlpha = appear(ft, 1.6, 2.4);
    c.font = `500 22px ${FONT_UI}`;
    c.letterSpacing = "4px";
    c.textAlign = "left";
    c.fillStyle = rgba(pal.line, 0.75);
    c.fillText("ELEVATION A  ·  LIVING", 90, 205);
    c.textAlign = "right";
    c.fillText("1 : 25", 990, 205);
    c.letterSpacing = "0px";
    c.globalAlpha = appear(ft, 2.6, 3.4);
    stroke(c, rgba(ink, 0.7), 1.8);
    c.beginPath();
    c.moveTo(140, 1070);
    c.lineTo(330, 1070);
    c.moveTo(140, 1056);
    c.lineTo(140, 1084);
    c.moveTo(330, 1056);
    c.lineTo(330, 1084);
    c.stroke();
    c.textAlign = "center";
    c.font = `500 20px ${FONT_UI}`;
    c.fillStyle = rgba(ink, 0.85);
    c.fillText("1800", 235, 1064);
    c.restore();

    // the year, dimensioned; twelve ticks count the hours along its string
    const ya = appear(ft, 2.4, 3.3) * yearLeft(env, 6.45, 6.85);
    if (ya > 0) {
      drawYear(env, 540, 590, 216, { color: pal.ink, warm: "#ffe3bd", glowCol: pal.lit, alpha: ya });
      stroke(c, rgba(ink, 0.8 * ya), 2);
      c.beginPath();
      c.moveTo(318, 726);
      c.lineTo(762, 726);
      for (const x of [318, 762]) {
        c.moveTo(x, 690);
        c.lineTo(x, 744);
        c.moveTo(x - 11, 737);
        c.lineTo(x + 11, 715);
      }
      c.stroke();
      for (let i = 0; i < 12; i++) {
        const k = hour(ft, i);
        const x = 340 + (i * 400) / 11;
        stroke(c, rgba(k > 0 ? mix(ink, pal.lit, k) : ink, (0.4 + 0.6 * k) * ya), 3 + 2 * k);
        c.beginPath();
        c.moveTo(x, 726 - 8 - 8 * k);
        c.lineTo(x, 726 + 8 + 8 * k);
        c.stroke();
        if (k > 0) additive(c, () => glow(c, x, 726, 26, pal.lit, 0.6 * k * ya));
      }
    }

    // the studio's title block
    const inK = seg(ft, INTRO, 7.25);
    if (art && inK > 0) {
      const box = logoBox(art, 460, 250);
      const bw = Math.max(420, box.w + 110);
      const lh = Math.max(180, box.h + 80);
      const fh = 58;
      const x = 540 - bw / 2;
      const y = 590 - (lh + fh) / 2;
      const dark = isDark(art.disc);
      c.save();
      c.globalAlpha = appear(ft, 6.8, 7.35);
      c.save();
      dropShadow(c, s, 44, 18);
      c.fillStyle = art.disc;
      c.fillRect(x, y, bw, lh + fh);
      c.restore();
      c.fillStyle = ground(c, art, y + lh / 2, box.h);
      c.fillRect(x, y, bw, lh + fh);
      c.restore();
      stroke(c, rgba(pal.lit, 1), 3);
      partial(
        c,
        [
          [x - 12, y - 12],
          [x + bw + 12, y - 12],
          [x + bw + 12, y + lh + fh + 12],
          [x - 12, y + lh + fh + 12],
          [x - 12, y - 12],
        ],
        E.inOut(inK),
      );
      c.save();
      c.globalAlpha = appear(ft, 7.3, 7.9);
      stroke(c, dark ? "rgba(255,255,255,.35)" : "rgba(30,24,16,.35)", 1.6);
      c.beginPath();
      c.moveTo(x, y + lh);
      c.lineTo(x + bw, y + lh);
      c.moveTo(x + bw / 3, y + lh);
      c.lineTo(x + bw / 3, y + lh + fh);
      c.moveTo(x + (bw * 2) / 3, y + lh);
      c.lineTo(x + (bw * 2) / 3, y + lh + fh);
      c.stroke();
      c.fillStyle = dark ? "rgba(255,255,255,.72)" : "rgba(30,24,16,.68)";
      c.font = `600 19px ${FONT_UI}`;
      c.letterSpacing = "2px";
      c.textAlign = "center";
      ["SHEET 01", "SCALE 1:1", "REV. A"].forEach((label, i) => c.fillText(label, x + (bw * (i + 0.5)) / 3, y + lh + 36));
      c.letterSpacing = "0px";
      c.restore();
      // plotted in, left to right
      const wipe = E.inOut(seg(ft, 7.0, 7.9));
      c.save();
      c.beginPath();
      c.rect(x, y, bw * wipe, lh);
      c.clip();
      drawArt(c, art, 540, y + lh / 2, box.w, box.h);
      c.restore();
      if (wipe > 0 && wipe < 1) {
        stroke(c, rgba(pal.glow, 0.9), 3);
        c.beginPath();
        c.moveTo(x + bw * wipe, y - 12);
        c.lineTo(x + bw * wipe, y + lh);
        c.stroke();
      }
    }
    if (ft > MIDNIGHT) motes(c, pal.lit, t, { x0: 760, x1: 940, y0: 460, y1: 1000, n: 14, a: 0.45 * on, seed: 3 });
  },
};
