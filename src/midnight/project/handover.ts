/**
 * Handover Day: the last evening of an interior project (the user's choice from the drawn ideas; drawn
 * again on 23 Dec 2026, warmer and real, after the first version was turned down). A finished living room
 * stands at dusk, one linen sheet over its green sofa and one over the year on its walnut wall, "2026"
 * pressed through it. The key turns, the front door opens behind us, and the sheet is drawn off the sofa.
 * Then a light a hour: lamp, shelves, the light behind the plant, the cove, the spots. At midnight the
 * last sheet is let go and brass 2027 is there, lit from behind, with the keys on the table. A studio's
 * logo then takes the year's place, as a lit sign.
 *
 * The room is made of light: a path tracer rendered it one light at a time (./handoverPlates.ts), and the
 * film adds the lights together with "lighter", which gives exactly the room with those lights on. The two
 * pieces of linen are runs of rendered poses (./handoverLinen.ts). What lives in the room and beside it is
 * in ./handoverLife.ts, the logo's sign in ./handoverSign.ts.
 */
import { LINEN } from "./handoverLinen.ts";
import { beside, door, life, type Lights } from "./handoverLife.ts";
import { PLATES } from "./handoverPlates.ts";
import { sign, signTextures } from "./handoverSign.ts";
import { SOFA_REST } from "./handoverSofa.ts";
import { E, FONT_DISPLAY, HOURS, MIDNIGHT, TAU, W, clamp01, drawYear, edges, hGrad, layer, lerp, prepareOne, seg, vGrad, type LogoArt, type Room, type RoomEnv } from "./kit.ts";
import { loadPictures, type Picture } from "./pictures.ts";

type C = CanvasRenderingContext2D;
type PlateName = keyof typeof PLATES;
type Name = PlateName | keyof typeof LINEN | "sofaRest";

// ——— The pictures ———

const URLS = Object.fromEntries(Object.entries({ ...PLATES, ...LINEN, sofaRest: SOFA_REST }).map(([name, { url }]) => [name, url])) as Record<Name, string>;
let pics: Partial<Record<Name, Picture>> = {};

/** Fetches the film's pictures; until they are here (or if they can't be had) it is drawn plain. A failed download can be asked for again. */
export async function load(): Promise<void> {
  pics = await loadPictures(URLS);
}

interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
/** What falls in `box` of a picture that lies at `p`. */
function part(env: RoomEnv, im: Picture, p: Box, box: Box = p) {
  const { c } = env;
  const x = Math.max(p.x, box.x);
  const y = Math.max(p.y, box.y);
  const w = Math.min(p.x + p.w, box.x + box.w) - x;
  const h = Math.min(p.y + p.h, box.y + box.h) - y;
  if (w <= 0 || h <= 0) return;
  const kx = im.width / p.w;
  const ky = im.height / p.h;
  // a very tall phone sees above the pictures: there the plain ceiling at their top is laid on once more, turned over
  const more = y - edges(env).top;
  if (y === PLATES.room.y && more > 0) {
    if (c.globalCompositeOperation === "source-over") c.drawImage(im, (x - p.x) * kx, 0, w * kx, 1, x, y - 1, w, 2);
    c.save();
    c.translate(0, 2 * y);
    c.scale(1, -1);
    c.drawImage(im, (x - p.x) * kx, 0, w * kx, Math.min(im.height, more * ky), x, y, w, more);
    c.restore();
  }
  c.drawImage(im, (x - p.x) * kx, (y - p.y) * ky, w * kx, h * ky, x, y, w, h);
}
/** One of the room's pictures in its place, `a` of its strength. */
function put(env: RoomEnv, name: PlateName, a = 1) {
  const im = pics[name];
  if (!im || a <= 0) return;
  env.c.globalAlpha = Math.min(1, a);
  part(env, im, PLATES[name]);
  env.c.globalAlpha = 1;
}

// ——— The clock ———

