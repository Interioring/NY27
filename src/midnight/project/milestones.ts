/**
 * The Full House: a studio's own numbers (the user's request, 22 Dec 2026, and their choice of this
 * concept from three). A house is cut open like an architect's section, and each number has a room
 * in it: the camera visits the room while it is still bare lines, the number counts up on its wall,
 * and the room is painted, furnished and lit round it. Then the camera steps back to the whole
 * house; twelve globes come on along the roof, one an hour, to its sign, which turns to 2027 at
 * midnight as every light comes up. A studio's logo takes the sign's place.
 *
 * One number has the house to itself, two have a floor each, three a floor and two rooms, four a
 * room each. The film shows only the numbers it is given: with none, the rooms stand without any.
 * The rooms themselves are in ./milestonesRooms.ts.
 */
import { countAt, type Milestone } from "../../../shared/milestones.ts";
import {
  E,
  FONT_DISPLAY,
  FONT_UI,
  INTRO,
  MIDNIGHT,
  TAU,
  additive,
  appear,
  css,
  drawArt,
  drawYear,
  edges,
  glow,
  ground,
  hGrad,
  hour,
  lerp,
  lit,
  logoBox,
  mix,
  motes,
  mulberry32,
  night,
  noShadow,
  partial,
  poly,
  pool,
  prepareOne,
  rgba,
  rr,
  seg,
  shadow,
  vGrad,
  yearLeft,
  type LogoArt,
  type Room,
  type RoomEnv,
} from "./kit.ts";
import { STAND, interior, paintRoom, roomsFor, type Interior, type RoomKind } from "./milestonesRooms.ts";

/** The cut: the walls and slabs the section is taken through, left pale, as a drawing leaves them. */
const CUT = "#ece2cf";
const LINE = "#eadfca";
const LIT = "#ffc880";
const FIGURE = "#fff4de";
const EARTH = "#0b151c";

// ——— The house, in frame units ———

const WALL = 14;
/** The ground line; the ground floor stands on it. */
const GROUND = 1046;
const CLEAR = 230;
const X0 = 108;
const X1 = 972;
const LOWER = GROUND - CLEAR;
const UPPER = LOWER - WALL - CLEAR;
/** The top of the roof slab, which the sign stands on. */
const ROOF = UPPER - WALL;
const HALF = (X1 - X0 - WALL) / 2;

interface Place {
  x: number;
  y: number;
  w: number;
  h: number;
  /** The width of the house. */
  wide: boolean;
  /** The room's own units are this much smaller than the frame's: a double-height room's furniture is drawn larger. */
  q: number;
}

const left = (y: number): Place => ({ x: X0, y, w: HALF, h: CLEAR, wide: false, q: 1 });
const right = (y: number): Place => ({ x: X0 + HALF + WALL, y, w: HALF, h: CLEAR, wide: false, q: 1 });
const across = (y: number): Place => ({ x: X0, y, w: X1 - X0, h: CLEAR, wide: true, q: 1 });

/** The rooms for so many numbers, in the order the camera visits them. */
const PLANS: Record<number, readonly Place[]> = {
  1: [{ x: X0, y: UPPER, w: X1 - X0, h: 2 * CLEAR + WALL, wide: false, q: 1.8 }],
  2: [across(UPPER), across(LOWER)],
  3: [across(UPPER), left(LOWER), right(LOWER)],
  4: [left(UPPER), right(UPPER), left(LOWER), right(LOWER)],
};

interface House {
  place: Place;
  kind: RoomKind;
  room: Interior;
  /** The number on its wall; none when the film was given none. */
  item: Milestone | null;
}

