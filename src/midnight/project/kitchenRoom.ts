/** The Modular Kitchen's room, bare at dusk and fitted and lit after midnight (see ./kitchenKit.ts). */
import { TAU, additive, css, hGrad, lerp, mix, mulberry32, noShadow, poly, pool, rgba, rr, shadow, vGrad, type Pt } from "./kit.ts";
import { VX, F, WALL, sx, sy, P, ZB, ZW, ZT, ZK, MOD, X0, col, TALL0, TOP, W0, CEIL, TH, PANEL, TILE_END, UPSTAND, tone, shape, box, DUSK, LIT, relight, oak, tiles, stripWash, strip, type C, type Light, type Rect } from "./kitchenKit.ts";
import { baseUnit, tallDrawers, oven, tallDoors, worktop, wallUnit, hood, glassUnit, hob, tap, kickboard } from "./kitchenUnits.ts";

// ——— The room ———

/** What a kitchen is built round: water, waste and gas, each with its valve. */
function stubs(c: C) {
  const pipe = (pts: Pt[], w: number, dark: string, light: string) => {
    for (const [wd, colour, d] of [[w, dark, 0], [w * 0.42, light, -w * 0.16]] as const) {
      c.save();
      c.translate(d, 0);
      c.beginPath();
      poly(c, pts);
      c.strokeStyle = colour;
      c.lineWidth = wd;
      c.lineJoin = "round";
      c.stroke();
      c.restore();
    }
  };
  const foot = sy(0);
  for (const [x, colour] of [[646, "#c0483a"], [688, "#4b7fb0"]] as const) {
    c.fillStyle = "rgba(40,16,16,.25)";
    c.fillRect(x + 6, 854, 8, foot - 854);
    pipe([[x, foot], [x, 856]], 9, "#6b6f78", "#e6ecf2");
    box(c, x - 9, 840, 18, 18, 4, vGrad(c, 840, 858, [[0, "#fff1c8"], [0.5, "#c99242"], [1, "#7e5220"]]));
    box(c, x - 14, 832, 28, 8, 4, colour);
  }
  pipe([[738, foot], [738, 866]], 20, "#a89c94", "#f0e8df");
  box(c, 725, 856, 26, 13, 4, vGrad(c, 856, 869, [[0, "#f4ece4"], [1, "#8d817a"]]));
  // a double socket for the hood and a boxed point for the hob
  box(c, 470, 838, 62, 42, 5, "#f6eee6");
  c.strokeStyle = "rgba(80,40,34,.4)";
  c.lineWidth = 1.6;
  c.stroke();
  for (const x of [486, 516]) {
    c.fillStyle = "#4a3a38";
    for (const [dx, dy] of [[0, -8], [-5, 4], [5, 4]] as const) {
      c.beginPath();
      c.arc(x + dx, 859 + dy, 2, 0, TAU);
      c.fill();
    }
  }
}

function plant(c: C, x: number, y: number, h: number, colour: string, seed: number, n: number) {
  const r = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / n - 0.5) * 2.1 + (r() - 0.5) * 0.3;
    const l = h * (0.6 + r() * 0.42);
    const [tx, ty] = [x + Math.cos(a) * l, y + Math.sin(a) * l + Math.abs(Math.cos(a)) * l * 0.2];
    const [mx, my] = [x + Math.cos(a) * l * 0.4, y + Math.sin(a) * l * 0.62];
    c.strokeStyle = tone(colour, 0.6);
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(mx, my, tx, ty);
    c.stroke();
    // herb leaves up the stem
    for (let q = 0; q < 5; q++) {
      const k = 0.4 + q * 0.15;
      const [px, py] = [lerp(lerp(x, mx, k), lerp(mx, tx, k), k), lerp(lerp(y, my, k), lerp(my, ty, k), k)];
      c.beginPath();
      c.ellipse(px + (q % 2 ? 4 : -4), py, 8.5 * (0.8 + r() * 0.5), 4.6, a + (q % 2 ? 0.8 : -0.8), 0, TAU);
      c.fillStyle = tone(colour, 0.74 + r() * 0.62);
      c.fill();
    }
  }
}

