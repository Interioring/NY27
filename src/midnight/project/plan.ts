/**
 * Floor Plan: a flat's ground floor plan draws itself in ivory on a charcoal board, walls
 * first, then doors swinging, then furniture. Twelve ceiling lights come on one an hour
 * across the home; at midnight the dining pendant lights, every room warms and light spills
 * out of the windows onto the night. The year is the living room's label, set inside the
 * rug; a studio's logo is stamped there in its place.
 */
import {
  E,
  FONT_UI,
  INTRO,
  TAU,
  additive,
  appear,
  arcPts,
  backdrop,
  drawArt,
  drawYear,
  glow,
  ground,
  hGrad,
  hour,
  lit,
  logoBox,
  mix,
  motes,
  noShadow,
  partial,
  poly,
  rgb,
  rgba,
  seg,
  shadow,
  vGrad,
  yearLeft,
  type LogoArt,
  type Pt,
  type Room,
  type RoomEnv,
} from "./kit.ts";

// The board and its ink, the film's own (the greeting's words keep the app's palette)
const TOP = "#0b0a0d";
const BOTTOM = "#191512";
const LINE = "#e9e1d1";
const LIT = "#ffc477";
const WARM = "#ffdca6";
/** A lit bulb's heart. */
const BULB = "#fff5dc";

type Pts = ReadonlyArray<Pt>;
/** A line the pen draws: [from, to, line width, points, dash]. */
type Line = readonly [number, number, number, Pts, number[]?];

/** A rectangle's outline for the pen, closed. */
const rect = (x: number, y: number, w: number, h: number): Pts => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
  [x, y],
];
/** A circle's outline for the pen, from its top, in n steps. */
const circ = (cx: number, cy: number, r: number, n: number) => arcPts(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + TAU, n);

/** The walls: [x, y, w, h, drawn from]. */
const WALLS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  // outer: top (window gaps 220–330, 720–860)
  [120, 300, 100, 18, 0.45],
  [330, 300, 390, 18, 0.55],
  [860, 300, 100, 18, 0.65],
  // right (window 650–880)
  [942, 318, 18, 332, 0.75],
  [942, 880, 18, 130, 0.85],
  // bottom (sliding door 330–750)
  [120, 992, 210, 18, 0.95],
  [750, 992, 210, 18, 1.0],
  // left (front door 880–970)
  [120, 318, 18, 562, 1.05],
  [120, 970, 18, 22, 1.15],
  // inside: the long wall (doors 165–235, 455–515; kitchen open 640–940)
  [138, 555, 27, 10, 1.25],
  [235, 555, 220, 10, 1.3],
  [515, 555, 125, 10, 1.4],
  [425, 318, 10, 237, 1.35],
  [590, 318, 10, 237, 1.45],
];
/** The windows: [x, y, w, h, which way the glass runs]. */
const WINDOWS: ReadonlyArray<readonly [number, number, number, number, "h" | "v"]> = [
  [220, 300, 110, 18, "h"],
  [720, 300, 140, 18, "h"],
  [942, 650, 18, 230, "v"],
];

const SWING = [6, 6];

/** A dining chair round the table, square to it. */
function chair(i: number): Line {
  const a = (i / 6) * TAU + Math.PI / 6;
  const cx = 858 + Math.cos(a) * 68;
  const cy = 778 + Math.sin(a) * 68;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const px = -uy;
  const py = ux;
  const hw = 12;
  const hd = 9;
  const start = [cx - px * hw - ux * hd, cy - py * hw - uy * hd] as const;
  const seat: Pts = [
    start,
    [cx + px * hw - ux * hd, cy + py * hw - uy * hd],
    [cx + px * hw + ux * hd, cy + py * hw + uy * hd],
    [cx - px * hw + ux * hd, cy - py * hw + uy * hd],
    start,
  ];
  return [2.45 + i * 0.05, 2.8 + i * 0.05, 2, seat];
}