/** Built once for each set of labels: `draw` is called for every frame. */
let last: { key: string; rooms: House[] } | null = null;
function houseFor(items: readonly Milestone[]): House[] {
  const key = items.map((i) => `${i.value}|${i.label}`).join("\n");
  if (last?.key === key) return last.rooms;
  const plan = PLANS[items.length] ?? PLANS[4]!;
  const kinds = roomsFor(items.length ? items.map((i) => i.label) : ["home", "owner", "year", "city"]);
  const rooms = plan.map((place, i): House => {
    const kind = kinds[i]!;
    return { place, kind, room: interior(kind, place.w / 2 / place.q, -(place.h / place.q - STAND - 11), place.wide), item: items[i] ?? null };
  });
  last = { key, rooms };
  return rooms;
}

/** Texture pixels per unit of a room: enough for the camera's closest look at it. */
const resOf = (p: Place) => (p.q > 1 ? 1.5 * p.q : p.wide ? 1.6 : 2.1);
const paint = (h: House) => paintRoom(h.kind, h.room, h.place.w / h.place.q, h.place.h / h.place.q, resOf(h.place));

// ——— The camera ———

/** A room starts this long before the camera sets off for it, so it stands finished for a moment before the next. */
const LEAD = 0.16;
/** The visits end here and the camera steps back, to stand still before midnight. */
const VISITS = 4.4;
const BACK = [4.35, 5.45] as const;
/** The height on the screen the camera's subject sits at. */
const EYE = 700;

interface Pose {
  x: number;
  y: number;
  z: number;
}

/** Looking at a room, `k` of the way through the visit: drifting along it and in a little. */
function visitPose({ x, y, w, h, wide, q }: Place, k: number): Pose {
  const drift = E.sine(k) - 0.5;
  const z = (wide ? 1.62 : Math.min(980 / w, 660 / h, 2.15) * (q > 1 ? 1.12 : 1)) * (1 + 0.035 * k);
  // a half-width room sits lower on the screen, so from the ground floor the number upstairs shows whole
  const down = !wide && q === 1 ? 110 / z : 0;
  return { x: x + w / 2 + drift * (wide ? 150 : q > 1 ? 40 : 12), y: y + h / 2 - down, z };
}

function camera(ft: number, rooms: readonly House[]): Pose {
  const each = VISITS / rooms.length;
  const i = Math.min(rooms.length - 1, Math.floor(ft / each));
  let pose = visitPose(rooms[i]!.place, seg(ft, i * each, (i + 1) * each));
  if (i > 0) {
    const from = visitPose(rooms[i - 1]!.place, 1);
    const k = E.inOut(seg(ft, i * each, i * each + 0.38));
    const lift = 1 - 0.1 * Math.sin(Math.PI * k);
    pose = { x: lerp(from.x, pose.x, k), y: lerp(from.y, pose.y, k), z: lerp(from.z, pose.z, k) * lift };
  }
  // stepping back: the house's middle glides straight to its place on the screen while the view widens
  const back = E.inOut(seg(ft, BACK[0], BACK[1]));
  const z = Math.exp(lerp(Math.log(pose.z), 0, back));
  const off = ((1 - back) * pose.z) / z;
  return { x: 540 + (pose.x - 540) * off, y: EYE + (pose.y - EYE) * off, z };
}

// ——— The rooms ———

/** The cut round a room, drawn on from its top left corner in both directions. */
function drawCut(c: CanvasRenderingContext2D, { x, y, w, h }: Place, k: number) {
  if (k <= 0) return;
  const a = E.inOut(seg(k, 0, 0.6));
  const b = E.inOut(seg(k, 0.4, 1));
  c.fillStyle = CUT;
  c.fillRect(x - WALL, y - WALL, (w + 2 * WALL) * a, WALL);
  c.fillRect(x - WALL, y - WALL, WALL, (h + 2 * WALL) * a);
  if (b <= 0) return;
  c.fillRect(x + w, y - WALL, WALL, (h + 2 * WALL) * b);
  c.fillRect(x - WALL, y + h, (w + 2 * WALL) * b, WALL);
}

