/**
 * Mix & Match: the picture book cut into strips, as a living room. The lamp, the wall and the sofa are
 * three strips that slide through five styles by themselves, so the room is always a mad mixture:
 * an Art Deco lamp over a Jodhpur wall over a pop sofa. One strip moves on every hour. By eleven the
 * lamp and the wall agree; at midnight the sofa clicks in, the cuts close, the lamp comes on, and the
 * 6 turns over to a 7. With a studio's logo, its sign is hung in the year's place.
 *
 * All five rooms are drawn to one plan, so any lamp fits any wall fits any sofa.
 */
import { E, FONT_UI, HOURS, MIDNIGHT, W, additive, appear, clamp01, edges, glow, layer, lerp, motes, partsLayer, pool, prepareOne, rr, seg, vGrad, yearLeft, type Colour, type Room, type RoomEnv } from "./kit.ts";
import { art, boards, books, bowl, box, checks, drop, flutes, foot, go, lay, limewash, line, lowTable, melt, metal, moulding, mushroom, oval, pendant, pendantLight, plant, raised, relight, rug, shape, sign, skirting, sofa, stems, tone, type C, type Light } from "./trendKit.ts";

const TALL = 1200;
const FLOOR = 880;
/** Where the room is cut: the lamp over this, the sofa under the other, the wall between. */
const CUTS = [312, 640] as const;
const LAMP = { y: 176, r: 118 };
const YEAR = { y: 566, size: 246 };
const SEAT = { y: 1034, w: 700 };
const DIGITS = [458, 754] as const;
const BRASS = "#e0a750";

interface Style {
  name: string;
  paint(c: C, on: number): void;
  light: Light;
  /** How it writes the year. */
  write(c: C, text: string, x: number): void;
}
/** Four numerals a person would call the style by. */
const plain = (c: C, text: string, font: string, col: (i: number) => Colour, step: number, depth = 5) => {
  for (const [i, d] of [...text].entries()) raised(c, d, 540 + (i - 1.5) * step, YEAR.y, 230, col(i), { font, depth, shade: 0.42 });
};

