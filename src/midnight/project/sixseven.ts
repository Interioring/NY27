/**
 * Six, Seven: the joke of this New Year (2026 to 2027 is "six, seven", and the move that goes with it,
 * two hands weighing up and down), told as a dining room. The year hangs over the table as opal glass
 * lamps. "202" keep still; the 6 and the 7 share one cord over a brass pulley, so when one comes down
 * the other goes up. They trade places twice slowly, then every hour, and the brass scales on the table
 * weigh along with them. At midnight the 6 is drawn up and goes out, and the 7 comes down into its
 * place and is lit. With a studio's logo the lamps are drawn up and its sign is lowered in their place.
 */
import { E, FONT_DISPLAY, HOURS, MIDNIGHT, W, additive, appear, clamp01, css, glow, layer, lerp, mix, motes, noShadow, partsLayer, pool, prepareOne, rgba, seg, vGrad, type Room, type RoomEnv } from "./kit.ts";
import { bowl, box, chairBack, chandigarh, drop, flutes, foot, go, lay, limewash, line, melt, metal, oval, relight, sign, skirting, stems, tone, boards, type C, type Light } from "./trendKit.ts";
import { SWINGS } from "./trendTimes.ts";

const TALL = 1200;
const OLIVE = "#7d8046";
const BRASS = "#d2a352";
const TABLE = 846;
const FLOOR = 872;

// ——— The room ———

function paint(c: C) {
  limewash(c, 0, 0, W, FLOOR, OLIVE, 12);
  // the ceiling's shadow, and the cornice
  c.fillStyle = vGrad(c, 0, 62, [[0, tone(OLIVE, 0.42)], [0.72, tone(OLIVE, 0.6)], [0.78, tone(OLIVE, 1.12)], [1, tone(OLIVE, 0.72)]]);
  c.fillRect(0, 0, W, 62);
  c.fillStyle = vGrad(c, 62, 130, [[0, "rgba(10,10,2,.5)"], [1, "rgba(10,10,2,0)"]]);
  c.fillRect(0, 62, W, 68);
  // fluted timber to the height of a chair's back
  flutes(c, 0, 664, W, FLOOR - 664, "#5a5a2c", 24);
  box(c, -10, 650, W + 20, 16, 2, vGrad(c, 650, 666, [[0, tone("#6e6d38", 1.4)], [0.4, tone("#6e6d38", 0.95)], [1, tone("#6e6d38", 0.55)]]));
  skirting(c, 0, FLOOR, W, 26, "#4c4b25");
  boards(c, 0, W, FLOOR, TALL, "#8a5c36", 5);

  // three cane chairs behind the table
  for (const x of [286, 540, 794]) chairBack(c, x, FLOOR + 60, 186, 250);
  // the table: a travertine top on two drums
  foot(c, 540, 1092, 470, 34, 0.7);
  for (const x of [270, 810]) {
    c.beginPath();
    c.rect(x - 78, TABLE + 20, 156, 226);
    c.ellipse(x, TABLE + 246, 78, 14, 0, 0, Math.PI * 2);
    c.fillStyle = metalStone(c, x);
    c.fill();
  }
  c.save();
  drop(c, 0.5, 24, 16);
  box(c, 84, TABLE, 912, 34, 17, vGrad(c, TABLE, TABLE + 34, [[0, "#fff3da"], [0.16, "#ecd9b8"], [0.6, "#cdb48c"], [1, "#8f7650"]]));
  c.restore();
  noShadow(c);
  for (let i = 0; i < 46; i++) {
    const x = 100 + ((i * 197) % 880);
    oval(c, x, TABLE + 9 + ((i * 7) % 18), 4 + ((i * 13) % 16), 1.3, "rgba(120,88,52,.36)");
  }
  // laid for four: plates, glasses, linen
  for (const x of [196, 388, 692, 884]) {
    oval(c, x, TABLE - 1, 54, 6, "#c9b795");
    oval(c, x, TABLE - 4, 50, 5.5, "#fbf4e4");
    oval(c, x, TABLE - 7, 34, 4, "#8d9150");
    glass(c, x + 66, TABLE - 1);
  }
  stems(c, 292, TABLE - 1, 214, "#d9c9a4", "marigold", 5);
  bowl(c, 790, TABLE - 1, 116, "#a75a34", "#e9a93a");
  // one at each end, from the side
  chandigarh(c, 66, 1100, 1.36, 1);
  chandigarh(c, 1014, 1100, 1.36, -1);
}
function metalStone(c: C, x: number) {
  const g = c.createLinearGradient(x - 78, 0, x + 78, 0);
  for (const [o, k] of [[0, 0.46], [0.3, 1.04], [0.55, 0.88], [1, 0.36]] as const) g.addColorStop(o, tone("#d6bf98", k));
  return g;
}
function glass(c: C, x: number, y: number) {
  oval(c, x, y, 13, 2.4, "rgba(255,250,230,.4)");
  line(c, [[x, y], [x, y - 34]], "rgba(255,250,230,.6)", 2);
  c.beginPath();
  c.moveTo(x - 13, y - 78);
  c.bezierCurveTo(x - 19, y - 46, x - 8, y - 34, x, y - 33);
  c.bezierCurveTo(x + 8, y - 34, x + 19, y - 46, x + 13, y - 78);
  c.closePath();
  c.fillStyle = "rgba(255,250,230,.16)";
  c.fill();
  c.strokeStyle = "rgba(255,250,230,.6)";
  c.lineWidth = 1.6;
  c.stroke();
}

