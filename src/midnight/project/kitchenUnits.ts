/** The Modular Kitchen's units and appliances, each painted where it will stand (see ./kitchenKit.ts). */
import { TAU, css, hGrad, mix, mulberry32, poly, pool, rgba, vGrad, type Pt } from "./kit.ts";
import { WALL, sx, sy, P, ZB, ZW, ZT, ZK, MOD, X0, col, TALL0, TALL1, LEG, BASE, TOP, W0, W1, OVEN0, OVEN1, UPSTAND, RED, OAK, STONE, GAP, BRASS, tone, shape, box, clipTo, lacquer, channel, oak, type C, type Rect } from "./kitchenKit.ts";

// ——— The units ———

/** The end of a unit that shows its side, from its front at `z` back to the wall. */
export function side(c: C, x: number, y0: number, y1: number, z: number, fill: string | CanvasGradient) {
  shape(c, [P(x, y0, z), P(x, y1, z), P(x, y1, WALL), P(x, y0, WALL)], fill);
}
export const front = (x0: number, x1: number, y0: number, y1: number, z: number): Rect => ({ x: sx(x0, z), y: sy(y1, z), w: sx(x1, z) - sx(x0, z), h: sy(y0, z) - sy(y1, z) });

/** A base unit on its levelling legs, open at the top until the worktop goes on. */
export function baseUnit(c: C, i: number, kind: "doors" | "drawers", seed: number, legs = true) {
  const [x0, x1] = [col(i), col(i + 1)];
  if (legs) {
    // the dark under it, then the legs it is levelled on
    pool(c, (sx(x0, ZB) + sx(x1, ZB)) / 2, sy(0, 3.62), (sx(x1, ZB) - sx(x0, ZB)) * 0.62, 26, "#0a0408", 0.85);
    for (const z of [3.85, ZK]) {
      for (const x of [x0 + 0.06, x1 - 0.06]) {
        const [px, y0, y1] = [sx(x, z), sy(LEG, z), sy(0, z)];
        c.fillStyle = hGrad(c, px - 6, px + 6, [
          [0, "#171316"],
          [0.4, z < 3.6 ? "#6d666c" : "#2b262a"],
          [1, "#0e0b0d"],
        ]);
        c.fillRect(px - 4.5, y0, 9, y1 - y0 - 4);
        c.fillRect(px - 8, y1 - 5, 16, 5);
      }
    }
  }
  // the open top: the dark inside, its back and front rails
  shape(c, [P(x0, BASE, ZB), P(x1, BASE, ZB), P(x1, BASE, WALL), P(x0, BASE, WALL)], "#2a1512");
  const rail = "#d9c3ae";
  shape(c, [P(x0, BASE, ZB), P(x1, BASE, ZB), P(x1, BASE, ZB + 0.09), P(x0, BASE, ZB + 0.09)], rail);
  shape(c, [P(x0, BASE, 3.91), P(x1, BASE, 3.91), P(x1, BASE, WALL), P(x0, BASE, WALL)], tone(rail, 0.86));
  for (const x of [x0, x1]) shape(c, [P(x - 0.012, BASE, ZB), P(x + 0.012, BASE, ZB), P(x + 0.012, BASE, WALL), P(x - 0.012, BASE, WALL)], tone(rail, 0.94));
  if (x1 < 0) side(c, x1, LEG, BASE, ZB, hGrad(c, sx(x1, ZB), sx(x1), [[0, tone(RED, 0.62)], [1, tone(RED, 0.4)]]));
  const b = front(x0, x1, LEG, BASE, ZB);
  c.fillStyle = GAP;
  c.fillRect(b.x, b.y, b.w, b.h);
  if (kind === "doors") {
    channel(c, b.x, b.y, b.w, 12);
    lacquer(c, b.x, b.y + 12, b.w / 2, b.h - 12, seed);
    lacquer(c, b.x + b.w / 2, b.y + 12, b.w / 2, b.h - 12, seed + 1);
  } else {
    let y = b.y;
    [0.25, 0.375, 0.375].forEach((share, n) => {
      channel(c, b.x, y, b.w, n ? 10 : 12);
      lacquer(c, b.x, y + (n ? 10 : 12), b.w, b.h * share - (n ? 10 : 12), seed + n);
      y += b.h * share;
    });
  }
}