function drawRoom(env: RoomEnv, h: House, start: number, each: number, zoom: number) {
  const { c, ft } = env;
  // a longer visit takes its time, but the count never drags
  const pace = Math.min(1.7, each / 1.1);
  const u = (ft - start) / pace;
  if (u <= 0) return;
  const { place, room } = h;
  const on = E.out(seg(u, 0.68, 0.97));
  const up = lit(ft, 0.9);

  // the room itself, in its own units
  const w = place.w / place.q;
  const hh = place.h / place.q;
  c.save();
  c.translate(place.x, place.y);
  c.scale(place.q, place.q);
  c.beginPath();
  c.rect(0, 0, w, hh);
  c.clip();
  // paint rises from the floor over the drawing
  const paintUp = E.inOut(seg(u, 0.4, 0.86));
  if (paintUp < 1) {
    c.save();
    c.translate(w / 2, hh - STAND);
    c.strokeStyle = rgba(LINE, 0.82);
    c.lineWidth = 1.25;
    c.lineCap = "round";
    c.lineJoin = "round";
    const lines = room.shapes.filter((s) => !s.quiet);
    lines.forEach((s, i) => {
      const from = 0.02 + (i / lines.length) * 0.3;
      partial(c, s.p, E.inOut(seg(u, from, from + 0.24)));
    });
    c.restore();
  }
  if (paintUp > 0) {
    const y = hh * (1 - paintUp);
    c.save();
    c.beginPath();
    c.rect(0, y, w, hh - y);
    c.clip();
    c.drawImage(paint(h), 0, 0, w, hh);
    // until its lamps are on, the finished room stands in the dark
    if (on < 1) {
      c.fillStyle = rgba("#0a1118", 0.52 * (1 - on));
      c.fillRect(0, 0, w, hh);
    }
    c.restore();
    if (paintUp < 1)
      additive(c, () => {
        c.fillStyle = vGrad(c, y - 9, y + 9, [
          [0, rgba(LIT, 0)],
          [0.5, rgba(LIT, 0.7 * Math.sin(Math.PI * paintUp))],
          [1, rgba(LIT, 0)],
        ]);
        c.fillRect(0, y - 9, w, 18);
      });
  }
  // midnight: every lamp up a little, and it breathes on the held last frame
  if (up > 0) {
    const breath = 0.88 + 0.12 * Math.sin(env.t * 0.9 + place.x * 0.01 + place.y * 0.02);
    additive(c, () => {
      for (const l of room.lamps) glow(c, w / 2 + l.x, hh - STAND + l.y, l.r * 0.95, "#ffae58", 0.17 * up * breath);
    });
  }
  if (h.item) drawNumber(env, h.item, room, w, u, zoom * place.q);
  c.restore();
}

