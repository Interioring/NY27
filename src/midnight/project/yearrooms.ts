/**
 * A Year in Rooms: the "photo inside a photo" recap everyone is posting, made of interiors. Every room
 * has a picture on its wall, and the picture is the next room: the camera goes in through one after
 * another, a room for each month, January's living room to December's tree. It comes out at midnight in
 * front of a wall where all twelve hang round a brass 2026, whose 6 turns over to a 7 as their picture
 * lights come on. With a studio's logo, its sign takes the year's place among them.
 *
 * Each room is one cached texture the size of the window, with the picture's place left at `PIC`. The
 * picture has the window's own proportions, so one room is the next one drawn `Q` times larger about a
 * single still point, and the dive never shows a seam.
 */
import { E, FONT_UI, MIDNIGHT, TAU, W, additive, appear, css, edges, glow, layer, lerp, mix, motes, mulberry32, noShadow, partsLayer, pool, prepareOne, rgba, rr, seg, vGrad, yearLeft, type Colour, type Room, type RoomEnv } from "./kit.ts";
import {
  armchair, boards, books, bowl, box, chairBack, checks, console_, curtain, cushion, drop, floorLamp, flutes, foot, go, lay, limewash, line, lowTable, melt, metal, moulding, mushroom, oval, pendant, pendantLight, plant, pot, raised, relight, rug, shape, sign, skirting, sofa, stems, stuffed, tiling, tone, windowPane, within,
  type C, type Light,
} from "./trendKit.ts";
import { PASSES } from "./trendTimes.ts";

/** The window's height, and each room's. */
const TALL = 1110;
const Q = 4;
const PIC = { x: 540 - W / Q / 2, y: 430 - TALL / Q / 2, w: W / Q, h: TALL / Q };
/** The point that stays still as we go in. */
const STILL = { x: 540, y: (PIC.y * Q) / (Q - 1) };
/** Where the walls meet the floors. */
const FLOOR = 826;
const BRASS = "#d9a552";

// ——— Furniture only these rooms have ———