/** The tall unit's left side between two heights: the one end panel we see along. */
export function tallSide(c: C, y0: number, y1: number) {
  side(c, TALL0, y0, y1, ZB, hGrad(c, sx(TALL0), sx(TALL0, ZB), [
    [0, tone(RED, 0.5)],
    [0.7, tone(RED, 0.66)],
    [1, tone(RED, 0.74)],
  ]));
  c.fillStyle = "rgba(255,214,188,.3)";
  c.fillRect(sx(TALL0, ZB) - 1.2, sy(y1, ZB), 1.6, sy(y0, ZB) - sy(y1, ZB));
}

/** The tall unit's two deep drawers, which the oven stands on. */
export function tallDrawers(c: C, legs = true) {
  if (legs) {
    pool(c, sx(TALL0 + MOD / 2, ZB), sy(0, 3.62), 140, 26, "#0a0408", 0.85);
    for (const x of [TALL0 + 0.06, TALL1 - 0.06]) {
      c.fillStyle = "#2f292d";
      c.fillRect(sx(x, ZK) - 4.5, sy(LEG, ZK), 9, sy(0, ZK) - sy(LEG, ZK) - 4);
      c.fillRect(sx(x, ZK) - 8, sy(0, ZK) - 5, 16, 5);
    }
  }
  shape(c, [P(TALL0, OVEN0, ZB), P(TALL1, OVEN0, ZB), P(TALL1, OVEN0, WALL), P(TALL0, OVEN0, WALL)], "#cdb6a1");
  shape(c, [P(TALL0 + 0.03, OVEN0, ZB + 0.05), P(TALL1 - 0.03, OVEN0, ZB + 0.05), P(TALL1 - 0.03, OVEN0, WALL), P(TALL0 + 0.03, OVEN0, WALL)], "#a98f7c");
  tallSide(c, LEG, OVEN0);
  const b = front(TALL0, TALL1, LEG, OVEN0, ZB);
  c.fillStyle = GAP;
  c.fillRect(b.x, b.y, b.w, b.h);
  for (const n of [0, 1]) {
    channel(c, b.x, b.y + (n * b.h) / 2, b.w);
    lacquer(c, b.x, b.y + (n * b.h) / 2 + 11, b.w, b.h / 2 - 11, 61 + n);
  }
}

/** Where the oven's clock is written: its middle and its baseline. */
export const CLOCK = { x: sx(TALL0 + MOD / 2, ZB), y: sy(OVEN1, ZB) + 47 } as const;
/** The oven's window. */
export const WINDOW: Rect = { x: sx(TALL0, ZB) + 30, y: sy(OVEN1, ZB) + 92, w: 150, h: 116 };