/** The number on its wall, counting up, and what it counts beneath it. */
function drawNumber(env: RoomEnv, item: Milestone, room: Interior, w: number, u: number, zoom: number) {
  const { c } = env;
  const a = E.out(seg(u, 0.1, 0.3));
  if (a <= 0) return;
  const x = w / 2 + room.text.x;
  const max = room.text.w;
  const full = countAt(item.value, item.label, 1);
  const now = countAt(item.value, item.label, E.out(seg(u, 0.14, 0.84)));
  const font = (px: number) => `700 ${px}px ${FONT_DISPLAY}`;
  // the display face's plus is a hairline that is lost on a phone: a plus is set in the plain face
  const plus = (tail: string) => tail === "+";
  const plusAt = full.word ? 0.44 : 0.72;
  const tailFont = (px: number, tail: string) => (plus(tail) ? `600 ${px * plusAt}px ${FONT_UI}` : font(px * (full.word ? 0.56 : 0.82)));
  // measured at its full count, so it doesn't shift about as it runs
  const space = full.word ? 0.16 : 0;
  c.textBaseline = "alphabetic";
  c.textAlign = "left";
  const widthAt = (px: number, f: typeof full) => {
    c.font = font(px);
    const head = c.measureText(f.figure).width;
    c.font = font(px * 0.56);
    const word = f.word ? c.measureText(f.word).width + px * space : 0;
    c.font = tailFont(px, f.tail);
    return { head, word, all: head + word + (f.tail ? c.measureText(f.tail).width + px * 0.04 : 0) };
  };
  const BIG = 100;
  const size = Math.min(BIG, (BIG * max) / widthAt(BIG, full).all);
  const m = widthAt(size, now);
  const base = 29 + size * 0.7 + (BIG - size) * 0.35;
  c.save();
  c.globalAlpha *= a;
  shadow(c, "rgba(8,6,12,.55)", 5, 0, 2.5, env.s * zoom);
  c.fillStyle = FIGURE;
  let at = x - m.all / 2;
  c.font = font(size);
  c.fillText(now.figure, at, base);
  at += m.head;
  if (now.word) {
    c.font = font(size * 0.56);
    c.fillText(now.word, at + size * space, base);
    at += m.word;
  }
  if (now.tail) {
    c.font = tailFont(size, now.tail);
    c.fillText(now.tail, at + size * 0.04, base - (plus(now.tail) ? size * (full.word ? 0.03 : 0.1) : 0));
  }
  // what it counts
  const b = E.out(seg(u, 0.34, 0.58));
  if (b > 0) {
    c.globalAlpha *= b;
    let px = 34;
    c.font = `600 ${px}px ${FONT_UI}`;
    while (px > 24 && c.measureText(item.label).width > max) c.font = `600 ${--px}px ${FONT_UI}`;
    c.textAlign = "center";
    c.fillStyle = "#fdeed4";
    c.fillText(item.label, x, 29 + BIG * 0.7 + 40);
  }
  noShadow(c);
  c.restore();
}

// ——— Outside ———

/** The town behind, low along the street to both edges of the canvas; its windows wake outward from the house at midnight. */
function drawTown(env: RoomEnv, x0: number, x1: number, a: number) {
  if (a <= 0) return;
  const { c, ft } = env;
  const STEP = 84;
  c.save();
  c.globalAlpha *= a;
  for (let i = Math.floor(x0 / STEP) - 1; i <= Math.ceil(x1 / STEP); i++) {
    const r = mulberry32(911 + i * 37);
    const x = i * STEP + r() * 22;
    const w = 58 + r() * 52;
    const h = 90 + r() * r() * 250;
    // behind the house, where nothing of it would show
    if (x > X0 - WALL && x + w < X1 + WALL) continue;
    c.fillStyle = vGrad(c, GROUND - h, GROUND, [
      [0, "#17303c"],
      [1, "#0e212b"],
    ]);
    c.fillRect(x, GROUND - h, w, h);
    const wave = seg(ft, MIDNIGHT + Math.abs(x - 540) / 1500, MIDNIGHT + 0.5 + Math.abs(x - 540) / 1500);
    const cols = Math.floor((w - 10) / 15);
    const gap = (w - cols * 7) / (cols + 1);
    for (let y = GROUND - h + 14; y < GROUND - 20; y += 22)
      for (let k = 0; k < cols; k++) {
        const v = r();
        const level = v < 0.24 ? 1 : v < 0.7 ? wave : 0;
        c.fillStyle = level > 0 ? rgba(LIT, 0.14 + (0.3 + 0.5 * v) * level) : "rgba(120,160,175,.12)";
        c.fillRect(x + gap + k * (7 + gap), y, 7, 10);
      }
  }
  c.restore();
}