const STYLES: readonly Style[] = [
  {
    name: "Japandi",
    light: { ambient: [214, 204, 196], pools: [[540, 440, 900, 620, "#fff2dc", 0.38], [540, 1040, 760, 240, "#ffe9cc", 0.3]] },
    write: (c, text) => plain(c, text, `300 238px ${FONT_UI}`, () => "#a9794c", 148, 6),
    paint(c, on) {
      limewash(c, 0, 0, W, FLOOR, "#e5dac6", 4);
      // oak slats at both sides
      for (const x of [-10, 906]) flutes(c, x, 0, 184, FLOOR, "#c9a074", 23);
      skirting(c, 174, FLOOR - 16, 732, 26, "#d9cbb2");
      boards(c, 0, W, FLOOR, TALL, "#d6b48a", 4);
      rug(c, 540, 1132, 880, 128, ["#efe6d6", "#cdbfa6", "#b9a98e"], "round");
      pendant(c, 540, -20, LAMP.y, LAMP.r, "paper", on);
      sofa(c, 540, SEAT.y, SEAT.w, { col: "#d9ccb6", form: "curve", wood: "#b98c5c", cushions: [[0.2, "#8c9a7e", "plain"], [0.34, "#efe6d4", "stripe", "#b7a384"], [0.8, "#a9794c", "plain"]] });
      plant(c, 984, 1050, 430, "olive", "#e8dccb", "#7d8d68", 3);
      lowTable(c, 540, 1144, 236, 62, "#c79a6a", "legs", "#a87848");
      bowl(c, 540, 1080, 70, "#efe6d6", "#9aa67e");
      stems(c, 92, 1046, 240, "#a98d6c", "branch", 4);
    },
  },
  {
    name: "Art Deco",
    light: { ambient: [196, 188, 182], pools: [[540, 420, 820, 600, "#ffe6bc", 0.48], [540, 1040, 760, 240, "#ffdcae", 0.34]] },
    write: (c, text) => plain(c, text, `700 226px "Bodoni Moda", serif`, () => "#e6b45c", 142),
    paint(c, on) {
      flutes(c, 0, 0, W, FLOOR, "#1f6a5a", 40);
      // gilt fans over a gilt rail
      for (let i = -1; i <= 6; i++) for (let k = 1; k <= 4; k++) {
        c.strokeStyle = "rgba(231,184,96,.6)";
        c.lineWidth = 2.6;
        c.beginPath();
        c.arc(90 + i * 180, 98, k * 22, Math.PI, Math.PI * 2);
        c.stroke();
      }
      box(c, 0, 98, W, 9, 0, metal(c, 0, 98, W, 107, BRASS));
      for (const x of [58, 872]) art(c, x, 372, 150, 206, "sun", ["#143f3a", "#e6b45c", "#f3dfb6", "#c8543e"], BRASS);
      skirting(c, 0, FLOOR - 34, W, 44, "#17201f");
      checks(c, 0, W, FLOOR, TALL, "#f1e8d8", "#1d2526", 118);
      rug(c, 540, 1132, 900, 122, ["#17201f", "#e6b45c", "#f1e2c4"], "wave");
      pendant(c, 540, -20, LAMP.y, LAMP.r, "deco", on);
      sofa(c, 540, SEAT.y, SEAT.w, { col: "#d4788a", form: "channel", wood: BRASS, cushions: [[0.18, "#e6b45c", "plain"], [0.82, "#1f6a5a", "plain"]] });
      plant(c, 1006, 1050, 330, "palm", "#1d2526", "#3f8a62", 5);
      lowTable(c, 540, 1144, 230, 60, "#1d2526", "drum", BRASS);
      mushroom(c, 92, 936, 92, "#e6b45c", on);
      box(c, 48, 936, 88, 12, 4, metal(c, 48, 936, 136, 948, BRASS));
      box(c, 86, 946, 12, 112, 3, metal(c, 86, 946, 98, 1058, BRASS));
      foot(c, 92, 1060, 48);
      oval(c, 92, 1058, 36, 7, tone(BRASS, 0.8));
    },
  },
  {
    name: "Jodhpur",
    light: { ambient: [210, 200, 202], pools: [[540, 420, 900, 620, "#fff0d2", 0.42], [540, 1040, 760, 240, "#ffe2b8", 0.32]] },
    write: (c, text) => plain(c, text, `800 232px ${FONT_UI}`, () => "#f5a623", 146, 8),
    paint(c, on) {
      limewash(c, 0, 0, W, FLOOR, "#3f80c4", 7);
      // a scalloped border, and arched niches at both sides
      for (let i = 0; i < 14; i++) oval(c, i * 80 + 40, 62, 40, 34, i % 2 ? "#f3e6cf" : "#f0a23a");
      box(c, 0, 0, W, 60, 0, vGrad(c, 0, 60, [[0, "#c9552f"], [1, "#e0683a"]]));
      for (const x of [134, 946]) {
        const arch = (k: number) => {
          c.beginPath();
          c.moveTo(x - 84 * k, 616);
          c.lineTo(x - 84 * k, 452);
          c.bezierCurveTo(x - 84 * k, 392, x - 30 * k, 392, x, 356 + (1 - k) * 60);
          c.bezierCurveTo(x + 30 * k, 392, x + 84 * k, 392, x + 84 * k, 452);
          c.lineTo(x + 84 * k, 616);
          c.closePath();
        };
        arch(1);
        c.fillStyle = "#f3e6cf";
        c.fill();
        arch(0.84);
        c.fillStyle = vGrad(c, 380, 616, [[0, "#1f4d86"], [1, "#2f6cae"]]);
        c.fill();
        stems(c, x, 610, 120, "#d9683a", "marigold", 3);
      }
      skirting(c, 0, FLOOR - 24, W, 34, "#f3e6cf");
      boards(c, 0, W, FLOOR, TALL, "#b9683f", 6);
      rug(c, 540, 1132, 900, 128, ["#d8452f", "#f0b03f", "#2f8f86"], "bands");
      pendant(c, 540, -20, LAMP.y, LAMP.r, "cane", on);
      sofa(c, 540, SEAT.y, SEAT.w, { col: "#f1dfc0", form: "cane", wood: "#8a4f2a", cushions: [[0.16, "#d6336c", "ikat", "#ffd27a"], [0.3, "#f0a23a", "stripe", "#a63a2a"], [0.7, "#2f8f86", "ikat", "#f6e6c4"], [0.84, "#d8452f", "block", "#ffd27a"]] });
      plant(c, 984, 1050, 420, "monstera", "#d9683a", "#3f8a4c", 4);
      lowTable(c, 540, 1144, 230, 56, "#8a4f2a", "slab", "#8a4f2a");
      bowl(c, 540, 1084, 74, "#e6b45c", "#f7a823");
      stems(c, 92, 1050, 230, "#2f6cae", "pampas", 9);
    },
  },
  {
    name: "Pop",
    light: { ambient: [220, 212, 212], pools: [[540, 420, 900, 620, "#fff4e4", 0.4], [540, 1040, 760, 240, "#fff0dc", 0.3]] },
    write: (c, text) => plain(c, text, `800 236px ${FONT_UI}`, (i) => ["#2c56e8", "#f2c230", "#e8452f", "#1fa07c"][i]!, 150, 12),
    paint(c, on) {
      limewash(c, 0, 0, W, FLOOR, "#f39ab4", 9, 0.6);
      // paint blocks: a sun behind the lamp, a wave, some confetti
      oval(c, 540, 250, 300, 250, "#ffd23f");
      shape(c, [[0, 0], [330, 0], [0, 300]], "#33b8a4");
      shape(c, [[W, 0], [W, 300], [750, 0]], "#ff7043");
      for (const [i, [x, y]] of ([[74, 430], [196, 540], [92, 640], [1000, 410], [890, 520], [1004, 640], [220, 380], [866, 360]] as const).entries()) {
        const col = ["#2c56e8", "#1fa07c", "#e8452f", "#fff3dc"][i % 4]!;
        if (i % 3 === 0) line(c, [[x - 30, y], [x - 12, y - 20], [x + 6, y], [x + 24, y - 20], [x + 42, y]], col, 9);
        else if (i % 3 === 1) oval(c, x, y, 17, 17, col);
        else shape(c, [[x - 20, y + 16], [x, y - 20], [x + 20, y + 16]], col);
      }
      skirting(c, 0, FLOOR - 24, W, 34, "#2c56e8");
      checks(c, 0, W, FLOOR, TALL, "#fff3dc", "#33b8a4", 118);
      rug(c, 540, 1132, 880, 126, ["#ffd23f", "#e8452f", "#2c56e8"], "wave");
      pendant(c, 540, -20, LAMP.y, LAMP.r, "pop", on);
      sofa(c, 540, SEAT.y, SEAT.w, { col: "#2c56e8", form: "pop", wood: "#e8452f", cushions: [[0.2, "#ffd23f", "dot", "#e8452f"], [0.8, "#ff8fab", "check", "#fff3dc"]] });
      plant(c, 984, 1050, 380, "snake", "#ffd23f", "#2f9a62", 4);
      lowTable(c, 540, 1144, 210, 60, "#ff7043", "pop", "#1fa07c");
      mushroom(c, 92, 936, 100, "#e8452f", on);
      box(c, 42, 936, 100, 122, 50, "#ffd23f");
    },
  },
  {
    name: "Indo-modern",
    light: { ambient: [156, 142, 144], pools: [[540, 420, 800, 560, "#ffe2b8", 0.42], [540, 1040, 760, 240, "#ffd6a8", 0.3]] },
    write: (c, text, x) => raised(c, text, x, YEAR.y, YEAR.size, "#e8ab4e"),
    paint(c, on) {
      limewash(c, 0, 0, W, FLOOR, "#a93f38", 12);
      moulding(c, 246, 336, 588, 290, "#a93f38");
      moulding(c, 246, 40, 588, 262, "#a93f38");
      for (const x of [44, 872]) {
        art(c, x, 344, 164, 268, "jali", ["#5c1f26", "#e8ab4e", "#f3dcb4", "#c8543e"], "#c98c42", 0.02);
        moulding(c, x - 12, 40, 188, 262, "#a93f38");
      }
      skirting(c, 0, FLOOR - 40, W, 50, "#8e332f");
      boards(c, 0, W, FLOOR, TALL, "#a0623a", 11);
      rug(c, 540, 1132, 900, 128, ["#f1dcbc", "#c04a35", "#e8ab4e"], "border");
      pendant(c, 540, -20, LAMP.y, LAMP.r, "dome", on, BRASS);
      sofa(c, 540, SEAT.y, SEAT.w, { col: "#f0c27c", form: "cane", wood: "#6e3b22", cushions: [[0.15, "#c04a35", "ikat", "#ffd9a0"], [0.29, "#2e6b5a", "plain"], [0.71, "#f3dcb4", "block", "#c04a35"], [0.85, "#7a2c4a", "ikat", "#f0b45c"]] });
      plant(c, 984, 1050, 430, "fiddle", "#c98c42", "#4f8a55", 3);
      lowTable(c, 540, 1144, 230, 58, "#6e3b22", "drum", BRASS);
      books(c, 540, 1086, 90, ["#2e6b5a", "#e8ab4e"], 3);
      mushroom(c, 92, 936, 96, "#f0c27c", on);
      box(c, 44, 936, 96, 14, 4, "#6e3b22");
      for (const x of [56, 118]) box(c, x, 948, 10, 110, 2, "#5a2f1b");
      foot(c, 92, 1060, 52);
    },
  },
];
const LAST = STYLES.length - 1;