/** The front door: opened, and wide. */
const DOOR = [0.5, 1.15] as const;
/** The white linen threw light on the ceiling: as it falls, the ceiling loses that. */
const BARED = [5.62, 6.24] as const;
/** The light behind the year comes up. */
const HALO = [5.66, 6.25] as const;
/** With a logo: the glow sinks, the figures are taken off one after another, and the logo's sign comes. */
const SINK = [6.45, 6.72] as const;
const OFF = { from: 6.45, step: 0.05, takes: 0.23 } as const;
const BARE = OFF.from + 3 * OFF.step + OFF.takes;
const SIGN = 6.75;

/** The eleven lights in the order of the hours: how each one comes on. */
const WAYS = ["bulb", "bulb", "bulb", "bulb", "bulb", "cove", "cove", "spot", "spot", "spot", "spot"] as const;
const LIT = ["l0", "l1", "l2", "l3", "l4", "l5", "l6", "l7", "l8", "l9", "l10"] as const satisfies readonly PlateName[];

/** A light `d` seconds after its switch: a bulb warms up, goes a touch over and settles; the cove swells; a spot snaps on. All are exactly 1 in the end. */
function strength(way: (typeof WAYS)[number], d: number): number {
  if (d <= 0) return 0;
  if (way === "cove") return E.sine(clamp01(d / 0.6));
  const [up, over, settles] = way === "bulb" ? [0.16, 0.09, 0.42] : [0.05, 0.05, 0.12];
  if (d >= settles) return 1;
  if (d < up) return (1 + over) * E.sine(d / up);
  return 1 + over * (1 - E.sine((d - up) / (settles - up)));
}

function lightsAt(ft: number, logo: boolean): Lights {
  return {
    hours: WAYS.map((way, i) => strength(way, ft - HOURS[i]!)),
    halo: E.sine(seg(ft, HALO[0], HALO[1])) * (logo ? 1 - E.sine(seg(ft, SINK[0], SINK[1])) : 1),
    hall: E.sine(seg(ft, DOOR[0], DOOR[1])),
  };
}

// ——— The lights together ———

/** A canvas off the page. */
interface Sheet {
  readonly cv: HTMLCanvasElement;
  readonly c: C;
}
function sheet(w: number, h: number): Sheet | null {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const c = cv.getContext("2d");
  return c && { cv, c };
}
/** One as large as the room's picture. */
const roomSheet = () => (pics.room ? sheet(pics.room.width, pics.room.height) : null);
/** Lays a picture on it in its place, pixel on pixel. */
function lay({ cv, c }: Sheet, name: PlateName, op: GlobalCompositeOperation = "source-over", im = pics[name]) {
  if (!im) return;
  const p = PLATES[name];
  const k = cv.width / PLATES.room.w;
  const whole = (v: number) => (Math.abs(v - Math.round(v)) < 0.02 ? Math.round(v) : v);
  c.globalCompositeOperation = op;
  c.drawImage(im, whole((p.x - PLATES.room.x) * k), whole((p.y - PLATES.room.y) * k), whole(p.w * k), whole(p.h * k));
  c.globalCompositeOperation = "source-over";
}

/** The first `n` lights at full strength, on one canvas, so a frame draws one picture and not eleven. */
interface Sum extends Sheet {
  n: number;
  used: number;
}
/** Two of them: the page plays the film while its video is being made. */
const sums: Sum[] = [];
let uses = 0;
/**
 * What the first `n` lights add together. The same `n` is the same picture whatever was drawn before:
 * light only adds up, so a canvas that is short of some has them added, and one that has too many starts again.
 */
function together(n: number): HTMLCanvasElement | null {
  let sum = sums.find((s) => s.n === n) ?? sums.filter((s) => s.n < n).sort((a, b) => b.n - a.n)[0];
  if (!sum || (sum.n === 0 && sums.length < 2)) {
    if (sums.length < 2) {
      const fresh = roomSheet();
      if (!fresh) return null;
      sums.push((sum = { ...fresh, n: -1, used: 0 }));
    } else sum = sums[0]!.used < sums[1]!.used ? sums[0]! : sums[1]!;
  }
  if (sum.n > n || sum.n < 0) {
    sum.c.fillStyle = "#000";
    sum.c.fillRect(0, 0, sum.cv.width, sum.cv.height);
    sum.n = 0;
  }
  for (; sum.n < n; sum.n++) lay(sum, LIT[sum.n]!, "lighter");
  sum.used = ++uses;
  return sum.cv;
}