/** A round garden tree beside the house, lit on the side the house is on. */
function drawTree(c: CanvasRenderingContext2D, x: number, r: number, h: number, a: number, light: number) {
  if (a <= 0) return;
  c.save();
  c.globalAlpha *= a;
  c.strokeStyle = "#33281f";
  c.lineWidth = 7;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x, GROUND);
  c.quadraticCurveTo(x + 4, GROUND - h * 0.5, x, GROUND - h);
  c.stroke();
  const rand = mulberry32(Math.round(x) + 5000);
  const side = x < 540 ? 1 : -1;
  for (let i = 0; i < 15; i++) {
    const an = rand() * TAU;
    const d = Math.sqrt(rand()) * r * 0.72;
    const px = x + Math.cos(an) * d;
    const py = GROUND - h - r * 0.4 + Math.sin(an) * d * 0.86;
    const near = 0.5 + (0.5 * (px - x) * side) / r;
    c.fillStyle = css(mix("#173a34", "#8f8a4e", 0.12 + 0.42 * near * light));
    c.beginPath();
    c.arc(px, py, r * (0.3 + rand() * 0.16), 0, TAU);
    c.fill();
  }
  c.restore();
}

/** The ground line running out to both sides, the earth under it, and the studio's line set into it. */
function drawGround(env: RoomEnv, x0: number, x1: number, a: number, note: string | undefined) {
  const { c, ft } = env;
  const foot = GROUND + WALL;
  // the earth is always there: the words below are read on it
  if (a <= 0) return;
  c.save();
  c.globalAlpha *= a;
  c.fillStyle = vGrad(c, foot, foot + 230, [
    [0, EARTH],
    [0.35, rgba(EARTH, 0.85)],
    [1, rgba(EARTH, 0)],
  ]);
  c.fillRect(x0, foot, x1 - x0, 230);
  // the section's ground line, drawn outward from the house
  const run = E.out(seg(ft, 4.5, 5.5));
  c.fillStyle = CUT;
  c.fillRect(lerp(X0 - WALL, x0, run), GROUND, (X0 - WALL - x0) * run + 1, 5);
  c.fillRect(X1 + WALL - 1, GROUND, (x1 - X1 - WALL) * run + 1, 5);
  // hatched earth, kept off the studio's line
  c.font = `500 30px ${FONT_UI}`;
  c.letterSpacing = "0.6px";
  let px = 30;
  if (note) while (px > 22 && c.measureText(note).width > 760) c.font = `500 ${--px}px ${FONT_UI}`;
  const half = note ? c.measureText(note).width / 2 + 34 : 0;
  c.strokeStyle = rgba(LINE, 0.2);
  c.lineWidth = 1.4;
  c.beginPath();
  for (let i = Math.floor(x0 / 22); i * 22 < x1; i++) {
    const x = i * 22;
    if (Math.abs(x + 9 - 540) < half) continue;
    if (Math.abs(x - 540) > 60 + run * (x1 - 540)) continue;
    const deep = 16 + 16 * (0.5 + 0.5 * Math.sin(i * 1.7));
    c.moveTo(x + 18, foot + 3);
    c.lineTo(x + 18 - deep, foot + 3 + deep);
  }
  c.stroke();
  if (note) {
    c.globalAlpha *= appear(ft, 4.9, 5.5);
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.fillStyle = "#e9dcc4";
    c.fillText(note, 540, GROUND + 50);
  }
  c.letterSpacing = "0px";
  c.restore();
}

// ——— The roof ———

/** Where each string of globes starts, and how far it runs. */
const STRING_L = 102;
const STRING_R = 756;
const STRING = 222;

/** Six globes a side, strung from a post at the roof's edge to one by the sign: [x, y]. */
const GLOBES: ReadonlyArray<readonly [number, number]> = Array.from({ length: 12 }, (_, i) => {
  const right = i > 5;
  const k = ((i % 6) + 0.6) / 6.2;
  const x = right ? lerp(STRING_R, STRING_R + STRING, k) : lerp(STRING_L, STRING_L + STRING, k);
  return [x, ROOF - 104 + Math.sin(Math.PI * k) * 26] as const;
});