const DUSK: Light = {
  ambient: [84, 86, 104],
  pools: [
    [430, 520, 620, 330, "#ffdca0", 0.34],
    [540, 880, 700, 200, "#e6c48c", 0.24],
    [960, 300, 420, 420, "#8f9ad8", 0.16],
  ],
};
const LIT: Light = {
  ambient: [168, 150, 112],
  pools: [
    [540, 470, 760, 380, "#ffe6b0", 0.86],
    [540, 800, 660, 190, "#ffdc9c", 0.6],
    [540, 1000, 760, 240, "#ffbf74", 0.36],
  ],
};
const room = (light: Light, key: string, step?: boolean) =>
  partsLayer(`six:${key}`, W, TALL, 0.8, [paint, (c) => (relight(c, W, TALL, light), melt(c, W, 1010, 1176))], step);
const dusk = (step?: boolean) => room(DUSK, "dusk", step);
const lit = (step?: boolean) => room(LIT, "lit", step);

// ——— The lamps ———

const SIZE = 262;
const CELL = { w: 240, h: 290, base: 232 };
/** The year's baseline. */
const LINE = 572;
const PITCH = 150;

/** One numeral as a lamp: opal glass in a brass edge, dark or lit. */
const numeral = (d: string, on: boolean) =>
  layer(`six:${d}${on ? "on" : "off"}`, CELL.w, CELL.h, (c) => {
    c.font = `700 ${SIZE}px ${FONT_DISPLAY}`;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.lineJoin = "round";
    const [x, y] = [CELL.w / 2, CELL.base];
    drop(c, on ? 0.3 : 0.5, 14, 12);
    c.strokeStyle = tone(BRASS, on ? 0.72 : 0.42);
    c.lineWidth = 11;
    c.strokeText(d, x + 2, y + 5);
    noShadow(c);
    c.strokeStyle = vGrad(c, y - 190, y, [[0, tone(BRASS, on ? 1.5 : 0.92)], [0.5, tone(BRASS, on ? 1 : 0.62)], [1, tone(BRASS, on ? 0.8 : 0.45)]]);
    c.lineWidth = 8;
    c.strokeText(d, x, y);
    c.fillStyle = on
      ? vGrad(c, y - 190, y, [[0, "#fffbe4"], [0.45, "#fff2bd"], [0.8, "#ffe08a"], [1, "#ffcb62"]])
      : vGrad(c, y - 190, y, [[0, "#a9a88a"], [0.5, "#85846a"], [1, "#605f4a"]]);
    c.fillText(d, x, y);
    // the glass's own sheen
    c.save();
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = "rgba(255,255,255,.16)";
    c.transform(1, 0, -0.3, 1, 0, 0);
    c.fillRect(CELL.w * 0.62, 0, 20, CELL.h);
    c.restore();
  }, 1);