/** Furniture and fittings, in the order the pen draws them over each other. */
const FURNITURE: ReadonlyArray<Line> = [
  // doors: leaf and swing
  [1.55, 1.9, 2.4, [[235, 560], [235, 490]]],
  [1.7, 2.15, 1.4, arcPts(235, 560, 70, Math.PI, Math.PI * 1.5, 18), SWING],
  [1.6, 1.95, 2.4, [[515, 560], [515, 500]]],
  [1.75, 2.2, 1.4, arcPts(515, 560, 60, Math.PI, Math.PI * 1.5, 16), SWING],
  [1.65, 2.0, 2.4, [[138, 970], [228, 970]]],
  [1.8, 2.25, 1.4, arcPts(138, 970, 90, -Math.PI / 2, 0, 20), SWING],
  // sliding door
  [1.5, 1.9, 2, rect(330, 996, 222, 7)],
  [1.6, 2.0, 2, rect(528, 1000, 222, 7)],
  // bedroom: bed, pillows, the turned-back cover, nightstands, wardrobe
  [1.9, 2.5, 2.6, rect(198, 322, 152, 168)],
  [2.2, 2.6, 2, rect(210, 332, 60, 30)],
  [2.25, 2.65, 2, rect(278, 332, 60, 30)],
  [2.3, 2.75, 1.8, [[198, 404], [350, 404]]],
  [2.4, 2.8, 1.8, [[300, 404], [350, 444]]],
  [2.05, 2.45, 2, rect(160, 326, 32, 32)],
  [2.1, 2.5, 2, rect(356, 326, 32, 32)],
  [2.15, 2.6, 2, rect(142, 392, 42, 150)],
  [2.35, 2.75, 1.4, [[142, 392], [184, 542]]],
  // bath: WC, basin, shower
  [2.0, 2.4, 2, rect(446, 324, 50, 16)],
  [2.1, 2.55, 2, circ(471, 360, 19, 24)],
  [2.15, 2.6, 2, rect(522, 324, 62, 62)],
  [2.35, 2.75, 1.4, [[522, 324], [584, 386]]],
  [2.4, 2.8, 1.4, [[584, 324], [522, 386]]],
  [2.2, 2.65, 2, rect(440, 456, 46, 84)],
  [2.35, 2.75, 1.6, circ(463, 498, 13, 18)],
  // kitchen: counters, hob, sink, fridge, island and stools
  [1.95, 2.55, 2.4, [[606, 380], [878, 380], [878, 520], [936, 520], [936, 324], [606, 324], [606, 380]]],
  [2.1, 2.5, 2, rect(612, 328, 60, 48)],
  [2.25, 2.65, 1.4, [[612, 328], [672, 376]]],
  ...(
    [
      [704, 342],
      [740, 342],
      [704, 366],
      [740, 366],
    ] as const
  ).map(([x, y], i): Line => [2.3 + i * 0.05, 2.65 + i * 0.05, 1.6, circ(x, y, 9, 16)]),
  [2.3, 2.7, 2, rect(796, 332, 70, 40)],
  [2.4, 2.75, 1.4, [[831, 332], [831, 372]]],
  [2.3, 2.75, 2.4, rect(680, 430, 170, 60)],
  ...[700, 765, 830].map((x, i): Line => [2.5 + i * 0.06, 2.85 + i * 0.06, 1.8, circ(x, 516, 13, 18)]),
  // living: rug, sofa, armchairs, side table, floor lamp
  [2.2, 3.0, 1.6, rect(300, 662, 480, 256), [16, 10]],
  [2.1, 2.7, 2.6, [[372, 926], [708, 926], [708, 988], [372, 988], [372, 926]]],
  [2.4, 2.8, 1.8, [[394, 926], [394, 968], [686, 968], [686, 926]]],
  [2.55, 2.85, 1.4, [[488, 926], [488, 968]]],
  [2.6, 2.9, 1.4, [[592, 926], [592, 968]]],
  [2.3, 2.75, 2.4, rect(322, 590, 62, 58)],
  [2.45, 2.8, 1.6, [[322, 604], [384, 604]]],
  [2.35, 2.8, 2.4, rect(696, 590, 62, 58)],
  [2.5, 2.85, 1.6, [[696, 604], [758, 604]]],
  [2.5, 2.85, 2, circ(340, 958, 17, 20)],
  [2.55, 2.9, 2, circ(737, 958, 15, 20)],
  [2.7, 2.95, 1.4, [[726, 947], [748, 969]]],
  [2.72, 2.97, 1.4, [[748, 947], [726, 969]]],
  // entry: console, plant
  [2.2, 2.6, 2, rect(142, 620, 26, 170)],
  [2.3, 2.7, 2, circ(212, 630, 24, 24)],
  // dining: round table and six chairs
  [2.2, 2.7, 2.6, circ(858, 778, 44, 34)],
  ...[0, 1, 2, 3, 4, 5].map((i) => chair(i)),
  // balcony: edges, railing, planters
  [2.3, 2.7, 2, [[300, 1010], [300, 1076], [780, 1076], [780, 1010]]],
  [2.5, 2.9, 2, circ(332, 1044, 15, 20)],
  [2.55, 2.95, 2, circ(748, 1044, 15, 20)],
];