/** The built-in oven: black glass, a steel bar, a dark window with its racks. Its clock is drawn live. */
export function oven(c: C, warm: number) {
  tallSide(c, OVEN0, OVEN1);
  const b = front(TALL0, TALL1, OVEN0, OVEN1, ZB);
  c.fillStyle = GAP;
  c.fillRect(b.x, b.y, b.w, b.h);
  c.fillStyle = tone(RED, 0.9);
  c.fillRect(b.x + 1.6, b.y + 1.4, b.w - 3.2, b.h - 2.8);
  const [x, y, w, h] = [b.x + 9, b.y + 8, b.w - 18, b.h - 16];
  c.save();
  box(c, x - 1.5, y - 1.5, w + 3, h + 3, 6, "#0a0607");
  box(c, x, y, w, h, 5, vGrad(c, y, y + h, [[0, "#332b2f"], [0.24, "#1b1518"], [1, "#0d090b"]]));
  c.clip();
  // the room in the black glass
  const g = c.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, "rgba(255,240,226,.2)");
  g.addColorStop(0.24, "rgba(255,240,226,.07)");
  g.addColorStop(0.245, "rgba(255,240,226,0)");
  g.addColorStop(0.6, "rgba(255,240,226,0)");
  g.addColorStop(0.605, "rgba(255,240,226,.07)");
  g.addColorStop(0.74, "rgba(255,240,226,0)");
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  c.restore();
  // its display and two dials
  box(c, CLOCK.x - 52, y + 11, 104, 36, 4, "#070405");
  for (const px of [x + 22, x + w - 22]) {
    c.beginPath();
    c.arc(px, y + 29, 12, 0, TAU);
    c.fillStyle = vGrad(c, y + 17, y + 41, [[0, "#f1ece8"], [0.5, "#9d9490"], [1, "#554c4a"]]);
    c.fill();
    c.fillStyle = "#2b2224";
    c.fillRect(px - 1, y + 19, 2, 9);
  }
  // the window: racks and the lamp's warmth
  const q = WINDOW;
  box(c, q.x - 2, q.y - 2, q.w + 4, q.h + 4, 7, "#050303");
  box(c, q.x, q.y, q.w, q.h, 6, vGrad(c, q.y, q.y + q.h, [
    [0, css(mix("#20130f", "#ffb35c", 0.95 * warm))],
    [0.55, css(mix("#1a0f0c", "#ee7a30", 0.8 * warm))],
    [1, css(mix("#120a08", "#7f2f12", 0.8 * warm))],
  ]));
  c.strokeStyle = rgba(warm ? "#ffd9a0" : "#8a7a74", warm ? 0.55 : 0.3);
  c.lineWidth = 1.4;
  for (const k of [0.42, 0.72]) {
    c.beginPath();
    c.moveTo(q.x + 5, q.y + q.h * k);
    c.lineTo(q.x + q.w - 5, q.y + q.h * k);
    c.stroke();
  }
  if (warm) {
    // a loaf on the rack
    c.beginPath();
    c.ellipse(q.x + q.w / 2, q.y + q.h * 0.7, 40, 24, 0, Math.PI, 0);
    c.closePath();
    c.fillStyle = vGrad(c, q.y + q.h * 0.46, q.y + q.h * 0.72, [[0, "#e59a48"], [1, "#6d2f10"]]);
    c.fill();
  }
  c.fillStyle = hGrad(c, q.x, q.x + q.w, [[0, "rgba(255,255,255,.12)"], [0.3, "rgba(255,255,255,.02)"], [1, "rgba(255,255,255,0)"]]);
  c.fillRect(q.x, q.y, q.w, q.h);
  // the bar
  c.fillStyle = "rgba(0,0,0,.55)";
  c.fillRect(x + 14, y + 68, w - 28, 8);
  box(c, x + 14, y + 58, w - 28, 10, 5, vGrad(c, y + 58, y + 68, [[0, "#fbf7f4"], [0.4, "#bdb4af"], [1, "#6a605d"]]));
}

/** The tall unit's doors over the oven, with their brass pull. */
export function tallDoors(c: C) {
  tallSide(c, OVEN1, W1);
  const b = front(TALL0, TALL1, OVEN1, W1, ZB);
  const cut = 338;
  lacquer(c, b.x, b.y, b.w, cut - b.y, 71);
  lacquer(c, b.x, cut, b.w, b.y + b.h - cut, 72);
  const [px, py, ph] = [b.x + 18, cut + 66, 104];
  c.fillStyle = "rgba(40,8,4,.45)";
  c.fillRect(px + 5, py + 5, 7, ph);
  box(c, px, py, 8, ph, 4, hGrad(c, px, px + 8, [[0, "#8a5a22"], [0.35, "#ffe3a4"], [1, "#a56f2d"]]));
}