const room = (i: number, on = false, step?: boolean) => partsLayer(`mm:${i}${on}`, W, TALL, 0.86, [(c) => STYLES[i]!.paint(c, on ? 1 : 0), (c) => {
  const s = STYLES[i]!;
  if (i !== LAST) s.write(c, "2026", 540);
  relight(c, W, TALL, on ? { ambient: [168, 142, 134], pools: [[540, 330, 640, 470, "#ffe4b4", 0.74], [92, 900, 260, 230, "#ffce8c", 0.6], [540, 1040, 780, 250, "#ffd8a4", 0.54]] } : s.light);
  if (on) {
    pendantLight(c, 540, LAMP.y, LAMP.r, 0.95);
    pendantLight(c, 92, 890, 56, 0.7);
  }
  melt(c, W, 1040, 1186);
}], step);
const digits = (text: string, on: boolean) => layer(`mm:d${text}${on}`, 520, 300, (c) => {
  c.translate(260 - 540, 234 - YEAR.y);
  raised(c, text, 540, YEAR.y, YEAR.size, on ? "#f2b85a" : "#c98f48", { shade: on ? 0.7 : 0.5 });
}, 1);

// ——— The strips ———

/** What each strip shows, stop after stop: never two alike in the room until ten o'clock. */
const STOPS = [
  [0, 1, 0, 3, 2, LAST],
  [0, 2, 1, 0, 3, LAST],
  [0, 3, 2, 1, 0, LAST],
] as const;
/** The first spin of each runs on through a couple more styles. */
const SPIN = [[0, 3, 2, 1], [0, 1, 3, 2], [0, 2, 1, 3]] as const;
const SPUN = [1.0, 1.7, 2.4] as const;