/** The plants' leaves: [cx, cy, r]. */
const PLANTS: ReadonlyArray<readonly [number, number, number]> = [
  [212, 630, 24],
  [332, 1044, 15],
  [748, 1044, 15],
];

/** The twelve ceiling lights, in the order they come on; the twelfth is the dining pendant. */
const LIGHTS: ReadonlyArray<readonly [number, number]> = [
  [212, 900],
  [300, 640],
  [300, 940],
  [398, 500],
  [398, 400],
  [545, 500],
  [642, 470],
  [862, 548],
  [780, 640],
  [780, 940],
  [540, 1046],
  [858, 778],
];
/** How far the warm light falls from each. */
const POOL = [120, 130, 130, 120, 110, 95, 120, 110, 130, 130, 90, 220];

/** The rooms, for the midnight wash: [x, y, w, h]. */
const ROOMS: ReadonlyArray<readonly [number, number, number, number]> = [
  [138, 318, 287, 237],
  [435, 318, 155, 237],
  [600, 318, 342, 237],
  [138, 565, 804, 427],
];

const LABELS: ReadonlyArray<readonly [string, number, number]> = [
  ["BEDROOM", 282, 532],
  ["BATH", 553, 428],
  ["KITCHEN", 765, 414],
  ["DINING", 858, 888],
  ["ENTRY", 214, 858],
  ["BALCONY", 540, 1100],
];
/** The dimension string's figures, centred between its ticks. */
const DIMENSIONS: ReadonlyArray<readonly [string, number]> = [
  ["3720", 275],
  ["1980", 512],
  ["4380", 778],
];