/** The walnut wall, down to the sofa's back. */
const WALNUT = { x: 197, y: 170, w: 674, h: 442 } as const;
let glows: { readonly wall: Picture; readonly room: Picture } | null = null;
/**
 * The light behind the year in its two parts: what it gives the walnut, which sinks when the year is taken
 * down, and the little it gives the rest of the room, which stays: the logo's sign is lit from behind too.
 */
function glowParts() {
  const im = pics.halo;
  if (glows || !im) return glows;
  const p = PLATES.halo;
  // the walnut on a very small canvas, drawn back large: a soft edge
  const small = sheet(Math.round(p.w / 24), Math.round(p.h / 24));
  const [wall, room] = [sheet(im.width, im.height), sheet(im.width, im.height)];
  if (!small || !wall || !room) return null;
  const k = small.cv.width / p.w;
  small.c.fillRect((WALNUT.x - p.x) * k, (WALNUT.y - p.y) * k, WALNUT.w * k, WALNUT.h * k);
  for (const [to, op] of [[wall, "destination-in"], [room, "destination-out"]] as const) {
    to.c.drawImage(im, 0, 0);
    to.c.globalCompositeOperation = op;
    to.c.imageSmoothingQuality = "high";
    to.c.drawImage(small.cv, 0, 0, im.width, im.height);
  }
  return (glows = { wall: wall.cv, room: room.cv });
}

/** The room as it rests, everything on, with the year or the bare wall: one picture, made once each. */
const rests = new Map<"year" | "wall", HTMLCanvasElement>();
/** The part of the room's picture that is whole; round it, its edges fade to clear. */
const WHOLE = { x: -10, y: PLATES.room.y, w: 1100, h: 985 - PLATES.room.y } as const;
function resting(on: "year" | "wall"): HTMLCanvasElement | null {
  const known = rests.get(on);
  if (known) return known;
  const s = roomSheet();
  const lights = together(LIT.length);
  if (!s || !lights) return null;
  lay(s, "room");
  s.c.globalCompositeOperation = "lighter";
  s.c.drawImage(lights, 0, 0);
  lay(s, on);
  lay(s, "halo", "lighter", on === "year" ? pics.halo : glowParts()?.room);
  rests.set(on, s.cv);
  return s.cv;
}

// ——— Drawing ———

/** The room with these lights on. */
function room(env: RoomEnv, on: Lights) {
  const { c } = env;
  const im = pics.room;
  if (!im) return;
  let settled = 0;
  while (settled < LIT.length && on.hours[settled] === 1) settled++;
  put(env, "room");
  c.globalCompositeOperation = "lighter";
  if (settled > 0) {
    const sum = together(settled);
    if (sum) part(env, sum, PLATES.room);
  }
  for (let i = settled; i < LIT.length; i++) {
    const k = on.hours[i]!;
    put(env, LIT[i]!, k);
    if (k > 1) put(env, LIT[i]!, k - 1);
  }
  c.globalCompositeOperation = "source-over";
}

/** The room at rest: its whole part in one picture, and its fading edges where the canvas shows them. */
function atRest(env: RoomEnv, on: "year" | "wall") {
  const { c } = env;
  const im = resting(on);
  const lights = together(LIT.length);
  const halo = on === "year" ? pics.halo : glowParts()?.room;
  if (!im || !lights || !pics.room) return;
  const { left, right } = edges(env);
  const p = PLATES.room;
  // they run a little under the whole part and meet each other on a line between two pixels, so no seam shows
  const m = c.getTransform();
  const onPixel = (x: number) => (Math.round(m.a * x + m.e) - m.e) / m.a;
  const x0 = onPixel(WHOLE.x + 5);
  const x1 = onPixel(WHOLE.x + WHOLE.w - 5);
  const y1 = WHOLE.y + WHOLE.h - 5;
  const strips = [{ x: x0, y: y1, w: x1 - x0, h: p.y + p.h - y1 }];
  if (left < x0) strips.push({ x: p.x, y: p.y, w: x0 - p.x, h: p.h });
  if (right > x1) strips.push({ x: x1, y: p.y, w: p.x + p.w - x1, h: p.h });
  for (const s of strips) {
    part(env, pics.room, p, s);
    c.globalCompositeOperation = "lighter";
    part(env, lights, p, s);
    if (halo) part(env, halo, PLATES.halo, s);
    c.globalCompositeOperation = "source-over";
  }
  part(env, im, p, WHOLE);
}