interface Reel {
  from: number;
  to: number;
  /** How far across, 0 to 1. */
  k: number;
  /** How fast it is going, in widths a second. */
  v: number;
}
function reelAt(b: number, t: number): Reel {
  const s = SPUN[b]!;
  if (t < s + 0.34) {
    const at = (x: number) => 3 * E.inOut(seg(x, s, s + 0.34));
    const p = Math.min(2.9999, at(t));
    const i = Math.floor(p);
    if (at(t) >= 3) return { from: SPIN[b]![3], to: SPIN[b]![3], k: 0, v: 0 };
    return { from: SPIN[b]![i]!, to: SPIN[b]![i + 1]!, k: p - i, v: (at(t + 0.008) - at(t - 0.008)) / 0.016 };
  }
  for (let n = 0; n < 4; n++) {
    const end = HOURS[b + n * 3]!;
    const start = end - 0.17;
    if (t < start) return { from: STOPS[b]![n + 1]!, to: STOPS[b]![n + 1]!, k: 0, v: 0 };
    if (t < end) {
      const at = (x: number) => E.sine(seg(x, start, end));
      return { from: STOPS[b]![n + 1]!, to: STOPS[b]![n + 2]!, k: at(t), v: (at(t + 0.008) - at(t - 0.008)) / 0.016 };
    }
  }
  return { from: LAST, to: LAST, k: 0, v: 0 };
}
/** When a strip last knocked into its stop. */
const landed = (b: number, t: number) => [SPUN[b]! + 0.34, ...[0, 1, 2, 3].map((n) => HOURS[b + n * 3]!)].filter((x) => x <= t).pop() ?? -9;