function drawRoof(env: RoomEnv, a: number) {
  if (a <= 0) return;
  const { c, ft } = env;
  const up = lit(ft, 0.9);
  c.save();
  c.globalAlpha *= a;
  c.translate(0, (1 - a) * 18);
  const solid = "#1a3541";
  const edge = rgba(LINE, 0.5);
  // the water tank on its stand, and the head of the stair
  c.fillStyle = solid;
  c.strokeStyle = edge;
  c.lineWidth = 1.8;
  c.beginPath();
  rr(c, 122, ROOF - 62, 62, 44, 7);
  c.fill();
  c.stroke();
  c.beginPath();
  for (const x of [130, 176]) {
    c.moveTo(x, ROOF - 18);
    c.lineTo(x, ROOF);
  }
  for (const y of [ROOF - 48, ROOF - 34]) {
    c.moveTo(122, y);
    c.lineTo(184, y);
  }
  c.stroke();
  c.fillStyle = solid;
  c.fillRect(214, ROOF - 66, 84, 66);
  c.fillStyle = CUT;
  c.fillRect(208, ROOF - 72, 96, 7);
  // its door stands ajar, the stair's light behind it
  c.fillStyle = rgba(LIT, 0.35 + 0.5 * up);
  c.fillRect(242, ROOF - 47, 27, 47);
  c.fillStyle = "#10252f";
  c.fillRect(242, ROOF - 47, 9, 47);
  // the pergola, planted, with a bench under it
  c.strokeStyle = CUT;
  c.lineWidth = 5;
  c.beginPath();
  for (const x of [786, 868, 950]) {
    c.moveTo(x, ROOF);
    c.lineTo(x, ROOF - 66);
  }
  c.moveTo(772, ROOF - 68);
  c.lineTo(964, ROOF - 68);
  c.stroke();
  c.lineWidth = 3;
  c.beginPath();
  for (let x = 780; x <= 958; x += 16) {
    c.moveTo(x, ROOF - 76);
    c.lineTo(x, ROOF - 69);
  }
  c.stroke();
  const r = mulberry32(64);
  for (let i = 0; i < 34; i++) {
    const x = 776 + r() * 74;
    c.fillStyle = css(mix("#2f5f4a", "#93a35c", r() * 0.6 * (0.5 + 0.5 * up)));
    c.beginPath();
    c.ellipse(x, ROOF - 70 + r() * 24 * (1 - (x - 776) / 92), 6, 3.4, r() * 3, 0, TAU);
    c.fill();
  }
  c.fillStyle = "#8d6142";
  c.fillRect(884, ROOF - 20, 52, 5);
  c.fillRect(889, ROOF - 15, 4, 15);
  c.fillRect(927, ROOF - 15, 4, 15);
  // the parapet's ends
  c.fillStyle = CUT;
  c.fillRect(X0 - WALL, ROOF - 14, 10, 15);
  c.fillRect(X1 + WALL - 10, ROOF - 14, 10, 15);
  // the string, and its twelve globes, one an hour
  c.strokeStyle = rgba(LINE, 0.6);
  for (const side of [0, 1]) {
    const x0 = side ? STRING_R : STRING_L;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x0, ROOF);
    c.lineTo(x0, ROOF - 108);
    c.moveTo(x0 + STRING, ROOF);
    c.lineTo(x0 + STRING, ROOF - 108);
    c.stroke();
    c.lineWidth = 1.6;
    c.beginPath();
    for (let i = 0; i <= 16; i++) {
      const k = i / 16;
      const y = ROOF - 110 + Math.sin(Math.PI * k) * 26;
      if (i) c.lineTo(x0 + STRING * k, y);
      else c.moveTo(x0, y);
    }
    c.stroke();
  }
  GLOBES.forEach(([x, y], i) => {
    const k = hour(ft, i, 0.24);
    const twinkle = 0.86 + 0.14 * Math.sin(env.t * (1.1 + (i % 4) * 0.23) + i * 1.9);
    c.fillStyle = k > 0 ? css(mix("#2b4650", "#fff1cf", k)) : "#2b4650";
    c.beginPath();
    c.arc(x, y + 6, 7.4, 0, TAU);
    c.fill();
    if (k > 0)
      additive(c, () => glow(c, x, y + 6, 46 + 20 * up, LIT, (0.5 + 0.12 * up) * k * twinkle));
  });
  c.restore();
}