function bed(c: C, x: number, y: number, w: number, head: Colour, cover: Colour, throw_: Colour) {
  foot(c, x, y, w * 0.56, 22, 0.6);
  const n = 7;
  for (let i = 0; i < n; i++) stuffed(c, x - w * 0.54 + (i * w * 1.08) / n, y - 330, (w * 1.08) / n + 1, 250, 26, head, 0.95, 40 + i);
  for (const k of [-0.24, 0.24]) {
    stuffed(c, x + w * k - w * 0.2, y - 222, w * 0.4, 96, 36, "#f6eee2", 1, 3);
    stuffed(c, x + w * k - w * 0.15, y - 188, w * 0.3, 72, 30, throw_, 1.05, 4);
  }
  box(c, x - w / 2, y - 134, w, 120, 26, vGrad(c, y - 134, y - 14, [[0, tone(cover, 1.22)], [0.24, tone(cover, 1)], [1, tone(cover, 0.7)]]));
  const r = mulberry32(5);
  for (let i = 0; i < 15; i++) {
    const u = x - w * 0.46 + r() * w * 0.92;
    line(c, [[u, y - 112], [u + (r() - 0.5) * 34, y - 18]], rgba(r() < 0.5 ? "#fffaf0" : "#3a1c1c", 0.1), 5 + r() * 7);
  }
  box(c, x - w * 0.505, y - 84, w * 1.01, 58, 14, vGrad(c, y - 84, y - 26, [[0, tone(throw_, 1.16)], [1, tone(throw_, 0.72)]]));
  for (let i = 0; i < 40; i++) line(c, [[x - w * 0.49 + (i * w * 0.98) / 39, y - 27], [x - w * 0.49 + (i * w * 0.98) / 39, y - 14]], tone(throw_, 0.95), 3);
}
function nightstand(c: C, x: number, y: number, col: Colour, shade: Colour) {
  console_(c, x, y, 118, 112, col, "doors", 22);
  mushroom(c, x, y - 112, 74, shade, 1);
}
function table(c: C, x: number, y: number, w: number, h: number, col: Colour) {
  foot(c, x, y, w * 0.5, 20, 0.6);
  for (const k of [-1, 1]) shape(c, [[x + k * w * 0.4 - 9, y - h], [x + k * w * 0.4 + 9, y - h], [x + k * w * 0.44 + 5, y], [x + k * w * 0.44 - 5, y]], tone(col, 0.72));
  box(c, x - w / 2, y - h, w, 18, 6, vGrad(c, y - h, y - h + 18, [[0, tone(col, 1.35)], [0.4, tone(col, 1)], [1, tone(col, 0.6)]]));
}
function bath(c: C, x: number, y: number, w: number) {
  foot(c, x, y, w * 0.5, 20, 0.6);
  for (const k of [-0.3, 0.3]) oval(c, x + w * k, y - 12, 15, 14, metal(c, x + w * k - 14, 0, x + w * k + 14, 0));
  c.beginPath();
  c.moveTo(x - w / 2, y - 176);
  c.bezierCurveTo(x - w * 0.47, y - 40, x - w * 0.34, y - 20, x - w * 0.26, y - 20);
  c.lineTo(x + w * 0.26, y - 20);
  c.bezierCurveTo(x + w * 0.34, y - 20, x + w * 0.47, y - 40, x + w / 2, y - 176);
  c.closePath();
  c.fillStyle = vGrad(c, y - 176, y - 20, [[0, "#ffffff"], [0.5, "#efe6da"], [1, "#a99c90"]]);
  c.fill();
  box(c, x - w * 0.525, y - 186, w * 1.05, 20, 10, vGrad(c, y - 186, y - 166, [[0, "#ffffff"], [1, "#cbbfb2"]]));
  // foam, a towel over the rim, the tap
  const r = mulberry32(8);
  for (let i = 0; i < 38; i++) oval(c, x - w * 0.36 + r() * w * 0.6, y - 188 - r() * 16, 9 + r() * 12, 8 + r() * 9, `rgba(255,255,255,${0.55 + r() * 0.4})`);
  box(c, x + w * 0.2, y - 188, 82, 108, 5, vGrad(c, y - 188, y - 80, [[0, "#f5b99a"], [1, "#c67c5c"]]));
  for (const o of [70, 82]) c.fillStyle = "#fff0e0", c.fillRect(x + w * 0.2, y - 188 + o, 82, 4);
}
function shelf(c: C, x: number, y: number, w: number, col: Colour) {
  c.save();
  drop(c, 0.45, 12, 9);
  box(c, x - w / 2, y, w, 12, 2, tone(col, 1.05));
  c.restore();
}
/** A string of small bulbs, or of marigolds, hung between two points. */
function garland(c: C, x0: number, x1: number, y: number, sag: number, kind: "bulbs" | "marigold", n = 15) {
  let last: [number, number] | null = null;
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const p: [number, number] = [lerp(x0, x1, k), y + Math.sin(k * Math.PI) * sag];
    if (last) line(c, [last, p], "rgba(30,16,14,.7)", 2);
    last = p;
    if (kind === "bulbs") {
      oval(c, p[0], p[1] + 8, 6, 8, "#fff3c8");
      additive(c, () => glow(c, p[0], p[1] + 8, 42, "#ffc566", 0.6));
    } else for (const d of [0, 15]) oval(c, p[0], p[1] + d, 12, 11, tone(i % 2 ? "#f7a823" : "#ee701c", 1 + (d ? -0.12 : 0.06)));
  }
}
function diya(c: C, x: number, y: number, s = 1) {
  c.beginPath();
  c.ellipse(x, y - 13 * s, 22 * s, 14 * s, 0, 0, Math.PI);
  c.closePath();
  c.fillStyle = metal(c, x - 22 * s, 0, x + 22 * s, 0, "#c9713a");
  c.fill();
  shape(c, [[x - 5 * s, y - 16 * s], [x, y - 40 * s], [x + 5 * s, y - 16 * s]], "#fff2b8");
  additive(c, () => glow(c, x, y - 26 * s, 74 * s, "#ffb040", 0.75));
}
function tree(c: C, x: number, y: number, h: number) {
  const r = mulberry32(12);
  pot(c, x, y, 96, 74, "#b9683f");
  for (let i = 0; i < 900; i++) {
    const k = Math.pow(r(), 0.7);
    const wide = k * h * 0.31 * (0.72 + 0.28 * ((k * 5) % 1));
    const px = x + (r() * 2 - 1) * wide;
    const py = y - 60 - (h - 60) * (1 - k);
    const d = px < x ? -1 : 1;
    line(c, [[px, py], [px + d * (12 + r() * 16), py + 9 + r() * 12]], tone(r() < 0.5 ? "#2f6a49" : "#4b8a5a", 0.6 + r() * 0.65), 3.4);
  }
  for (let i = 0; i < 34; i++) {
    const k = 0.1 + 0.88 * Math.sqrt(r());
    const [a, b] = [x + (r() * 2 - 1) * k * h * 0.26, y - 60 - (h - 60) * (1 - k)];
    if (i % 2) {
      oval(c, a, b, 9, 9, metal(c, a - 9, b - 9, a + 9, b + 9, ["#d9a552", "#c8463c", "#e8d6bc"][i % 3]!));
    } else {
      oval(c, a, b, 4.5, 4.5, "#fff6cc");
      additive(c, () => glow(c, a, b, 40, "#ffc566", 0.7));
    }
  }
  const s = 24;
  shape(c, Array.from({ length: 10 }, (_, i) => [x + Math.cos((i / 10) * TAU - Math.PI / 2) * (i % 2 ? s * 0.42 : s), y - h - 6 + Math.sin((i / 10) * TAU - Math.PI / 2) * (i % 2 ? s * 0.42 : s)] as const), "#ffe19a");
  additive(c, () => glow(c, x, y - h - 6, 100, "#ffd27a", 0.6));
}

// ——— The twelve rooms ———