/** The lamps set in the ceiling (the three over the wall, the one over the table) shine on as they did. */
const LAMPS = [[312, 164, 10, 4.5], [535, 164, 10, 4.5], [757, 164, 10, 4.5], [593, -24, 20, 10]] as const;
/** What the ceiling loses with the linen, which threw the spots' light up on it: most in the middle by the wall, little by the side walls (measured on the pictures). */
const SHADE = { x: -500, y: -700, w: 2200, h: 870 } as const;
const shade = () =>
  layer("handover-ceiling", SHADE.w, SHADE.h, (c, w, h) => {
    c.fillStyle = vGrad(c, 0, h, [[-700, 0.05], [-280, 0.09], [-60, 0.128], [0, 0.15], [60, 0.17], [120, 0.235], [170, 0.235]].map(([y, a]) => [(y! - SHADE.y) / h, `rgba(0,0,0,${a})`]));
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = "destination-in";
    c.fillStyle = hGrad(c, 0, w, Array.from({ length: 23 }, (_, i) => [i / 22, `rgba(0,0,0,${0.22 + 0.78 * Math.exp(-(((SHADE.x + (i / 22) * w - 540) / 350) ** 2))})`]));
    c.fillRect(0, 0, w, h);
  }, 0.05);
/** The ceiling without `a` of the light the linen threw on it. It ends where the walls begin: they run away from the eye towards (540, 517). */
function ceiling(env: RoomEnv, a: number) {
  const { c } = env;
  if (a <= 0) return;
  const top = Math.min(0, edges(env).top);
  c.save();
  c.beginPath();
  c.moveTo(119, 170);
  c.lineTo(1006, 170);
  c.lineTo(540 + (517 - top) * (466 / 347), top);
  c.lineTo(540 - (517 - top) * (421 / 347), top);
  c.closePath();
  for (const [x, y, rx, ry] of LAMPS) {
    c.moveTo(x + rx, y);
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
  }
  c.clip("evenodd");
  c.globalAlpha = a;
  c.drawImage(shade(), SHADE.x, SHADE.y, SHADE.w, SHADE.h);
  c.restore();
}

const cells: Partial<Record<keyof typeof LINEN, Sheet>> = {};
/**
 * A piece of linen as it is at this moment. Its poses are a film's frames, blurred as a camera would;
 * between two of them it is both, each by its share, so it moves evenly at any frame rate. Its last pose
 * is empty.
 */
function linen(env: RoomEnv, name: keyof typeof LINEN) {
  const { c, ft } = env;
  const im = pics[name];
  const p = LINEN[name];
  const at = seg(ft, p.from, p.to) * (p.n - 1);
  if (!im || at >= p.n - 1) return;
  const w = Math.round(im.width / p.cols);
  const h = Math.round(im.height / Math.ceil(p.n / p.cols));
  const cell = (cells[name] ??= sheet(w, h) ?? undefined);
  if (!cell) return;
  // pixel for pixel on a canvas of its own, so the next pose on the sheet never shows at its edge
  cell.c.globalCompositeOperation = "copy";
  for (const i of [Math.floor(at), Math.floor(at) + 1]) {
    const share = 1 - Math.abs(at - i);
    if (share <= 0) continue;
    cell.c.globalAlpha = share;
    cell.c.drawImage(im, (i % p.cols) * w, Math.floor(i / p.cols) * h, w, h, 0, 0, w, h);
    cell.c.globalCompositeOperation = "lighter";
  }
  // a wide screen shows the room beyond the sheet's own edge: there the linen melts into the dusk on its way out
  if (name === "sofa" && env.right > W + 41 && ft > p.from) melt(cell, p, lerp(p.x + p.w - 30, 820, E.sine(seg(ft, p.from + 0.05, p.from + 0.35))));
  c.drawImage(cell.cv, p.x, p.y, p.w, p.h);
}