/** The worktop and its upstand in veined quartz, one slab with the sink cut in it. */
export function worktop(c: C, x0 = X0, x1 = TALL0) {
  const zf = ZT;
  const [yb, yf] = [sy(TOP), sy(TOP, zf)];
  // the upstand
  c.fillStyle = vGrad(c, UPSTAND, yb, [[0, tone(STONE, 1.3)], [0.18, tone(STONE, 0.98)], [1, tone(STONE, 0.84)]]);
  c.fillRect(sx(x0), UPSTAND, sx(x1) - sx(x0), yb - UPSTAND);
  // the top
  const top: Pt[] = [P(x0, TOP, WALL), P(x1, TOP, WALL), P(x1, TOP, zf), P(x0, TOP, zf)];
  shape(c, top, vGrad(c, yb, yf, [[0, tone(STONE, 0.84)], [0.12, tone(STONE, 0.97)], [1, tone(STONE, 1.12)]]));
  c.save();
  c.beginPath();
  poly(c, top, true);
  c.rect(sx(x0), UPSTAND, sx(x1) - sx(x0), yb - UPSTAND);
  c.rect(sx(x0, zf), yf, sx(x1, zf) - sx(x0, zf), 22);
  c.clip();
  const r = mulberry32(12);
  for (let i = 0; i < 13; i++) {
    const vx = sx(x0) - 60 + ((sx(x1) - sx(x0) + 120) * (i + r() * 0.8)) / 13;
    const run = 60 + r() * 130;
    c.strokeStyle = rgba(i % 3 ? "#8d7d78" : "#b08a62", 0.2 + r() * 0.32);
    c.lineWidth = 0.7 + r() * 2.2;
    c.beginPath();
    c.moveTo(vx, UPSTAND);
    c.lineTo(vx + 6, yb);
    c.bezierCurveTo(vx + run * 0.5, yb + 8, vx + run * 0.3, yb + 24, vx + run, yf);
    c.lineTo(vx + run + 4, yf + 22);
    c.stroke();
  }
  c.restore();
  // its edge: the bevel catches the light, the underside falls away
  const e = front(x0, x1, BASE - 0.004, TOP, zf);
  c.fillStyle = vGrad(c, e.y, e.y + e.h, [[0, "#ffffff"], [0.15, "#fbf7f2"], [0.24, "#dcd2ca"], [1, "#b9aaa1"]]);
  c.fillRect(e.x, e.y, e.w, e.h);
  if (x1 < 0) shape(c, [P(x1, BASE, zf), P(x1, TOP, zf), P(x1, TOP, WALL), P(x1, BASE, WALL)], tone(STONE, 0.72));
  if (x1 < TALL0) return;
  // the steel sink under its cut-out
  const [z0, z1] = [3.86, 3.52];
  const hole: Pt[] = [P(0.49, TOP, z0), P(0.7, TOP, z0), P(0.7, TOP, z1), P(0.46, TOP, z1)];
  shape(c, hole, vGrad(c, sy(TOP, z0), sy(TOP, z1), [[0, "#3b3634"], [0.5, "#8d8683"], [1, "#d9d3cf"]]));
  c.strokeStyle = "rgba(255,255,255,.75)";
  c.lineWidth = 1.4;
  c.beginPath();
  poly(c, [hole[0]!, hole[3]!, hole[2]!]);
  c.stroke();
}

/** Two oak doors on the wall. */
export function wallUnit(c: C, i: number, seed: number, end = false) {
  const [x0, x1] = [col(i), col(i + 1)];
  underside(c, x0, x1, ZW);
  if (end) side(c, x1, W0, W1, ZW, hGrad(c, sx(x1, ZW), sx(x1), [[0, tone(OAK, 0.6)], [1, tone(OAK, 0.4)]]));
  const b = front(x0, x1, W0, W1, ZW);
  c.fillStyle = "#1f0f07";
  c.fillRect(b.x, b.y, b.w, b.h);
  const w = b.w / 2;
  oak(c, b.x + 1.4, b.y + 1, w - 2.4, b.h - 1, seed);
  oak(c, b.x + w + 1, b.y + 1, w - 2.4, b.h - 1, seed + 1, mix(OAK, "#b98049", 0.35));
}

/** What shows beneath a wall unit, with the strip light's channel let into it. */
export function underside(c: C, x0: number, x1: number, z: number) {
  shape(c, [P(x0, W0, z), P(x1, W0, z), P(x1, W0, WALL), P(x0, W0, WALL)], "#5a3a22");
  shape(c, [P(x0, W0, z + 0.05), P(x1, W0, z + 0.05), P(x1, W0, z + 0.1), P(x0, W0, z + 0.1)], "#cfc4b8");
}