function hang(c: C, d: string, x: number, y: number, from: number, on: number) {
  // two brass caps on its cord
  line(c, [[x, from], [x, y - 186]], "rgba(24,20,8,.9)", 3.4);
  line(c, [[x - 0.8, from], [x - 0.8, y - 186]], `rgba(255,232,180,${0.25 + 0.3 * on})`, 1);
  if (on > 0) {
    additive(c, () => {
      glow(c, x, y - 92, 250, "#ffcf74", 0.32 * on);
      glow(c, x, y - 92, 130, "#fff0b8", 0.18 * on);
    });
  }
  box(c, x - 9, y - 200, 18, 20, 4, metal(c, x - 9, 0, x + 9, 0, tone(BRASS, 0.55 + 0.45 * on)));
  const at = [x - CELL.w / 2, y - CELL.base, CELL.w, CELL.h] as const;
  const a = c.globalAlpha;
  if (on < 1) c.drawImage(numeral(d, false), ...at);
  if (on > 0) {
    c.globalAlpha = a * on;
    c.drawImage(numeral(d, true), ...at);
    c.globalAlpha = a;
  }
}

// ——— The trade ———

/** 0 with the 6 down, 1 with the 7 down: each trade swings a little past and settles. */
function weigh(ft: number) {
  let k = 0;
  const times = [...SWINGS, MIDNIGHT - 0.06];
  for (let i = 0; i < times.length; i++) {
    const at = times[i]!;
    if (ft < at) break;
    const room = (times[i + 1] ?? at + 0.62) - at;
    const long = Math.min(0.62, Math.max(0.13, room * 0.94));
    const p = seg(ft, at, at + long);
    const e = long > 0.3 ? E.back(p) : E.out(p);
    k = i % 2 ? 1 - e : e;
  }
  return k;
}

const RAIL = 84;
const WHEEL = 172;

export const sixseven: Room = {
  stars: { share: 0, to: 0 },
  prepare: () => prepareOne([() => dusk(true), () => lit(true), ...["2", "0", "6", "7"].flatMap((d) => [() => numeral(d, false), () => numeral(d, true)])]),
  draw(env: RoomEnv) {
    const { c, ft, t, art } = env;
    const on = go(ft, MIDNIGHT + 0.06, MIDNIGHT + 0.5, E.out);
    if (on < 1) lay(env, dusk(), TALL);
    if (on > 0) lay(env, lit(), TALL, on);

    const k = weigh(ft);
    const end = go(ft, MIDNIGHT - 0.06, MIDNIGHT + 0.5);
    // the year stands a place to the left while two numerals share the end of it, and centres as one goes
    const x0 = lerp(258, 315, end);
    const breath = 1 + 0.03 * Math.sin(t * 1.7);
    const up = art ? go(ft, 6.42, 7.05) : 0;
    const rise = up * 620;

    // the rail, and a bulb on it for every hour
    box(c, 96, RAIL, 888, 10, 5, vGrad(c, RAIL, RAIL + 10, [[0, tone(BRASS, 1.4)], [0.5, tone(BRASS, 0.95)], [1, tone(BRASS, 0.5)]]));
    for (const x of [150, 930]) box(c, x - 5, 40, 10, RAIL - 40, 2, metal(c, x - 5, 0, x + 5, 0, BRASS));
    for (let i = 0; i < 12; i++) {
      const x = 126 + i * 75.3;
      const a = appear(ft, HOURS[i]!, HOURS[i]! + 0.16);
      box(c, x - 5, RAIL + 9, 10, 9, 2, tone(BRASS, 0.8));
      oval(c, x, RAIL + 27, 9.5, 11, css(mix("#57553c", "#fff4c8", a)));
      if (a > 0) {
        const pop = 1 - seg(ft, HOURS[i]!, HOURS[i]! + 0.45);
        additive(c, () => glow(c, x, RAIL + 27, 46 + 60 * pop, "#ffd27a", (0.5 + 0.4 * pop) * a * breath));
      }
    }

    if (up < 1) {
      c.save();
      c.globalAlpha = 1 - seg(up, 0.7, 1);
      const old = lerp(0.42, 1, on) * breath;
      for (const [i, d] of ["2", "0", "2"].entries()) hang(c, d, x0 + i * PITCH, LINE - rise, RAIL + 10, clamp01(old));

      // the pulley and its cord: what one numeral gives, the other takes
      const wx = lerp(x0 + 3.5 * PITCH, x0 + 2.5 * PITCH, end);
      const r = PITCH / 2;
      const amp = 170;
      const y6 = LINE - lerp(k * amp, 196, end);
      const y7 = LINE - (1 - k) * amp * (1 - end * 0.0);
      const wy = WHEEL - rise;
      line(c, [[wx, RAIL + 8], [wx, wy]], tone(BRASS, 0.8), 9);
      // the 6 goes out for good; the 7 is lit as it lands
      const l6 = (0.2 + 0.8 * (1 - k)) * (1 - seg(ft, MIDNIGHT - 0.06, MIDNIGHT + 0.12)) * (0.4 + 0.5 * appear(ft, 1, 1.6));
      const l7 = Math.max(k * 0.8 * (1 - end), on) * Math.min(1, breath);
      const gone = 1 - go(ft, MIDNIGHT + 0.25, MIDNIGHT + 0.85);
      c.save();
      c.globalAlpha *= gone;
      if (gone > 0) hang(c, "6", wx - r, y6 - rise - (1 - gone) * 160, wy, clamp01(l6));
      c.restore();
      hang(c, "7", wx + r, y7 - rise, wy, clamp01(l7));
      wheel(c, wx, wy, r, (k * amp) / r);
      c.restore();
      // the drop's flash
      const hit = ft >= MIDNIGHT ? 1 - seg(ft, MIDNIGHT + 0.12, MIDNIGHT + 0.8) : 0;
      if (hit > 0 && on > 0) additive(c, () => pool(c, wx + r, LINE - 90, 420, 330, "#ffdc90", 0.5 * hit * on));
    }

    scales(c, 540, TABLE - 2, (k - 0.5) * 2 * (1 - 0.25 * end), on);

    if (art) {
      const down = go(ft, 6.75, 7.6, E.back);
      if (down > 0) {
        const y = lerp(-220, 480, down);
        const b = sign(env, art, 540, y, 640, 270, go(ft, 7.3, 7.8) * breath, BRASS);
        for (const d of [-1, 1]) {
          line(c, [[540 + d * b.w * 0.36, RAIL + 10], [540 + d * b.w * 0.36, y - b.h / 2 - 5]], "rgba(24,20,8,.9)", 3.4);
          line(c, [[540 + d * b.w * 0.36 - 0.8, RAIL + 10], [540 + d * b.w * 0.36 - 0.8, y - b.h / 2 - 5]], "rgba(255,232,180,.4)", 1);
        }
      }
    }
    if (on > 0) motes(c, "#ffe2a0", t, [120, 960, 300, 830], 24, 0.5 * on, 9);
  },
};