/** Lets a pose fade away towards its right edge, softly, from `x` on. */
function melt({ cv, c }: Sheet, p: { x: number; w: number }, x: number) {
  const k = cv.width / p.w;
  const g = c.createLinearGradient((x - p.x) * k, 0, cv.width - 4 * k, 0);
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(0,0,0,${1 - (i / 8) ** 2 * (3 - i / 4)})`);
  c.globalAlpha = 1;
  c.globalCompositeOperation = "destination-in";
  c.fillStyle = g;
  c.fillRect(0, 0, cv.width, cv.height);
}

// ——— The year gives way ———

/** The brass figures as the scene stands them on the wall: each one's middle, their baseline and their size in the frame. */
const FIGURES = { x: [296, 463.2, 631.4, 784], y: 557.7, size: 254.4, middle: 464, cuts: [205, 377, 550, 712, 875] } as const;
let brass: HTMLCanvasElement | null = null;
/** The figures cut out of the picture of the year, to be taken off the wall. */
function cutOut(): HTMLCanvasElement | null {
  const im = pics.year;
  if (brass || !im) return brass;
  const p = PLATES.year;
  const s = sheet(im.width, im.height);
  if (!s) return null;
  const { cv, c } = s;
  c.save();
  c.scale(cv.width / p.w, cv.height / p.h);
  c.translate(-p.x, -p.y);
  c.font = `700 ${FIGURES.size}px ${FONT_DISPLAY}`;
  c.textAlign = "center";
  c.lineJoin = "round";
  // the brass has a side of its own round its face
  c.lineWidth = 4;
  [..."2027"].forEach((d, i) => {
    c.fillText(d, FIGURES.x[i]!, FIGURES.y);
    c.strokeText(d, FIGURES.x[i]!, FIGURES.y);
  });
  c.restore();
  c.globalCompositeOperation = "source-in";
  c.drawImage(im, 0, 0);
  return (brass = cv);
}

let veil: Sheet | null = null;
/** The bare walnut as far as a soft edge at `x`, on a canvas made for this moment. */
function bareTo(x: number): HTMLCanvasElement | null {
  const im = pics.wall;
  veil ??= im ? sheet(im.width, im.height) : null;
  if (!im || !veil) return null;
  const { cv, c } = veil;
  const k = cv.width / PLATES.wall.w;
  const at = (x - PLATES.wall.x) * k;
  c.globalCompositeOperation = "copy";
  c.drawImage(im, 0, 0);
  const g = c.createLinearGradient(at - 90 * k, 0, at + 90 * k, 0);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(0.5, "rgba(0,0,0,.5)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.globalCompositeOperation = "destination-in";
  c.fillStyle = g;
  c.fillRect(0, 0, cv.width, cv.height);
  return cv;
}

/** The year is taken down: the glow behind it has sunk, and its figures come off the wall towards us, one after another. */
function takenDown(env: RoomEnv) {
  const { c, ft } = env;
  const p = PLATES.year;
  put(env, "year");
  const front = lerp(FIGURES.cuts[0] - 90, FIGURES.cuts[4] + 100, seg(ft, OFF.from, BARE));
  const bare = bareTo(front);
  if (bare) part(env, bare, PLATES.wall);
  const cut = cutOut();
  if (!cut) return;
  const k = cut.width / p.w;
  for (let i = 0; i < 4; i++) {
    const from = OFF.from + i * OFF.step;
    const u = seg(ft, from, from + OFF.takes);
    if (u >= 1) continue;
    const x0 = FIGURES.cuts[i]!;
    const w = FIGURES.cuts[i + 1]! - x0;
    const q = 1 + 0.07 * u * u;
    const mid = x0 + w / 2;
    c.save();
    c.globalAlpha = 1 - E.sine(u);
    c.translate(mid, FIGURES.middle - 10 * u * u);
    c.scale(q, q);
    c.drawImage(cut, (x0 - p.x) * k, (330 - p.y) * k, w * k, 270 * k, -w / 2, 330 - FIGURES.middle, w, 270);
    c.restore();
  }
}

// ——— The film ———

/** The still moment between the sofa and the first lamp: what midnight and the logo need is made here, one thing a frame, so nothing waits for it later. */
const STILL = [2.7, 3.85] as const;
function ahead(art: LogoArt | null): boolean {
  const on = art ? "wall" : "year";
  const lit = Math.max(0, ...sums.map((s) => s.n));
  if (lit < LIT.length) return Boolean(together(lit + 1));
  if (art && !glows) return Boolean(glowParts());
  if (!rests.has(on)) return Boolean(resting(on));
  // the one the hours are added up on
  if (sums.length < 2) return Boolean(together(0));
  if (!art) return false;
  if (!brass) return Boolean(cutOut());
  if (!veil) return Boolean(bareTo(0));
  return prepareOne(signTextures(art, pics.wall));
}

/** Without its pictures: the year in brass on the night, and the logo. */
function plain(env: RoomEnv) {
  const { c, ft, art, s } = env;
  const a = art ? 1 - seg(ft, SINK[0], SINK[1]) : 1;
  drawYear(c, ft, 540, FIGURES.y, FIGURES.size, { alpha: a * seg(ft, 0, 0.6), color: "#d9ab62", glow: "#ffb659", glowA: 0.35 * seg(ft, HALO[0], HALO[1]), glowR: 40, s });
  if (art && ft >= SIGN) sign(env, art, undefined);
}

export const handover: Room = {
  stars: { share: 0, to: 0 },
  draw(given) {
    // on the maker's card nothing beyond the frame can be seen, though its canvas is the whole page
    const env: RoomEnv = given.windowed ? { ...given, left: 0, right: W, top: 0, bottom: 1320 } : given;
    const { c, ft, art } = env;
    if (!pics.room) return plain(env);
    const on = lightsAt(ft, Boolean(art));
    // with a logo coming, no light sweeps over figures that are being taken down
    const left = art ? 1 - seg(ft, OFF.from - 0.1, OFF.from) : 1;
    c.save();
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "medium";
    beside(env, on, pics.wideDusk, pics.wideLit);
    if (art ? ft >= BARE : ft >= LINEN.fall.to) atRest(env, art ? "wall" : "year");
    else {
      room(env, on);
      if (ft >= MIDNIGHT) {
        const down = art && ft >= OFF.from ? glowParts() : null;
        if (down) takenDown(env);
        else put(env, "year");
        c.globalCompositeOperation = "lighter";
        if (down) {
          part(env, down.room, PLATES.halo);
          c.globalAlpha = on.halo;
          part(env, down.wall, PLATES.halo);
          c.globalAlpha = 1;
        } else put(env, "halo", on.halo);
        c.globalCompositeOperation = "source-over";
        if (ft < LINEN.fall.to) linen(env, "fall");
      }
    }
    ceiling(env, E.sine(seg(ft, BARED[0], BARED[1])));
    if (art && ft >= SIGN) sign(env, art, pics.wall);
    if (ft < LINEN.sofa.to) linen(env, "sofa");
    // lying there it is a sharper picture, for as long as nobody has touched it
    const lying = 1 - seg(ft, LINEN.sofa.from, LINEN.sofa.from + 0.04);
    if (pics.sofaRest && lying > 0) {
      c.globalAlpha = lying;
      c.drawImage(pics.sofaRest, SOFA_REST.x, SOFA_REST.y, SOFA_REST.w, SOFA_REST.h);
      c.globalAlpha = 1;
    }
    if (on.hall < 1) door(env, on);
    life(env, on, left);
    c.restore();
    if (ft >= STILL[0] && ft < STILL[1]) ahead(art);
  },
  prepare: () => Boolean(pics.room) && !rests.has("year") && ahead(null),
};