function strip(env: RoomEnv, b: number, gap: number) {
  const { c, ft } = env;
  const { left, right } = edges(env);
  const [y0, y1] = [[-400, CUTS[0] - gap], [CUTS[0] + gap, CUTS[1] - gap], [CUTS[1] + gap, TALL]][b] as [number, number];
  const wide = right - left;
  const r = reelAt(b, ft);
  // moving, it is a blur the length of a frame's travel
  const n = r.v ? 4 : 1;
  c.save();
  c.beginPath();
  c.rect(left, y0, wide, y1 - y0);
  c.clip();
  const knock = clamp01(1 - (ft - landed(b, ft)) / 0.13);
  if (knock > 0 && knock < 1) c.translate(-7 * knock * Math.sin(knock * 9), 0);
  for (let j = 0; j < n; j++) {
    const k = clamp01(r.k + (n > 1 ? (j / (n - 1) - 0.5) * r.v * 0.016 : 0));
    const seam = right - wide * k;
    for (const [at, x, a, w] of [[r.from, -wide * k, left, seam - left], [r.to, wide * (1 - k), seam, right - seam]] as const) {
      if (w <= 0.5) continue;
      c.save();
      c.beginPath();
      c.rect(a - 8, y0, w + 16, y1 - y0);
      c.clip();
      c.translate(x, 0);
      lay(env, room(at), TALL, 1 / (j + 1));
      if (at === LAST && b === 1) year(env, 0, 1 / (j + 1));
      c.restore();
    }
  }
  c.restore();
}

/** What the strip is, on a tag at its edge. */
function tag(env: RoomEnv, b: number, a: number) {
  const { c, ft } = env;
  const r = reelAt(b, ft);
  if (r.v || a <= 0) return;
  const y = [CUTS[0] - 38, CUTS[1] - 38, 700][b]!;
  c.save();
  c.globalAlpha = a * appear(ft, landed(b, ft), landed(b, ft) + 0.07);
  c.font = `600 27px ${FONT_UI}`;
  c.textBaseline = "middle";
  const text = STYLES[r.from]!.name;
  const w = c.measureText(text).width + 40;
  drop(c, 0.35, 10, 5);
  c.beginPath();
  rr(c, 1046 - w, y - 23, w, 46, 23);
  c.fillStyle = "#fdf3e4";
  c.fill();
  c.shadowColor = "transparent";
  c.fillStyle = "#3a1a20";
  c.textAlign = "left";
  c.fillText(text, 1046 - w + 20, y + 2);
  c.restore();
}

/** The last room's year: its 6 turns over to a 7 as midnight strikes. */
function year(env: RoomEnv, on: number, alpha = 1) {
  const { c, ft } = env;
  const left = yearLeft(env) * alpha;
  if (left <= 0) return;
  const turn = E.inOut(seg(ft, MIDNIGHT, MIDNIGHT + 0.36));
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

export const mixmatch: Room = {
  stars: { share: 0, to: 0 },
  prepare: () => prepareOne([...STYLES.map((_, i) => () => room(i, false, true)), () => room(LAST, true, true), ...["202", "6", "7"].flatMap((d) => [() => digits(d, false), () => digits(d, true)])]),
  draw(env: RoomEnv) {
    const { c, ft, t, art: logo } = env;
    // the cuts open as the first strip goes, and close when they all agree
    const cut = 6 * E.out(seg(ft, 0.72, 1.02)) * (1 - E.out(seg(ft, MIDNIGHT, MIDNIGHT + 0.22)));
    const on = go(ft, MIDNIGHT + 0.02, MIDNIGHT + 0.4, E.out);
    if (on < 1) {
      if (cut <= 0) lay(env, room(ft < MIDNIGHT ? 0 : LAST), TALL);
      if (cut <= 0 && ft > MIDNIGHT) year(env, 0);
      if (cut > 0) for (const b of [0, 1, 2]) strip(env, b, cut);
      for (const b of [0, 1, 2]) tag(env, b, cut / 6);
    }
    if (on > 0) {
      lay(env, room(LAST, true), TALL, on);
      year(env, on);
      const breath = 0.5 + 0.5 * Math.sin(t * 1.4);
      const flash = Math.sin(clamp01(seg(ft, MIDNIGHT, MIDNIGHT + 0.8)) * Math.PI);
      additive(c, () => {
        pool(c, 540, LAMP.y + 80, 620, 420, "#ffca7e", (0.1 + 0.04 * breath) * on + 0.22 * flash);
        glow(c, 540, LAMP.y + 30, 250, "#ffd08a", (0.16 + 0.05 * breath) * on);
        glow(c, 92, 896, 150, "#ffc27a", (0.12 + 0.05 * breath) * on);
      });
      motes(c, "#ffe0b0", t, [90, 990, 260, 860], 22, 0.45 * on, 21);
    }
    if (logo) {
      const k = go(ft, 6.72, 7.4, E.out);
      if (k > 0) {
        c.save();
        c.globalAlpha = clamp01(k * 1.4);
        sign(env, logo, 540, lerp(446, 480, k), 560, 230, k, BRASS);
        c.restore();
      }
    }
  },
};