export const plan: Room = {
  stars: { share: 0, to: 0 },
  draw(env) {
    const { c, ft, t } = env;
    const on = lit(ft, 1.1);
    c.save();
    // the board
    backdrop(env, [
      [0, TOP],
      [1, BOTTOM],
    ]);
    glow(c, 540, 680, 760, "#3a2c1c", 0.45);
    // a dot grid, faint
    const ga = appear(ft, 0, 1.2) * 0.16;
    if (ga > 0) {
      c.fillStyle = rgba(LINE, ga);
      for (let gx = 80; gx <= 1000; gx += 40) for (let gy = 180; gy <= 1100; gy += 40) c.fillRect(gx - 1.2, gy - 1.2, 2.4, 2.4);
    }

    const ink = mix(LINE, WARM, on * 0.7);

    // light: the wash in each room, the pools under the lights, the spill from the windows
    const lights = LIGHTS.map((_, i) => hour(ft, i, 0.45));
    additive(c, () => {
      if (on > 0) {
        c.beginPath();
        for (const [x, y, w, h] of ROOMS) c.rect(x, y, w, h);
        c.fillStyle = rgba(LIT, 0.075 * on);
        c.fill();
        // light falling out of the windows and the open doors onto the night
        c.fillStyle = vGrad(c, 300, 274, [
          [0, rgba(LIT, 0.28 * on)],
          [1, rgba(LIT, 0)],
        ]);
        c.beginPath();
        poly(c, [[220, 300], [330, 300], [342, 276], [208, 276]], true);
        c.fill();
        c.beginPath();
        poly(c, [[720, 300], [860, 300], [874, 276], [706, 276]], true);
        c.fill();
        c.fillStyle = hGrad(c, 960, 1030, [
          [0, rgba(LIT, 0.3 * on)],
          [1, rgba(LIT, 0)],
        ]);
        c.beginPath();
        poly(c, [[960, 650], [960, 880], [1030, 900], [1030, 630]], true);
        c.fill();
        c.fillStyle = vGrad(c, 1010, 1078, [
          [0, rgba(LIT, 0.26 * on)],
          [1, rgba(LIT, 0.05 * on)],
        ]);
        c.fillRect(300, 1010, 480, 66);
      }
      LIGHTS.forEach(([x, y], i) => {
        const k = lights[i];
        if (k <= 0) return;
        const big = i === 11;
        const r = POOL[i] * (0.7 + 0.3 * k) * (1 + 0.18 * on);
        glow(c, x, y, r, LIT, (big ? 0.4 : 0.3) * k * (1 + 0.25 * on));
        glow(c, x, y, big ? 42 : 26, WARM, 0.85 * k);
      });
    });

    // the walls: outlined by the pen, then filled solid
    c.lineCap = "round";
    c.lineJoin = "round";
    for (const [x, y, w, h, from] of WALLS) {
      const k = seg(ft, from, from + 0.5);
      if (k <= 0) continue;
      const f = appear(ft, from + 0.35, from + 0.9);
      if (f > 0) {
        c.fillStyle = rgba(ink, 0.9 * f);
        c.fillRect(x, y, w, h);
      }
      c.strokeStyle = rgba(ink, 0.95);
      c.lineWidth = 2.4;
      const head = partial(c, rect(x, y, w, h), E.inOut(k));
      if (head) additive(c, () => glow(c, head[0], head[1], 30, LIT, 0.9));
    }
    // windows: frame and glass
    const wa = appear(ft, 1.3, 1.8);
    if (wa > 0) {
      c.strokeStyle = rgba(ink, 0.85 * wa);
      c.lineWidth = 1.6;
      for (const [x, y, w, h, way] of WINDOWS) {
        c.strokeRect(x, y, w, h);
        c.beginPath();
        if (way === "h") {
          c.moveTo(x, y + h / 2);
          c.lineTo(x + w, y + h / 2);
        } else {
          c.moveTo(x + w / 2, y);
          c.lineTo(x + w / 2, y + h);
        }
        c.stroke();
      }
      if (on > 0)
        additive(c, () => {
          c.fillStyle = rgba(LIT, 0.55 * on);
          for (const [x, y, w, h] of WINDOWS) c.fillRect(x + 2, y + 2, w - 4, h - 4);
        });
    }

    // furniture and fittings
    for (const [a, b, w, pts, dash] of FURNITURE) {
      const k = seg(ft, a, b);
      if (k <= 0) continue;
      c.strokeStyle = rgba(ink, dash ? 0.6 : 0.86);
      c.lineWidth = w;
      if (dash) c.setLineDash(dash);
      const head = partial(c, pts, E.inOut(k));
      if (dash) c.setLineDash([]);
      if (head) additive(c, () => glow(c, head[0], head[1], 22, LIT, 0.7));
    }
    // leaves
    const la = appear(ft, 2.7, 3.3);
    if (la > 0) {
      c.strokeStyle = rgba(ink, 0.7 * la);
      c.lineWidth = 1.5;
      PLANTS.forEach(([x, y, r], pi) => {
        const n = r > 20 ? 7 : 5;
        for (let j = 0; j < n; j++) {
          const a = (j / n) * TAU + pi;
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(x + Math.cos(a + 0.5) * r * 0.9, y + Math.sin(a + 0.5) * r * 0.9, x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25);
          c.stroke();
        }
      });
    }
    // balcony railing posts
    const ra = appear(ft, 2.6, 3.1);
    if (ra > 0) {
      c.strokeStyle = rgba(ink, 0.5 * ra);
      c.lineWidth = 1.4;
      c.beginPath();
      for (let x = 320; x <= 760; x += 40) {
        c.moveTo(x, 1070);
        c.lineTo(x, 1082);
      }
      c.moveTo(300, 1082);
      c.lineTo(780, 1082);
      c.stroke();
    }

    // the ceiling lights' symbols; the twelfth is the pendant over the table
    const sa = appear(ft, 2.6, 3.2);
    if (sa > 0)
      LIGHTS.forEach(([x, y], i) => {
        const k = lights[i];
        const big = i === 11;
        const r = big ? 15 : 11;
        c.strokeStyle = rgba(k > 0 ? mix(ink, WARM, k) : ink, 0.85 * sa);
        c.lineWidth = 1.8;
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.moveTo(x - r - 6, y);
        c.lineTo(x + r + 6, y);
        c.moveTo(x, y - r - 6);
        c.lineTo(x, y + r + 6);
        c.stroke();
        if (big) {
          c.beginPath();
          c.arc(x, y, r + 9, 0, TAU);
          c.stroke();
        }
        if (k > 0) {
          c.fillStyle = rgba(BULB, k);
          c.beginPath();
          c.arc(x, y, r - 3, 0, TAU);
          c.fill();
        }
      });

    // the sheet's marks: title, north point, dimensions, room names
    c.textBaseline = "alphabetic";
    const ma = appear(ft, 1.6, 2.4);
    if (ma > 0) {
      c.globalAlpha = ma;
      c.font = `500 22px ${FONT_UI}`;
      c.letterSpacing = "5px";
      c.fillStyle = rgba(ink, 0.78);
      c.textAlign = "left";
      c.fillText("GROUND FLOOR PLAN  ·  1 : 50", 120, 214);
      c.letterSpacing = "0px";
      // north point
      c.strokeStyle = rgba(ink, 0.8);
      c.lineWidth = 2;
      c.beginPath();
      c.arc(930, 204, 24, 0, TAU);
      c.stroke();
      c.fillStyle = rgba(ink, 0.85);
      c.beginPath();
      poly(c, [[930, 184], [940, 214], [930, 207], [920, 214]], true);
      c.fill();
      c.font = `600 18px ${FONT_UI}`;
      c.textAlign = "center";
      c.fillText("N", 930, 172);
      // dimension string along the top
      c.strokeStyle = rgba(ink, 0.6);
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(120, 262);
      c.lineTo(960, 262);
      for (const x of [120, 430, 595, 960]) {
        c.moveTo(x, 252);
        c.lineTo(x, 272);
        c.moveTo(x - 7, 269);
        c.lineTo(x + 7, 255);
      }
      c.stroke();
      c.font = `500 18px ${FONT_UI}`;
      c.fillStyle = rgba(ink, 0.7);
      for (const [figure, x] of DIMENSIONS) c.fillText(figure, x, 254);
      c.globalAlpha = 1;
    }
    const lb = appear(ft, 2.4, 3.1);
    if (lb > 0) {
      c.globalAlpha = lb;
      c.font = `500 19px ${FONT_UI}`;
      c.letterSpacing = "4px";
      c.textAlign = "center";
      c.fillStyle = rgba(ink, 0.62);
      for (const [label, x, y] of LABELS) c.fillText(label, x, y);
      c.letterSpacing = "0px";
      c.globalAlpha = 1;
    }

    // the living room's label: the year, set in the rug
    const ya = appear(ft, 2.4, 3.3) * yearLeft(env);
    if (ya > 0) {
      c.font = `500 20px ${FONT_UI}`;
      c.letterSpacing = "5px";
      c.textAlign = "center";
      c.fillStyle = rgba(ink, 0.7 * ya);
      c.fillText("LIVING  ·  32 m²", 540, 712);
      c.letterSpacing = "0px";
      drawYear(c, ft, 540, 866, 170, { alpha: ya, s: env.s, color: mix(LINE, "#fff1d6", on), glow: LIT, glowA: 0.25 + 0.5 * on, glowR: 26 + 20 * on });
    }

    // the gold dust drifts under the stamp, so a logo on a dark ground of its own stays clean
    if (ft > 5.8) motes(c, LIT, t, [320, 760, 640, 990], 12, 0.4 * on, 4);
    // a studio's logo, stamped into the rug where the year was
    if (env.art) stamp(env, env.art);
    c.restore();
  },
};