/** The steel hood: brushed, creased at its canopy, three keys and a lamp. */
export function hood(c: C) {
  const z = 3.6;
  const [x0, x1] = [col(1), col(2)];
  underside(c, x0, x1, z);
  side(c, x1, W0, W1, z, hGrad(c, sx(x1, z), sx(x1), [[0, "#67605e"], [1, "#3b3534"]]));
  const b = front(x0, x1, W0, W1, z);
  b.h += 3;
  c.fillStyle = hGrad(c, b.x, b.x + b.w, [
    [0, "#7a7371"],
    [0.16, "#b3aba7"],
    [0.3, "#f3efec"],
    [0.42, "#c0b8b4"],
    [0.7, "#8a8280"],
    [0.88, "#aaa29e"],
    [1, "#6b6462"],
  ]);
  c.fillRect(b.x, b.y, b.w, b.h);
  const r = mulberry32(31);
  for (let i = 0; i < 150; i++) {
    c.fillStyle = r() < 0.5 ? rgba("#ffffff", r() * 0.06) : rgba("#2a2020", r() * 0.05);
    c.fillRect(b.x, b.y + r() * b.h, b.w, 0.6 + r() * 1.1);
  }
  const lip = b.y + b.h - 52;
  c.fillStyle = "rgba(20,12,12,.62)";
  c.fillRect(b.x, lip - 3, b.w, 3);
  c.fillStyle = "rgba(255,255,255,.75)";
  c.fillRect(b.x, lip, b.w, 1.6);
  c.fillStyle = vGrad(c, lip, b.y + b.h, [[0, "rgba(255,255,255,.2)"], [1, "rgba(30,16,14,.34)"]]);
  c.fillRect(b.x, lip, b.w, 52);
  box(c, b.x + b.w / 2 - 44, lip + 15, 88, 22, 11, "#1d1718");
  for (const q of [-26, 0, 26]) {
    c.beginPath();
    c.arc(b.x + b.w / 2 + q, lip + 26, 3.6, 0, TAU);
    c.fillStyle = q ? "#8d8583" : "#ffd58a";
    c.fill();
  }
  c.fillStyle = "rgba(30,20,20,.5)";
  c.fillRect(b.x, b.y, 1.4, b.h);
  c.fillRect(b.x + b.w - 1.4, b.y, 1.4, b.h);
}

/** The oak cabinet with reeded glass, its crockery behind it; `on`: lit from within. */
export function glassUnit(c: C, on: boolean) {
  const [x0, x1] = [col(2), col(3)];
  underside(c, x0, x1, ZW);
  const b = front(x0, x1, W0, W1, ZW);
  oak(c, b.x + 1, b.y + 1, b.w - 2, b.h - 1, 19);
  const [x, y, w, h] = [b.x + 15, b.y + 15, b.w - 30, b.h - 30];
  c.fillStyle = "rgba(34,14,4,.8)";
  c.fillRect(x - 2, y - 2, w + 4, h + 4);
  clipTo(c, x, y, w, h, () => {
    c.fillStyle = on
      ? vGrad(c, y, y + h, [[0, "#fff6d8"], [0.12, "#ffe0a0"], [0.48, "#f0b465"], [0.52, "#ffe7b0"], [1, "#e09a4c"]])
      : vGrad(c, y, y + h, [[0, "#30201b"], [0.5, "#4a342b"], [1, "#3a2822"]]);
    c.fillRect(x, y, w, h);
    const shelf = y + h * 0.5;
    c.fillStyle = on ? "#a8662c" : "#2b1912";
    c.fillRect(x, shelf, w, 6);
    const k = on ? 1 : 0.72;
    const pot = (px: number, foot: number, pw: number, ph: number, colour: string, r: number) => {
      box(c, x + px * w - pw / 2, foot - ph, pw, ph, r, hGrad(c, x + px * w - pw / 2, x + px * w + pw / 2, [[0, tone(colour, 0.7 * k)], [0.35, tone(colour, 1.12 * k)], [1, tone(colour, 0.62 * k)]]));
    };
    // plates stood on edge, jars, bowls and a jug
    for (const q of [0, 1, 2]) pot(0.13 + q * 0.055, shelf, 7, 62, q % 2 ? "#e9d8c6" : "#f7efe6", 3);
    pot(0.46, shelf, 30, 74, RED, 8);
    pot(0.46, shelf - 74, 20, 8, "#d8a458", 3);
    pot(0.78, shelf, 50, 24, "#7f9a92", 9);
    pot(0.78, shelf - 24, 44, 20, "#a9bfb4", 9);
    pot(0.24, y + h, 56, 28, "#7f9a92", 10);
    pot(0.24, y + h - 28, 48, 22, "#f3e8dc", 9);
    pot(0.58, y + h, 27, 68, "#f7efe6", 9);
    pot(0.84, y + h, 34, 48, RED, 8);
    // the reeds: each a slim lens, light on one side and dark on the other
    for (let q = 0; q < w; q += 8.6) {
      c.fillStyle = rgba("#fff8e4", on ? 0.34 : 0.17);
      c.fillRect(x + q, y, 2.6, h);
      c.fillStyle = rgba("#3a1c0c", on ? 0.2 : 0.3);
      c.fillRect(x + q + 5.4, y, 2.6, h);
    }
    c.fillStyle = "rgba(255,255,255,.1)";
    c.beginPath();
    poly(c, [[x + w * 0.1, y], [x + w * 0.42, y], [x + w * 0.12, y + h], [x - w * 0.2, y + h]], true);
    c.fill();
  });
  box(c, b.x + b.w - 11, b.y + b.h * 0.62, 6, 40, 3, hGrad(c, b.x + b.w - 11, b.x + b.w - 5, [[0, "#8a5a22"], [0.4, "#ffe3a4"], [1, "#a56f2d"]]));
}