/** What makes it a home once it is fitted: a board, herbs, a pan on the hob, a bowl of fruit. */
export function styling(c: C) {
  // the chopping board leaning on the tiles
  c.save();
  c.translate(37, 676);
  c.rotate(0.045);
  shadow(c, "rgba(60,22,10,.5)", 10, 7, 6, 0.85);
  box(c, -34, -122, 62, 122, 10, tone("#a8703a", 0.8));
  noShadow(c);
  c.save();
  c.beginPath();
  rr(c, -37, -124, 62, 122, 10);
  c.clip();
  oak(c, -37, -124, 62, 122, 88, "#c98f55");
  c.restore();
  c.beginPath();
  c.arc(-6, -109, 6, 0, TAU);
  c.fillStyle = "#6d4a34";
  c.fill();
  c.restore();
  // herbs in a white pot
  const pot = { x: 52, y: 690 };
  pool(c, pot.x + 6, pot.y, 40, 8, "#3a1a10", 0.6);
  plant(c, pot.x, pot.y - 40, 54, "#5f8a4a", 8, 11);
  c.beginPath();
  poly(c, [[pot.x - 24, pot.y - 46], [pot.x + 24, pot.y - 46], [pot.x + 18, pot.y], [pot.x - 18, pot.y]], true);
  c.fillStyle = hGrad(c, pot.x - 24, pot.x + 24, [[0, "#cdbcae"], [0.35, "#fffaf2"], [1, "#a8958a"]]);
  c.fill();
  c.fillStyle = "rgba(90,50,36,.35)";
  c.fillRect(pot.x - 24, pot.y - 46, 48, 3);
  // the pan
  const pan = PAN;
  pool(c, pan.x, pan.y + 2, 52, 8, "#050203", 0.7);
  box(c, pan.x - 90, pan.y - 32, 56, 7, 3, vGrad(c, pan.y - 32, pan.y - 25, [[0, "#5b4a44"], [1, "#1d1413"]]));
  c.beginPath();
  rr(c, pan.x - 38, pan.y - 38, 76, 38, 9);
  c.fillStyle = hGrad(c, pan.x - 38, pan.x + 38, [[0, "#6f4320"], [0.22, "#f2b878"], [0.36, "#fff0d4"], [0.5, "#d98f50"], [1, "#7a441f"]]);
  c.fill();
  c.beginPath();
  c.ellipse(pan.x, pan.y - 37, 39, 5.4, 0, 0, TAU);
  c.fillStyle = "#3f2414";
  c.fill();
  c.strokeStyle = "#ffe2b4";
  c.lineWidth = 1.6;
  c.stroke();
  // the fruit
  const bowl = { x: 548, y: 688 };
  pool(c, bowl.x + 4, bowl.y, 62, 9, "#3a1a10", 0.65);
  for (const [dx, dy, rad, colour] of [[-27, -37, 17, "#e8a03c"], [27, -36, 17, "#f0b850"], [1, -44, 18, "#d9602c"], [-8, -31, 15, "#c9d06a"]] as const) {
    const g = c.createRadialGradient(bowl.x + dx - 5, bowl.y + dy - 7, 1, bowl.x + dx, bowl.y + dy, rad);
    g.addColorStop(0, tone(colour, 1.55));
    g.addColorStop(0.5, colour);
    g.addColorStop(1, tone(colour, 0.6));
    c.beginPath();
    c.arc(bowl.x + dx, bowl.y + dy, rad, 0, TAU);
    c.fillStyle = g;
    c.fill();
  }
  c.beginPath();
  c.moveTo(bowl.x - 56, bowl.y - 32);
  c.quadraticCurveTo(bowl.x - 42, bowl.y, bowl.x - 14, bowl.y);
  c.lineTo(bowl.x + 14, bowl.y);
  c.quadraticCurveTo(bowl.x + 42, bowl.y, bowl.x + 56, bowl.y - 32);
  c.quadraticCurveTo(bowl.x, bowl.y - 22, bowl.x - 56, bowl.y - 32);
  c.fillStyle = hGrad(c, bowl.x - 56, bowl.x + 56, [[0, "#45635c"], [0.3, "#a7c4b8"], [0.6, "#6e8f86"], [1, "#33504a"]]);
  c.fill();
}
/** Where the pan stands, for its steam. */
export const PAN = { x: sx(-0.56, 3.66), y: 674 } as const;