/** The sign's stand: two posts and a rail on the roof slab. */
function drawStand(c: CanvasRenderingContext2D, half: number, a: number) {
  c.save();
  c.globalAlpha *= a;
  c.strokeStyle = CUT;
  c.lineWidth = 4;
  c.beginPath();
  for (const d of [-1, 1]) {
    c.moveTo(540 + d * half * 0.72, ROOF);
    c.lineTo(540 + d * half * 0.72, ROOF - 24);
    c.moveTo(540 + d * half * 0.44, ROOF);
    c.lineTo(540 + d * half * 0.72, ROOF - 24);
  }
  c.moveTo(540 - half, ROOF - 24);
  c.lineTo(540 + half, ROOF - 24);
  c.stroke();
  c.restore();
}

/** The year, standing on the roof: dark until the hours reach it, alight at midnight. */
function drawSign(env: RoomEnv, a: number, zoom: number) {
  const { c, ft } = env;
  const stays = yearLeft(env, 6.35, 6.8);
  if (a <= 0 || stays <= 0) return;
  const up = lit(ft, 0.6);
  // the last hours warm it, midnight throws the switch
  const warm = 0.42 * seg(ft, 4.6, MIDNIGHT) + 0.58 * up;
  const breath = 0.92 + 0.08 * Math.sin(env.t * 1.1);
  const sink = (1 - stays) * 60;
  c.save();
  // it goes down behind the roof as the logo comes up
  c.beginPath();
  c.rect(300, ROOF - 260, 480, 260);
  c.clip();
  c.translate(0, sink + (1 - a) * 18);
  drawStand(c, 194, a * stays);
  if (up > 0) additive(c, () => pool(c, 540, ROOF - 92, 330, 170, LIT, 0.3 * up * stays * breath));
  drawYear(c, ft, 540, ROOF - 33, 158, {
    alpha: a * stays,
    s: env.s * zoom,
    color: mix("#7d8f92", "#fff0cc", warm),
    glow: LIT,
    glowA: 0.75 * warm * breath,
    glowR: 10 + 24 * up,
  });
  c.restore();
}

/** The logo as the sign: a lit box on its own ground, up from behind the roof. */
function drawLogo(env: RoomEnv, art: LogoArt, zoom: number) {
  const { c, ft } = env;
  const k = seg(ft, INTRO, 7.55);
  if (k <= 0) return;
  const box = logoBox(art, 340, 132);
  const w = Math.max(190, box.w + 56);
  const h = box.h + 44;
  const rise = E.back(k);
  const y = ROOF - 24 - h / 2 + (1 - rise) * (h + 40);
  const on = E.out(seg(ft, 7.25, 7.8));
  const breath = 0.92 + 0.08 * Math.sin(env.t * 1.1);
  const s = env.s * zoom;
  if (on > 0) additive(c, () => pool(c, 540, ROOF - 24 - h / 2, w * 0.86, h * 1.15, LIT, 0.42 * on * breath));
  c.save();
  c.beginPath();
  c.rect(540 - w / 2 - 60, ROOF - 24 - h - 90, w + 120, h + 114);
  c.clip();
  drawStand(c, w / 2 - 6, E.out(seg(k, 0.1, 0.5)));
  const x = 540 - w / 2;
  const top = y - h / 2;
  shadow(c, "rgba(0,0,0,.5)", 20, 0, 8, s);
  c.fillStyle = hGrad(c, x, x + w, [
    [0, "#a97a3c"],
    [0.3, "#f3d596"],
    [0.62, "#c4934d"],
    [1, "#e9c581"],
  ]);
  c.beginPath();
  rr(c, x, top, w, h, 14);
  c.fill();
  noShadow(c);
  c.fillStyle = ground(c, art, y, box.h);
  c.beginPath();
  rr(c, x + 4, top + 4, w - 8, h - 8, 10.5);
  c.fill();
  drawArt(c, art, 540, y, box.w, box.h);
  // a single glint across its rim as the light comes on
  const g = seg(ft, 7.3, 8.1);
  if (g > 0 && g < 1) {
    const gx = lerp(x - 60, x + w + 60, E.inOut(g));
    c.beginPath();
    rr(c, x, top, w, h, 14);
    c.lineWidth = 4;
    c.strokeStyle = hGrad(c, gx - 60, gx + 60, [
      [0, "rgba(255,250,235,0)"],
      [0.5, "rgba(255,250,235,.95)"],
      [1, "rgba(255,250,235,0)"],
    ]);
    c.stroke();
  }
  c.restore();
}