/** The gas hob: black glass, two brass burners under steel supports. */
export function hob(c: C) {
  const [x0, x1, z0, z1] = [-0.93, -0.44, 3.86, 3.5];
  const top: Pt[] = [P(x0, TOP + 0.012, z0), P(x1, TOP + 0.012, z0), P(x1, TOP + 0.012, z1), P(x0, TOP + 0.012, z1)];
  const [yb, yf] = [top[0]![1]!, top[2]![1]!];
  shape(c, top.map((p, i) => [p[0]! + (i === 0 || i === 3 ? -1 : 3), p[1]! + 5]), "rgba(40,20,16,.4)");
  shape(c, top, vGrad(c, yb, yf, [[0, "#4a4246"], [0.4, "#1a1417"], [1, "#0d090b"]]));
  c.fillStyle = "rgba(255,255,255,.55)";
  c.fillRect(top[3]![0]!, yf - 1.2, top[2]![0]! - top[3]![0]!, 1.4);
  for (const x of [-0.8, -0.56]) {
    const [px, py] = [sx(x, 3.68), sy(TOP + 0.012, 3.68)];
    c.beginPath();
    c.ellipse(px, py, 31, 6.5, 0, 0, TAU);
    c.strokeStyle = "#a79c98";
    c.lineWidth = 2;
    c.stroke();
    c.beginPath();
    c.ellipse(px, py - 1, 15, 4, 0, 0, TAU);
    c.fillStyle = hGrad(c, px - 15, px + 15, [[0, "#7a4d1c"], [0.4, "#f2cc80"], [1, "#8a5a22"]]);
    c.fill();
    c.strokeStyle = "#5d5553";
    c.lineWidth = 2.6;
    for (const q of [-1, 1]) {
      c.beginPath();
      c.moveTo(px + q * 34, py + 1);
      c.lineTo(px + q * 11, py - 4);
      c.stroke();
    }
  }
}

/** The brass tap, its neck turned towards the sink. */
export function tap(c: C) {
  const [x, y] = [742, sy(TOP, 3.9)];
  const top = y - 72;
  const path = () => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x, top);
    c.arc(x + 15, top, 15, Math.PI, 0);
    c.lineTo(x + 30, top + 26);
  };
  c.save();
  c.lineCap = "butt";
  c.lineJoin = "round";
  for (const [dx, wd, colour] of [[0, 9.4, "#7b4c1a"], [-0.4, 7.2, "#c68f42"], [-1.4, 3.4, "#ffe6ac"]] as const) {
    c.save();
    c.translate(dx, 0);
    path();
    c.strokeStyle = colour;
    c.lineWidth = wd;
    c.stroke();
    c.restore();
  }
  box(c, x - 9, y - 9, 18, 11, 3, hGrad(c, x - 9, x + 9, [[0, "#7b4c1a"], [0.35, "#ffe6ac"], [1, "#9a6626"]]));
  c.strokeStyle = BRASS;
  c.lineWidth = 4.4;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x + 3, y - 20);
  c.lineTo(x + 17, y - 27);
  c.stroke();
  c.restore();
}

/** The kickboard along the whole run: the last board on. */
export function kickboard(c: C, x0 = X0) {
  const b = front(x0, TALL1, 0, LEG, ZK);
  c.fillStyle = vGrad(c, b.y, b.y + b.h, [[0, "#1c0d0a"], [0.35, "#4a2a20"], [1, "#30180f"]]);
  c.fillRect(b.x, b.y, b.w, b.h);
  c.fillStyle = "rgba(255,206,160,.3)";
  c.fillRect(b.x, b.y + 11, b.w, 1.4);
}