/** The logo on its own ground in a double-ruled stamp, the pen drawing the rule round, the logo wiped in. */
function stamp(env: RoomEnv, art: LogoArt) {
  const { c, ft } = env;
  const k = seg(ft, INTRO, 7.4);
  if (k <= 0) return;
  const box = logoBox(art, 330, 160);
  const bw = box.w + 90;
  const bh = box.h + 70;
  const x = 540 - bw / 2;
  const y = 790 - bh / 2;
  c.save();
  c.globalAlpha = appear(ft, 6.75, 7.3);
  shadow(c, "rgba(0,0,0,.55)", 40, 0, 14, env.s);
  c.fillStyle = ground(c, art, 790, box.h);
  c.fillRect(x, y, bw, bh);
  noShadow(c);
  c.restore();
  // the stamp's double rule, drawn round by the pen
  c.strokeStyle = rgba(LIT, 1);
  c.lineWidth = 3;
  const head = partial(c, rect(x - 12, y - 12, bw + 24, bh + 24), E.inOut(k));
  if (head) additive(c, () => glow(c, head[0], head[1], 30, LIT, 0.9));
  // the inner rule: dark on a light ground, light on a dark one
  c.save();
  c.globalAlpha = appear(ft, 7.1, 7.6);
  c.strokeStyle = isDark(art.disc) ? "rgba(255,255,255,.35)" : "rgba(36,48,44,.35)";
  c.lineWidth = 1.5;
  c.strokeRect(x + 10, y + 10, bw - 20, bh - 20);
  c.restore();
  const wipe = E.inOut(seg(ft, 7.0, 7.9));
  if (wipe <= 0) return;
  c.save();
  c.beginPath();
  c.rect(x, y, bw * wipe, bh);
  c.clip();
  drawArt(c, art, 540, 790, box.w, box.h);
  c.restore();
}

/** Whether a plate's colour ("#rrggbb" or "rgb(…)") is dark (as rooms/kit.ts's isDark). */
function isDark(fill: string) {
  const [r, g, b] = fill.startsWith("#") ? rgb(fill) : (fill.match(/\d+/g) ?? []).map(Number);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 110;
}