// ——— The film ———

const NONE: readonly Milestone[] = [];

export const milestones: Room = {
  stars: { share: 0, to: 0 },
  prepare: () => prepareOne(houseFor(NONE).map((h) => () => paint(h))),
  draw(env) {
    const { c, ft, t } = env;
    const rooms = houseFor(env.numbers?.items ?? NONE);
    // the finished rooms are painted one a frame while the first is still lines, not as the camera reaches each
    prepareOne(rooms.map((h) => () => paint(h)));
    const each = VISITS / rooms.length;
    const cam = camera(ft, rooms);
    const e = edges(env);
    c.save();
    night(env, env.pal.sky[0], env.pal.sky[3], 0.5, 640);

    // everything below is seen through the camera
    c.translate(540, EYE);
    c.scale(cam.z, cam.z);
    c.translate(-cam.x, -cam.y);
    const x0 = cam.x + (e.left - 540) / cam.z - 4;
    const x1 = cam.x + (e.right - 540) / cam.z + 4;
    const around = appear(ft, 4.3, 5.2);
    const up = lit(ft, 1.1);

    // the house's light on the night, and the town
    if (up > 0) additive(c, () => pool(c, 540, 800, 760, 560, "#ff9d4a", 0.17 * up));
    drawTown(env, x0, x1, around);
    for (const [x, r, h] of [[44, 58, 104], [1038, 64, 128], [-150, 70, 120], [1236, 60, 96], [-420, 64, 110], [1500, 72, 130]] as const) if (x + 90 > x0 && x - 90 < x1) drawTree(c, x, r, h, around, up);
    drawGround(env, x0, x1, around, env.numbers?.note);
    if (up > 0) additive(c, () => pool(c, 540, GROUND + 4, 700, 34, LIT, 0.3 * up));

    drawRoof(env, around);
    drawSign(env, around, cam.z);
    if (env.art) drawLogo(env, env.art, cam.z);

    // the pen's axes run out past the cut while the house is being drawn
    const axes = appear(ft, 0, 0.6) * (1 - seg(ft, 4.3, 5.1));
    if (axes > 0) {
      c.strokeStyle = rgba(LINE, 0.22 * axes);
      c.lineWidth = 1;
      c.setLineDash([14, 6, 2, 6]);
      c.beginPath();
      for (const y of rooms.length > 1 ? [ROOF, LOWER - WALL] : [ROOF]) poly(c, [[X0 - 700, y], [X1 + 700, y]]);
      for (const x of [X0 - WALL, X1 + WALL]) poly(c, [[x, ROOF - 220], [x, LOWER + 40]]);
      c.stroke();
      c.setLineDash([]);
    }
    rooms.forEach((h, i) => drawRoom(env, h, i * each - (i ? LEAD : 0.24), each, cam.z));
    rooms.forEach((h, i) => drawCut(c, h.place, seg(ft, i * each - (i ? LEAD : 0.3), i * each + (i ? 0.3 : 0.42))));
    if (ft > 5.8) motes(c, LIT, t, [60, 1020, 380, 1040], 20, 0.42 * up, 12);
    c.restore();
  },
};