interface Month {
  name: string;
  /** The light in it: a warm evening, a bright day, a wet afternoon. */
  light: Light;
  frame: Colour;
  paint(c: C): void;
}
const evening = (k = 1): Light => ({ ambient: [170, 148, 142], pools: [[540, 420, 660, 440, "#ffe6c0", 0.66 * k], [540, 920, 780, 280, "#ffd6a4", 0.52 * k]] });
const day: Light = { ambient: [196, 186, 176], pools: [[300, 360, 700, 560, "#fff4da", 0.5], [700, 940, 700, 240, "#ffeccc", 0.3]] };
const wet: Light = { ambient: [138, 142, 156], pools: [[240, 420, 460, 460, "#dbe6f4", 0.36], [820, 560, 420, 400, "#ffd79c", 0.7]] };

const ROOMS: readonly Month[] = [
  {
    name: "January", light: evening(1.15), frame: BRASS,
    paint(c) {
      limewash(c, 0, 0, W, FLOOR, "#c06a48", 21);
      skirting(c, 0, FLOOR, W, 30, "#b05f40");
      boards(c, 0, W, FLOOR, TALL, "#a2703f", 4);
      rug(c, 540, 1092, 940, 150, ["#f0e2c8", "#b4593a", "#d9a04a"], "border");
      plant(c, 978, 934, 470, "fiddle", "#efe0c6");
      const l = floorLamp(c, 112, 940, 480, 1, "drum");
      sofa(c, 540, 990, 700, { col: "#efe3cf", form: "curve", cushions: [[0.2, "#c65f3a", "plain"], [0.33, "#e2ad4c", "stripe"], [0.8, "#4f6b52", "block"]] });
      pendantLight(c, l.x, l.y, 60, 0.9);
    },
  },
  {
    name: "February", light: evening(0.95), frame: "#e6c9a0",
    paint(c) {
      limewash(c, 0, 0, W, FLOOR, "#c98d8b", 22, 0.6);
      for (const x of [34, 818]) moulding(c, x, 80, 228, 640, "#c98d8b");
      moulding(c, 296, 80, 488, 640, "#c98d8b");
      skirting(c, 0, FLOOR, W, 44, "#c98d8b");
      boards(c, 0, W, FLOOR, TALL, "#b98a5e", 6);
      rug(c, 540, 1100, 1000, 130, ["#f4e8dc", "#c98d8b", "#8f4a52"], "round");
      nightstand(c, 118, 960, "#8d5636", "#f4d9c4");
      nightstand(c, 962, 960, "#8d5636", "#f4d9c4");
      bed(c, 540, 1010, 600, "#8f4650", "#f3e8dc", "#d08a72");
      for (const x of [118, 962]) pendantLight(c, x, 806, 48, 0.9);
    },
  },
  {
    name: "March", light: day, frame: "#f4f0e6",
    paint(c) {
      // the month of Holi: every colour at once
      limewash(c, 0, 0, W, FLOOR, "#f2b632", 23, 0.6);
      c.beginPath();
      c.arc(540, FLOOR, 470, Math.PI, TAU);
      c.fillStyle = "#ee7f94";
      c.fill();
      skirting(c, 0, FLOOR, W, 26, "#f4efe4");
      checks(c, 0, W, FLOOR, TALL, "#f7f0e2", "#2f8f83");
      plant(c, 984, 940, 400, "monstera", "#3f62c8");
      floorLamp(c, 104, 950, 440, 1, "stack");
      sofa(c, 540, 994, 660, { col: "#3f62c8", form: "pop", wood: "#f2b632", cushions: [[0.22, "#ee5a36", "dot"], [0.5, "#f7f0e2", "check", "#ee7f94"], [0.8, "#2f8f83", "stripe"]] });
      lowTable(c, 540, 1096, 250, 66, "#ee5a36", "pop", "#f7f0e2");
      pendantLight(c, 104, 560, 50, 0.4);
    },
  },
  {
    name: "April", light: day, frame: "#b9854f",
    paint(c) {
      limewash(c, 0, 0, W, FLOOR, "#a9b591", 24);
      box(c, 0, 640, W, FLOOR - 640, 0, "#8b9a74");
      box(c, 0, 632, W, 12, 2, "#c2cbab");
      skirting(c, 0, FLOOR, W, 30, "#8b9a74");
      checks(c, 0, W, FLOOR, TALL, "#f0e6d2", "#c9a87c", 140);
      windowPane(c, 40, 170, 200, 390, ["#bfe0ee", "#f2f1d8"], "hill", "#f4eedf", true);
      windowPane(c, 840, 170, 200, 390, ["#bfe0ee", "#f2f1d8"], "hill", "#f4eedf", true, 4);
      for (const x of [300, 460, 620, 780]) chairBack(c, x, 938, 124, 250, "#a2643a");
      table(c, 540, 1040, 800, 220, "#c08850");
      stems(c, 540, 822, 190, "#f4efe4", "branch");
      for (const x of [250, 390, 690, 830]) oval(c, x, 818, 44, 6, "#fbf6ea");
      bowl(c, 700, 818, 96, "#4f7f86", "#f0b92f");
    },
  },
  {
    name: "May", light: { ...day, ambient: [206, 196, 182] }, frame: "#f2e7d4",
    paint(c) {
      limewash(c, 0, 0, W, FLOOR, "#5fa3ad", 25);
      // a verandah: jali on one side, palms, a cane settee
      for (const x of [36, 846]) {
        box(c, x, 120, 198, 560, 4, "#f0e2c8");
        within(c, () => rr(c, x + 14, 134, 170, 532, 3), () => {
          c.fillStyle = vGrad(c, 134, 666, [[0, "#ffe9a8"], [1, "#fff8dc"]]);
          c.fillRect(x, 120, 200, 560);
          c.strokeStyle = "#d9c19a";
          c.lineWidth = 7;
          for (let i = 0; i < 6; i++) for (let j = 0; j < 16; j++) {
            c.beginPath();
            c.arc(x + 14 + i * 34 + (j % 2) * 17, 134 + j * 36, 22, 0, TAU);
            c.stroke();
          }
        });
      }
      skirting(c, 0, FLOOR, W, 22, "#f0e2c8");
      checks(c, 0, W, FLOOR, TALL, "#c4694a", "#d98563", 128);
      plant(c, 88, 950, 450, "palm", "#c4694a", "#5c8c4c");
      plant(c, 996, 950, 430, "palm", "#f0e2c8", "#5c8c4c", 8);
      sofa(c, 540, 990, 640, { col: "#f7efdf", form: "cane", wood: "#9c5f34", cushions: [[0.2, "#e2793f", "ikat"], [0.8, "#5fa3ad", "block"]] });
      lowTable(c, 540, 1092, 230, 70, "#dcae70", "legs", "#9c5f34");
    },
  },
  {
    name: "June", light: evening(0.85), frame: "#cf9d52",
    paint(c) {
      limewash(c, 0, 0, W, FLOOR, "#33507a", 26);
      // shelves on both sides, a desk under the picture
      const r = mulberry32(31);
      for (const x of [20, 836]) {
        box(c, x, 90, 224, FLOOR - 90, 3, "#6b4026");
        for (let j = 0; j < 5; j++) {
          const y = 104 + j * 144;
          box(c, x + 10, y, 204, 132, 2, "#3a2114");
          let u = x + 16;
          while (u < x + 200) {
            const w = 12 + r() * 14;
            if (r() < 0.84) box(c, u, y + 132 - 74 - r() * 44, w, 200, 1, tone(["#e8d8bc", "#c8663f", "#dda447", "#4f7f86", "#dba08c", "#2c455e"][Math.floor(r() * 6)]!, 0.85 + r() * 0.3));
            u += w + 2;
          }
          c.fillStyle = "#6b4026";
          c.fillRect(x, y + 132, 224, 14);
        }
      }
      skirting(c, 244, FLOOR, 592, 26, "#2c466c");
      boards(c, 0, W, FLOOR, TALL, "#8c5a34", 7);
      rug(c, 540, 1094, 860, 130, ["#c9b48c", "#33507a", "#c8663f"], "bands");
      table(c, 540, 1010, 520, 232, "#b9793f");
      mushroom(c, 370, 778, 82, "#c8663f", 1);
      box(c, 470, 672, 176, 104, 5, "#1c1f2a");
      box(c, 478, 679, 160, 88, 2, vGrad(c, 679, 767, [[0, "#f6ead2"], [1, "#e3cfa8"]]));
      for (const [a, b, w, h] of [[492, 694, 56, 58], [556, 694, 68, 26], [556, 728, 30, 24], [594, 728, 30, 24]] as const) c.strokeStyle = "#8a4d30", c.lineWidth = 2.4, c.strokeRect(a, b, w, h);
      books(c, 720, 778, 92, ["#c8663f", "#e8d8bc", "#4f7f86"]);
      armchair(c, 540, 1060, 210, "#d59a3a");
      pendantLight(c, 370, 720, 54, 0.9);
    },
  },
  {
    name: "July", light: wet, frame: "#d8b98a",
    paint(c) {
      limewash(c, 0, 0, W, FLOOR, "#4c7f7a", 27);
      windowPane(c, 40, 150, 238, 480, ["#66788e", "#a9b8bf"], "rain", "#e9e0cd", false, 3);
      curtain(c, -8, 118, 66, FLOOR - 6, "#d9c7a2");
      curtain(c, 258, 118, 58, FLOOR - 6, "#d9c7a2", 5);
      box(c, -10, 110, 342, 10, 5, metal(c, 0, 110, 0, 120));
      skirting(c, 0, FLOOR, W, 28, "#447570");
      boards(c, 0, W, FLOOR, TALL, "#94633a", 9);
      rug(c, 600, 1090, 780, 150, ["#e9dcc2", "#4c7f7a", "#c76a43"], "round");
      const l = floorLamp(c, 1000, 940, 560, 1, "arc", BRASS, -1);
      armchair(c, 700, 1004, 330, "#c76a43");
      cushion(c, 700, 870, 104, 0.1, "#efe0c4", "stripe", "#4c7f7a");
      lowTable(c, 430, 1050, 176, 104, "#7b4a2a", "drum");
      const top = books(c, 412, 938, 94, ["#33507a", "#e2ad4c"]);
      box(c, 398, top - 30, 34, 30, 6, "#fbf4e6");
      plant(c, 210, 1000, 330, "snake", "#c76a43");
      pendantLight(c, l.x, l.y, 60, 1);
    },
  },
  {
    name: "August", light: day, frame: "#f7f1e6",
    paint(c) {
      limewash(c, 0, 0, W, 560, "#dfc9b4", 28, 0.6);
      tiling(c, 0, 556, W, FLOOR - 556, "#2f7a63", 34, 90, 5, "#1f5444");
      box(c, 0, 544, W, 16, 3, "#f5ede0");
      checks(c, 0, W, FLOOR, TALL, "#f5ede0", "#2f7a63", 96);
      for (const x of [120, 960]) {
        box(c, x - 7, 250, 14, 80, 4, metal(c, x - 7, 0, x + 7, 0));
        oval(c, x, 232, 42, 42, "#fff6dc");
        pendantLight(c, x, 232, 44, 0.8);
      }
      bath(c, 560, 1000, 610);
      line(c, [[888, 1000], [888, 660], [884, 636], [860, 632], [836, 648]], metal(c, 830, 0, 894, 0), 10);
      plant(c, 104, 970, 360, "palm", "#f5ede0", "#4e8a54", 6);
      lowTable(c, 990, 1030, 120, 130, "#b67a48", "legs", "#b67a48");
      box(c, 966, 860, 26, 40, 5, "#e79a6d");
      box(c, 1000, 874, 20, 26, 4, "#f7efdf");
    },
  },
  {
    name: "September", light: evening(1.1), frame: "#8a5a34",
    paint(c) {
      limewash(c, 0, 0, W, 610, "#e8d9bd", 29, 0.6);
      tiling(c, 0, 596, W, 160, "#e7b98f", 54, 54, 6, "#c99a72", "#f3dcc0");
      // open shelves with the good crockery
      for (const [x, w] of [[180, 300], [900, 300]] as const) for (const y of [260, 420]) {
        shelf(c, x, y, w, "#a06a3c");
        for (let i = 0; i < 4; i++) {
          const u = x - w / 2 + 44 + i * 70;
          if ((i + y / 20) % 3 < 1) pot(c, u, y, 42, 62, ["#c4694a", "#4f7f86"][i % 2]!, "round");
          else if ((i + y / 20) % 3 < 2) for (let j = 0; j < 4; j++) oval(c, u, y - 5 - j * 8, 30, 6, tone(j % 2 ? "#f7efdf" : "#d9a552", 1));
          else box(c, u - 15, y - 52, 30, 52, 6, vGrad(c, y - 52, y, [[0, "#f7efdf"], [0.3, "#c98a4a"], [1, "#8c5426"]]));
        }
      }
      c.fillStyle = "#3f5a48";
      c.fillRect(0, 780, W, 260);
      for (let i = 0; i < 7; i++) {
        const x = i * 156 - 6;
        box(c, x + 5, 790, 146, 226, 3, vGrad(c, 790, 1016, [[0, tone("#54785f", 1.14)], [1, tone("#54785f", 0.76)]]));
        moulding(c, x + 20, 806, 116, 194, "#54785f");
        box(c, x + 58, 826, 40, 7, 3, metal(c, x + 58, 0, x + 98, 0));
      }
      box(c, -10, 748, W + 20, 34, 4, vGrad(c, 748, 782, [[0, "#fffaf0"], [0.4, "#efe3d0"], [1, "#b8a78e"]]));
      c.fillStyle = "#25352b";
      c.fillRect(0, 1016, W, 24);
      checks(c, 0, W, 1040, TALL, "#e8d9bd", "#c4694a", 128);
      line(c, [[540, 748], [540, 640], [552, 622], [580, 622], [590, 640], [590, 654]], metal(c, 536, 0, 596, 0), 11);
      bowl(c, 250, 748, 120, "#f7efdf", "#d7553a");
      stems(c, 820, 748, 170, "#4f7f86", "branch");
      box(c, 920, 690, 92, 58, 12, metal(c, 920, 0, 1012, 0, "#b9683f"));
    },
  },
  {
    name: "October", light: { ambient: [122, 92, 112], pools: [[540, 760, 720, 320, "#ffbf6a", 0.95], [540, 280, 640, 300, "#ffa860", 0.36]] }, frame: "#e6b04e",
    paint(c) {
      // Diwali
      limewash(c, 0, 0, W, FLOOR, "#a83258", 30);
      for (const [a, b] of [[-20, 270], [270, 540], [540, 810], [810, 1100]] as const) garland(c, a, b, 26, 66, "marigold", 13);
      for (const x of [60, 210, 870, 1020]) for (let j = 0; j < 17; j++) oval(c, x, 40 + j * 25, 12, 11, tone(j % 2 ? "#f7a823" : "#ee701c", 1));
      skirting(c, 0, FLOOR, W, 26, "#8f2849");
      boards(c, 0, W, FLOOR, TALL, "#7d4629", 10);
      console_(c, 540, 956, 760, 226, "#7a3f22", "deco");
      for (const x of [230, 316, 402, 488, 592, 678, 764, 850]) diya(c, x, 732, 1.1);
      pot(c, 540, 730, 74, 78, BRASS, "round");
      stems(c, 540, 690, 100, BRASS, "marigold");
      // rangoli and lamps on the floor
      for (const [k, col] of [[1, "#f7a823"], [0.82, "#f7efdf"], [0.64, "#ee4f7a"], [0.44, "#f7c93c"], [0.24, "#2f8f83"]] as const) {
        c.beginPath();
        for (let i = 0; i <= 96; i++) {
          const a = (i / 96) * TAU;
          const R = 236 * k * (1 + 0.1 * Math.cos(a * 12));
          c.lineTo(540 + Math.cos(a) * R, 1040 + Math.sin(a) * R * 0.2);
        }
        c.fillStyle = col;
        c.fill();
      }
      for (const [x, y] of [[262, 1040], [818, 1040], [390, 1086], [690, 1086], [130, 1000], [950, 1000]] as const) diya(c, x, y, 1.15);
    },
  },
  {
    name: "November", light: evening(1.1), frame: BRASS,
    paint(c) {
      // the wedding season: emerald and brass
      flutes(c, 0, 0, W, FLOOR, "#1f6350", 54);
      for (const x of [250, 830]) box(c, x - 3, 0, 6, FLOOR, 0, metal(c, x - 3, 0, x + 3, 0));
      skirting(c, 0, FLOOR, W, 30, "#17493b");
      checks(c, 0, W, FLOOR, TALL, "#efe6d6", "#26302c", 132);
      for (const x of [124, 956]) pendant(c, x, 0, 300, 74, "deco", 1);
      rug(c, 540, 1092, 880, 130, ["#d8b26a", "#1f6350", "#f3e6c8"], "round");
      sofa(c, 540, 990, 720, { col: "#b8456a", form: "channel", cushions: [[0.2, "#e6b04e", "plain"], [0.8, "#f0d8c4", "plain"]] });
      lowTable(c, 540, 1096, 260, 78, "#f2ece0", "drum");
      for (const x of [70, 1010]) stems(c, x, 962, 340, BRASS, "pampas", x);
      for (const x of [124, 956]) pendantLight(c, x, 300, 74, 0.8);
    },
  },
  {
    name: "December", light: { ambient: [112, 96, 116], pools: [[840, 640, 460, 460, "#ffcf8a", 0.8], [330, 820, 560, 360, "#ffb978", 0.62], [540, 200, 700, 260, "#ffc27a", 0.4]] }, frame: "#d9a552",
    paint(c) {
      limewash(c, 0, 0, W, FLOOR, "#5d5273", 31);
      windowPane(c, 40, 190, 250, 420, ["#1a2048", "#4a4684"], "city", "#cbb79a", false, 5);
      skirting(c, 0, FLOOR, W, 28, "#52486a");
      boards(c, 0, W, FLOOR, TALL, "#7f5334", 11);
      garland(c, -20, 400, 40, 60, "bulbs", 11);
      garland(c, 400, 760, 40, 50, "bulbs", 9);
      garland(c, 760, 1100, 40, 60, "bulbs", 9);
      rug(c, 540, 1094, 960, 150, ["#e8d9c0", "#a8433c", "#4b6b52"], "border");
      tree(c, 882, 990, 620);
      armchair(c, 330, 1010, 330, "#a8433c");
      cushion(c, 330, 880, 100, -0.1, "#e8d9c0", "check", "#4b6b52");
      for (const [x, y, w, h, col] of [[700, 1050, 110, 84, "#d9a552"], [800, 1070, 84, 60, "#a8433c"], [1000, 1052, 96, 100, "#e8d9c0"]] as const) {
        foot(c, x, y, w * 0.6, 10, 0.5);
        box(c, x - w / 2, y - h, w, h, 3, vGrad(c, y - h, y, [[0, tone(col, 1.1)], [1, tone(col, 0.7)]]));
        box(c, x - 6, y - h, 12, h, 0, "#f7efdf");
        for (const d of [-1, 1]) oval(c, x + d * 14, y - h - 7, 15, 8, "#f7efdf", d * 0.4);
      }
    },
  },
];