function wheel(c: C, x: number, y: number, r: number, turn: number) {
  c.save();
  c.translate(x, y);
  drop(c, 0.5, 12, 8);
  c.lineWidth = 12;
  c.strokeStyle = metal(c, -r, -r, r, r, BRASS);
  c.beginPath();
  c.arc(0, 0, r - 5, 0, Math.PI * 2);
  c.stroke();
  noShadow(c);
  c.rotate(turn);
  for (let i = 0; i < 5; i++) {
    c.rotate((Math.PI * 2) / 5);
    box(c, -3.5, 8, 7, r - 18, 2, tone(BRASS, 0.95));
  }
  oval(c, 0, 0, 13, 13, metal(c, -13, -13, 13, 13, BRASS));
  c.restore();
}

/** The brass scales on the table: `k` -1 with the left pan down, 1 with the right. */
function scales(c: C, x: number, y: number, k: number, on: number) {
  const col = tone(BRASS, 0.62 + 0.4 * on);
  c.save();
  c.translate(x, y);
  oval(c, 0, -3, 44, 6, metal(c, -44, 0, 44, 0, col));
  line(c, [[0, -4], [0, -152]], metal(c, -5, 0, 5, 0, col), 8);
  oval(c, 0, -158, 9, 9, metal(c, -9, -167, 9, -149, col));
  const a = k * 0.2;
  const L = 104;
  for (const d of [-1, 1]) {
    const [ex, ey] = [d * L * Math.cos(a), -146 + d * L * Math.sin(a)];
    line(c, [[0, -146], [ex, ey]], col, 6);
    for (const s of [-1, 1]) line(c, [[ex, ey], [ex + s * 34, ey + 82]], rgba(tone(BRASS, 1), 0.55 + 0.3 * on), 1.6);
    const fruit = d < 0 ? "#e9a93a" : "#c7d16a";
    for (const o of [-12, 12]) oval(c, ex + o, ey + 73, 12, 12, tone(fruit, 0.7 + 0.35 * on));
    c.beginPath();
    c.ellipse(ex, ey + 82, 38, 19, 0, 0, Math.PI);
    c.closePath();
    c.fillStyle = metal(c, ex - 38, 0, ex + 38, 0, col);
    c.fill();
    oval(c, ex, ey + 82, 38, 4.4, tone(BRASS, 0.5 + 0.5 * on));
  }
  c.restore();
}