/** The bare room, across `r`: its wall and ceiling, */
function walls(c: C, r: Rect) {
  const [top, foot] = [sy(CEIL), sy(0)];
  c.fillStyle = vGrad(c, top, foot, [[0, "#d9b79f"], [0.12, "#ecd3c0"], [0.6, "#e6c9b5"], [1, "#d3b09a"]]);
  c.fillRect(r.x, top, r.w, foot - top);
  // plaster is never quite flat
  const q = mulberry32(77);
  for (let i = 0; i < 36; i++) {
    const [px, py, rx] = [r.x + q() * r.w, top + q() * (foot - top), 50 + q() * 130];
    pool(c, px, py, rx, rx * 0.4, q() < 0.5 ? "#fff6ea" : "#7a4a3a", 0.05);
  }
  c.fillStyle = vGrad(c, r.y, top, [[0, "#a98f82"], [0.55, "#d8c3b4"], [1, "#f4e6d9"]]);
  c.fillRect(r.x, r.y, r.w, top - r.y);
  // the shadow gap where the two meet
  c.fillStyle = "rgba(60,26,20,.5)";
  c.fillRect(r.x, top - 1, r.w, 4);
  c.fillStyle = vGrad(c, top + 3, top + 40, [[0, "rgba(60,26,20,.28)"], [1, "rgba(60,26,20,0)"]]);
  c.fillRect(r.x, top + 3, r.w, 37);
}
/** its splashback, */
function splashback(c: C, r: Rect) {
  tiles(c, r.x, TILE_END + 6, PANEL.y - TH, UPSTAND + 20);
  c.fillStyle = "rgba(70,30,22,.35)";
  c.fillRect(r.x, PANEL.y - TH - 2, TILE_END + 6 - r.x, 2);
}
/** its skirting and the chequered floor. */
function floor(c: C, r: Rect) {
  const [foot, x1] = [sy(0), r.x + r.w];
  // the skirting, to the right of the units and behind them
  c.fillStyle = vGrad(c, foot - 24, foot, [[0, "#fff4e8"], [0.12, "#e4cfbf"], [1, "#b99b88"]]);
  c.fillRect(r.x, foot - 24, r.w, 24);
  // the floor: 360 tiles laid square to the wall
  const step = 0.36;
  const n = Math.ceil(Math.max(Math.abs(r.x - VX), Math.abs(x1 - VX)) / ((step * F) / WALL)) + 1;
  for (let j = 0; j < 5; j++) {
    const [z0, z1] = [WALL - j * step, WALL - (j + 1) * step];
    for (let i = -n; i < n; i++) {
      const s = mulberry32((i + 60) * 53 + j * 977)();
      const dark = (i + j) & 1;
      const base = dark ? mix("#a35f49", "#8a4a38", s) : mix("#f3e8dc", "#e3d3c3", s);
      shape(c, [P(i * step, 0, z0), P((i + 1) * step, 0, z0), P((i + 1) * step, 0, z1), P(i * step, 0, z1)], css(base));
      c.strokeStyle = "rgba(70,34,26,.34)";
      c.lineWidth = 1.6;
      c.stroke();
    }
  }
  c.fillStyle = vGrad(c, foot, foot + 30, [[0, "rgba(40,14,12,.5)"], [1, "rgba(40,14,12,0)"]]);
  c.fillRect(r.x, foot, r.w, 30);
}

/** A switch by the kitchen's end: what turns the strip on. */
function switchPlate(c: C) {
  shadow(c, "rgba(60,24,16,.4)", 5, 2, 3, 0.85);
  box(c, 1036, 566, 34, 46, 4, "#fbf5ee");
  noShadow(c);
  box(c, 1042, 573, 22, 32, 3, vGrad(c, 573, 605, [[0, "#d9ccc0"], [1, "#fffaf4"]]));
}

/** The part of the kitchen past the frame's left edge: a wide screen sees a run that is already fitted. */
function wing(c: C, r: Rect) {
  // in the frame itself only the end of the last pair shows
  for (const i of r.x < -200 ? [-3, -2, -1] : [-1]) {
    baseUnit(c, i, i % 2 ? "drawers" : "doors", 90 + i * 5);
    wallUnit(c, i, 120 + i * 3, i === -1);
  }
}

/** The kitchen's floor carries it, faintly, upside down. */
function reflect(c: C, r: Rect, a: number) {
  const y = sy(0, ZK);
  c.save();
  c.beginPath();
  c.rect(r.x, y, r.w, r.y + r.h - y);
  c.clip();
  c.globalAlpha = a;
  c.translate(0, 2 * y);
  c.scale(1, -1);
  c.drawImage(c.canvas, r.x, r.y, r.w, r.h);
  c.restore();
}

/** The scene's own edges: it melts into the sky at its foot and its top, and at its sides on a wide screen. */
function melt(c: C, r: Rect) {
  c.save();
  c.globalCompositeOperation = "destination-in";
  c.fillStyle = vGrad(c, r.y, r.y + r.h, [
    [0, "rgba(0,0,0,0)"],
    [0.02, "rgba(0,0,0,0)"],
    [0.13, "#000"],
    [(1034 - r.y) / r.h, "#000"],
    [(1062 - r.y) / r.h, "rgba(0,0,0,.8)"],
    [(1092 - r.y) / r.h, "rgba(0,0,0,.42)"],
    [(1120 - r.y) / r.h, "rgba(0,0,0,.14)"],
    [(1152 - r.y) / r.h, "rgba(0,0,0,0)"],
    [1, "rgba(0,0,0,0)"],
  ]);
  c.fillRect(r.x, r.y, r.w, r.h);
  if (r.x < -200) {
    c.fillStyle = hGrad(c, r.x, r.x + r.w, [
      [0, "rgba(0,0,0,0)"],
      [0.03, "rgba(0,0,0,0)"],
      [(-80 - r.x) / r.w, "#000"],
      [(1130 - r.x) / r.w, "#000"],
      [0.97, "rgba(0,0,0,0)"],
      [1, "rgba(0,0,0,0)"],
    ]);
    c.fillRect(r.x, r.y, r.w, r.h);
  }
  c.restore();
}