/** The picture's frame, the year over it and the month on a brass tag under it, the same in every room. */
function hangings(c: C, m: Month) {
  const { x, y, w, h } = PIC;
  c.save();
  drop(c, 0.6, 30, 18, 6);
  box(c, x - 22, y - 22, w + 44, h + 44, 3, tone(m.frame, 0.9));
  noShadow(c);
  for (const [d, k] of [[22, 1.35], [18, 0.95], [8, 0.62], [5, 1.2]] as const) box(c, x - d, y - d, w + 2 * d, h + 2 * d, 2, tone(m.frame, k));
  c.fillStyle = "#1a1016";
  c.fillRect(x, y, w, h);
  c.restore();
  raised(c, "2026", 540, 226, 164, BRASS);
  c.save();
  drop(c, 0.5, 8, 5);
  box(c, 540 - 74, y + h + 38, 148, 34, 5, metal(c, 466, 0, 614, 40, BRASS));
  noShadow(c);
  c.font = `650 21px ${FONT_UI}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "#3a2008";
  c.fillText(m.name, 540, y + h + 56);
  c.restore();
}

const room = (i: number, step?: boolean) =>
  partsLayer(`yr:${i}`, W, TALL, 0.86, [(c) => ROOMS[i]!.paint(c), (c) => {
    const m = ROOMS[i]!;
    hangings(c, m);
    relight(c, W, TALL, m.light);
  }], step);

// ——— The wall where they all hang ———

const PLUM = "#7b4660";
/** Five over the year, one at each side of it, five under. */
const HUNG: ReadonlyArray<readonly [x: number, y: number, w: number]> = [
  ...[0, 1, 2, 3, 4].map((i) => [78 + i * 194, 74, 148] as const),
  [44, 322, 132],
  [904, 322, 132],
  ...[0, 1, 2, 3, 4].map((i) => [78 + i * 194, 548, 148] as const),
];
const YEAR = { y: 474, size: 252 };
/** Where "202" and the last numeral are centred. */
const DIGITS = [455, 765] as const;

function wall(c: C) {
  limewash(c, 0, 0, W, 880, PLUM, 40);
  skirting(c, 0, 880, W, 30, "#6a3b52");
  boards(c, 0, W, 880, TALL + 90, "#8a5836", 14);
  rug(c, 540, 1096, 900, 120, ["#ecd9c0", "#a4546a", "#d9a552"], "border");
  console_(c, 540, 1000, 640, 196, "#a8683a", "cane");
  // what stands on it
  stems(c, 760, 805, 100, "#4f7f86", "pampas");
  const top = books(c, 560, 805, 104, ["#33507a", "#e2ad4c", "#c4694a"]);
  oval(c, 560, top - 13, 13, 13, metal(c, 547, top - 26, 573, top, BRASS));
  plant(c, 102, 1010, 300, "fiddle", "#ecd9c0");
  armchair(c, 962, 1016, 206, "#c8754e");
}
function hang(c: C, on: boolean) {
  mushroom(c, 316, 805, 92, "#e9b9a0", on ? 1 : 0);
  relight(c, W, TALL + 90, on
    ? { ambient: [156, 126, 122], pools: [[540, 420, 700, 320, "#ffe4b8", 0.66], [316, 770, 330, 220, "#ffd090", 0.7], [540, 980, 720, 220, "#ffc68a", 0.4]] }
    : { ambient: [98, 88, 118], pools: [[540, 420, 640, 380, "#ffd8b0", 0.3], [540, 980, 700, 200, "#c8a4b4", 0.2]] });
  for (const [i, [x, y, w]] of HUNG.entries()) {
    const h = (w * TALL) / W;
    const col = ROOMS[i]!.frame;
    c.save();
    drop(c, on ? 0.6 : 0.45, 16, 10, 3);
    box(c, x - 9, y - 9, w + 18, h + 18, 2, tone(col, on ? 0.95 : 0.55));
    noShadow(c);
    box(c, x - 6, y - 6, w + 12, h + 12, 1, tone(col, on ? 1.3 : 0.72));
    c.imageSmoothingQuality = "high";
    c.drawImage(room(i), x, y, w, h);
    c.drawImage(room((i + 1) % ROOMS.length), x + (PIC.x * w) / W, y + (PIC.y * w) / W, w / Q, h / Q);
    if (!on) {
      c.fillStyle = "rgba(24,14,34,.42)";
      c.fillRect(x, y, w, h);
    }
    // its picture light
    box(c, x + w / 2 - 30, y - 24, 60, 7, 3, metal(c, x + w / 2 - 30, 0, x + w / 2 + 30, 0, tone(BRASS, on ? 1 : 0.6)));
    c.restore();
    if (on) additive(c, () => {
      c.save();
      c.beginPath();
      c.rect(x - 40, y - 18, w + 80, h + 90);
      c.clip();
      pool(c, x + w / 2, y - 14, w * 0.78, h * 0.95, "#ffd79c", 0.46);
      c.restore();
    });
  }
}
const wallOf = (on: boolean, step?: boolean) => partsLayer(`yr:wall${on ? "on" : "off"}`, W, TALL + 90, 0.95, [wall, (c) => (hang(c, on), melt(c, W, 1030, 1186))], step);
const wallDusk = (step?: boolean) => wallOf(false, step);
const wallLit = (step?: boolean) => wallOf(true, step);

const digits = (text: string, on: boolean) => layer(`yr:d${text}${on}`, 520, 300, (c) => raised(c, text, 260, 234, YEAR.size, on ? "#eab45c" : "#a77f58", { shade: on ? 0.75 : 0.5 }), 1);

// ——— The dive ———

/** How many pictures deep we are: whole at each of `PASSES`, lingering a little in every room. */
function depth(ft: number) {
  let from = 0;
  for (let i = 0; i < PASSES.length; i++) {
    const to = PASSES[i]!;
    if (ft < to) {
      const p = seg(ft, from, to);
      if (i === 0) return 0.04 * p + 0.96 * Math.pow(p, 3.2);
      if (i === PASSES.length - 1) return i + E.out(p) * 0.86 + 0.14 * p;
      return i + lerp(p, E.sine(p), 0.55);
    }
    from = to;
  }
  return PASSES.length;
}

let deck: HTMLCanvasElement | null = null;

export const yearrooms: Room = {
  stars: { share: 0, to: 0 },
  prepare: () => prepareOne([...ROOMS.map((_, i) => () => room(i, true)), () => wallDusk(true), () => wallLit(true), ...["202", "6", "7"].flatMap((d) => [() => digits(d, false), () => digits(d, true)])]),
  draw(env: RoomEnv) {
    const { c, ft, t, art: logo } = env;
    const z = depth(ft);
    const last = ROOMS.length;
    if (z < last) dive(env, z);
    else {
      const on = go(ft, MIDNIGHT, MIDNIGHT + 0.7, E.out);
      if (on < 1) lay(env, wallDusk(), TALL + 90);
      if (on > 0) lay(env, wallLit(), TALL + 90, on);
      // the picture lights, one after another
      if (ft < 7.4) additive(c, () => {
        for (const [i, [x, y, w]] of HUNG.entries()) {
          const at = MIDNIGHT + 0.08 + i * 0.06;
          const a = appear(ft, at, at + 0.08) * (1 - seg(ft, at + 0.08, at + 0.7));
          if (a > 0) glow(c, x + w / 2, y + 40, 190, "#ffd79c", 0.55 * a);
        }
      });
      year(env, on);
      if (logo) {
        const k = go(ft, 6.75, 7.4, E.out);
        if (k > 0) {
          c.save();
          c.globalAlpha = k;
          sign(env, logo, 540, 392 - (1 - k) * 34, 600, 210, k * (0.95 + 0.05 * Math.sin(t * 1.6)), BRASS);
          c.restore();
        }
      }
      motes(c, "#ffdcb0", t, [80, 1000, 240, 860], 22, 0.45 * on, 11);
    }
  },
};

/** "2026" in brass, its 6 turning over to a 7 as midnight strikes. */
function year(env: RoomEnv, on: number) {
  const { c, ft } = env;
  const left = yearLeft(env);
  if (left <= 0) return;
  const turn = E.inOut(seg(ft, MIDNIGHT - 0.02, MIDNIGHT + 0.36));
  const put = (text: string, x: number, sx: number) => {
    for (const lit of [false, true]) {
      const a = left * (lit ? on : 1);
      if (a <= 0 || (!lit && on >= 1)) continue;
      c.save();
      c.globalAlpha *= a;
      c.translate(x, YEAR.y - 234);
      c.scale(sx, 1);
      c.drawImage(digits(text, lit), -260, 0, 520, 300);
      c.restore();
    }
  };
  put("202", DIGITS[0], 1);
  put(turn < 0.5 ? "6" : "7", DIGITS[1], Math.max(0.02, Math.abs(Math.cos(turn * Math.PI))));
}

/** Rooms inside rooms: this one, and the three we can see in its picture. */
function dive(env: RoomEnv, z: number) {
  const { c, s } = env;
  const e = edges(env);
  const n = Math.floor(z);
  // through a canvas of its own, so that the foot melts into the night however large the room is
  const x0 = Math.min(0, e.left);
  const wide = Math.max(W, e.right) - x0;
  const k = Math.min(1.25, s);
  deck ??= document.createElement("canvas");
  const [dw, dh] = [Math.ceil(wide * k), Math.ceil(1190 * k)];
  if (deck.width !== dw || deck.height !== dh) {
    deck.width = dw;
    deck.height = dh;
  }
  const d = deck.getContext("2d");
  if (!d) return;
  d.setTransform(1, 0, 0, 1, 0, 0);
  d.globalCompositeOperation = "source-over";
  d.clearRect(0, 0, dw, dh);
  d.setTransform(k, 0, 0, k, -x0 * k, 0);
  d.imageSmoothingQuality = "high";
  for (let i = 0; i < 4; i++) {
    const big = Math.pow(Q, z - n - i);
    const at = n + i;
    if (at > ROOMS.length) break;
    d.save();
    d.translate(STILL.x, STILL.y);
    d.scale(big, big);
    d.translate(-STILL.x, -STILL.y);
    if (at === ROOMS.length) {
      d.beginPath();
      d.rect(0, 0, W, TALL);
      d.clip();
      d.fillStyle = css(mix(PLUM, "#1a1016", 0.7));
      d.fillRect(0, 0, W, TALL);
      d.drawImage(wallDusk(), 0, 0, W, TALL + 90);
      for (const [text, x] of [["202", DIGITS[0]], ["6", DIGITS[1]]] as const) d.drawImage(digits(text, false), x - 260, YEAR.y - 234, 520, 300);
    } else if (i === 0) lay({ ...env, c: d }, room(at), TALL);
    else d.drawImage(room(at), 0, 0, W, TALL);
    // the glass is darker while it is far off
    if (i > 0) {
      d.fillStyle = `rgba(20,10,18,${0.26 * Math.min(1, i - (z - n))})`;
      d.fillRect(0, 0, W, TALL);
    }
    d.restore();
  }
  d.globalCompositeOperation = "destination-out";
  d.fillStyle = vGrad(d, 1010, 1140, [[0, "rgba(0,0,0,0)"], [0.5, "rgba(0,0,0,.42)"], [1, "#000"]]);
  d.fillRect(x0, 1010, wide, 200);
  c.drawImage(deck, x0, 0, wide, dh / k);
}