/** A room is painted in parts, one after the other, so that no one call holds the page up (`partsLayer`). */
export type Part = (c: C, r: Rect) => void;
/** The light goes on in bands: laid over the whole room at once it would be the longest part of all. */
function lightOn(light: Light): readonly Part[] {
  const bands = 5;
  return Array.from({ length: bands }, (_, i): Part => (c, r) => relight(c, light, r, [i / bands, (i + 1) / bands]));
}

/** Before midnight: the room at dusk, the first units standing and the run beyond the frame already in. */
export const DUSK_ROOM: readonly Part[] = [
  walls,
  splashback,
  floor,
  (c, r) => {
    stubs(c);
    switchPlate(c);
    wing(c, r);
  },
  (c) => worktop(c, col(-3), X0),
  (c) => baseUnit(c, 0, "doors", 11),
  (c) => tallDrawers(c),
  (c, r) => reflect(c, r, 0.1),
  ...lightOn(DUSK),
  melt,
];

/** After midnight: every unit in, everything on, and the light doing what light does. */
export const LIT_ROOM: readonly Part[] = [
  walls,
  splashback,
  floor,
  (c, r) => {
    switchPlate(c);
    wing(c, r);
  },
  (c) => baseUnit(c, 0, "doors", 11, false),
  (c) => baseUnit(c, 1, "drawers", 21, false),
  (c) => tallDrawers(c, false),
  (c) => oven(c, 1),
  (c) => baseUnit(c, 2, "drawers", 31, false),
  (c) => baseUnit(c, 3, "doors", 41, false),
  (c, r) => {
    worktop(c, col(-3));
    // the worktop's own shadow on the fronts below it
    c.fillStyle = vGrad(c, 716, 760, [[0, "rgba(30,6,4,.55)"], [1, "rgba(30,6,4,0)"]]);
    c.fillRect(r.x, 716, sx(TALL0, ZB) - r.x, 44);
  },
  (c) => tallDoors(c),
  (c) => wallUnit(c, 0, 131),
  (c) => hood(c),
  (c) => glassUnit(c, true),
  (c) => wallUnit(c, 3, 141),
  (c) => {
    hob(c);
    tap(c);
    kickboard(c, col(-4));
  },
  (c) => styling(c),
  (c, r) => reflect(c, r, 0.24),
  ...lightOn(LIT),
  shine,
  melt,
];

/** The light itself, over what it lights. */
function shine(c: C, r: Rect) {
  additive(c, () => {
    const [x0, x1] = [Math.max(r.x, sx(col(-3))), sx(TALL0)];
    // down the tiles, a little brighter under each length of strip
    stripWash(c, x0, x1);
    // along the worktop, and on its edge
    c.fillStyle = vGrad(c, 655, 696, [[0, rgba("#ffe0ac", 0.1)], [0.6, rgba("#ffe0ac", 0.26)], [1, rgba("#fff0d0", 0.34)]]);
    shape(c, [P(col(-3), TOP, WALL), P(TALL0, TOP, WALL), P(TALL0, TOP, ZT), P(col(-3), TOP, ZT)], c.fillStyle);
    // back up onto the undersides and the lower edge of the wall units
    c.fillStyle = vGrad(c, 336, 270, [[0, rgba("#ffb868", 0.2)], [1, rgba("#ffb868", 0)]]);
    c.fillRect(r.x, 270, sx(TALL0, ZW) - r.x, 66);
    // out of the glass cabinet, onto the oak either side of it
    pool(c, sx(col(2) + MOD / 2, ZW), 225, 220, 180, "#ffc070", 0.2);
    // onto the tall unit's side
    shape(c, [P(TALL0, TOP, ZB), P(TALL0, W0, ZB), P(TALL0, W0, WALL), P(TALL0, TOP, WALL)], vGrad(c, 340, 640, [[0, rgba("#ffb070", 0.42)], [1, rgba("#ff9a60", 0.08)]]));
    // the hood's lamp on the pan
    pool(c, PAN.x - 28, 672, 130, 26, "#fff0cc", 0.3);
  });
  // the strip: a bright line in its channel
  strip(c, col(-3), 1);
}
