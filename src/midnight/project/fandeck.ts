/**
 * Colour of the Year: a paint fan deck, the thing every homeowner flips through with their
 * designer. The deck rises closed on its brass rivet and its edges splay a little; then one
 * strip an hour swings out, left and right in turn, each one revealing the next shade at the
 * centre. At midnight the last strip swings away from the brass strip kept at the back of the
 * deck, which lifts out of the fan glowing, labelled the colour of the year, and a gloss sweeps
 * the fan. A studio's logo arrives on a large paint-chip card that rises from behind the fan
 * into the year's place.
 */
import {
  E,
  FONT_DISPLAY,
  FONT_UI,
  HOURS,
  INTRO,
  TAU,
  additive,
  appear,
  backdrop,
  css,
  drawArt,
  drawYear,
  glow,
  grain,
  ground,
  hGrad,
  layer,
  lerp,
  lit,
  logoBox,
  mix,
  motes,
  noShadow,
  poly,
  pool,
  rgb,
  rgba,
  rr,
  seg,
  shadow,
  vGrad,
  yearLeft,
  type Colour,
  type LogoArt,
  type Room,
  type RoomEnv,
  type Stops,
} from "./kit.ts";

const DEG = Math.PI / 180;

// the film's own colours: a graphite ground, a warm spotlight, the brass's light
const GROUND: Stops = [
  [0, "#111113"],
  [0.5, "#19181b"],
  [1, "#131215"],
];
const SPOT = "#3e3124";
const LIT = "#ffc46e";
const GLOW = "#ffb24a";

// the deck: its rivet, a strip's width, and its length either side of the rivet
const PX = 540;
// 6 above the prototype's 1060, so the outermost strips' round feet rest above y 1110, clear of the words
const PY = 1054;
const SW = 130;
const TOPL = 455;
const FOOT = 45;
const SH = TOPL + FOOT;
/** How far the outermost strips swing, in degrees either side. */
const SPAN = 62;
/** A strip's centre, from the rivet. */
const MID = (FOOT - TOPL) / 2;
/** The brass strip lifts out of the deck, just after midnight strikes. */
const LIFT = 5.78;
const PAPER = "#f2eee6";
const PRINT = "#2a2119";

/** The twelve families: a hero shade (the strip's outer chip), then five lighter. */
const FAMILIES = {
  lilac: { name: "Dusk Lilac", code: "DL", hero: "#8a7896" },
  slate: { name: "Slate Blue", code: "SB", hero: "#4b6581" },
  teal: { name: "Teal Ink", code: "TI", hero: "#1d5459" },
  eucalyptus: { name: "Eucalyptus", code: "EU", hero: "#5a8374" },
  sage: { name: "Sage", code: "SG", hero: "#8c9c76" },
  brass: { name: "Midnight Brass", code: "BR", hero: "#c6974a" },
  linen: { name: "Linen", code: "LN", hero: "#cdbfa6" },
  sand: { name: "Sand", code: "SA", hero: "#c6a679" },
  ochre: { name: "Ochre", code: "OC", hero: "#be892d" },
  clay: { name: "Clay", code: "CL", hero: "#ad7f6c" },
  terracotta: { name: "Terracotta", code: "TC", hero: "#b45b39" },
  rust: { name: "Rust", code: "RU", hero: "#8b3921" },
} as const;
type Family = keyof typeof FAMILIES;
type Key = Family | "cover";

/** Where each strip ends up, left to right; the brass stays in the middle. */
const SLOTS: readonly Key[] = ["cover", "lilac", "slate", "teal", "eucalyptus", "sage", "brass", "linen", "sand", "ochre", "clay", "terracotta", "rust"];
/** The deck front to back: the order they swing out, one an hour; the brass waits at the back. */
const STACK: readonly Key[] = ["cover", "rust", "lilac", "terracotta", "slate", "clay", "teal", "ochre", "eucalyptus", "sand", "sage", "linen", "brass"];

const lum = (c: Colour) => {
  const [r, g, b] = rgb(c);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};
/** The brass is a metallic, so its shades are set by hand rather than mixed towards the paper. */
const BRASS = ["#b07c30", "#bd8c40", "#c99c54", "#d4ad6a", "#ddbf85", "#e6d0a2"];
const shades = (key: Family): readonly Colour[] =>
  key === "brass" ? BRASS : [0, 0.24, 0.42, 0.58, 0.72, 0.84].map((f) => mix(FAMILIES[key].hero, PAPER, f));

/** A strip's outline about its rivet: square-ish top end, round foot. */
function stripPath(c: CanvasRenderingContext2D) {
  const h = SW / 2;
  const r = 10;
  const top = -TOPL;
  const cy = FOOT - h;
  c.moveTo(-h + r, top);
  c.lineTo(h - r, top);
  c.arcTo(h, top, h, top + r, r);
  c.lineTo(h, cy);
  c.arc(0, cy, h, 0, Math.PI, false);
  c.lineTo(-h, top + r);
  c.arcTo(-h, top, -h + r, top, r);
  c.closePath();
}

// ——— The strips, painted once ———

const CHIP0 = 6;
const CHIP_H = 56;
const CHIP_STEP = 58;

function paintPaper(c: CanvasRenderingContext2D) {
  c.save();
  c.translate(SW / 2, TOPL);
  c.beginPath();
  stripPath(c);
  c.fillStyle = PAPER;
  c.fill();
  c.restore();
}

/** The printing's faint lacquer, paper grain, the rivet's hole, the card's edge. */
function finishCard(c: CanvasRenderingContext2D, seed: number) {
  c.save();
  c.translate(SW / 2, TOPL);
  c.beginPath();
  stripPath(c);
  c.clip();
  c.fillStyle = hGrad(c, -SW / 2, SW / 2, [
    [0, "rgba(255,255,255,.10)"],
    [0.45, "rgba(255,255,255,0)"],
    [1, "rgba(0,0,0,.06)"],
  ]);
  c.fillRect(-SW / 2, -TOPL, SW, SH);
  c.restore();
  grain(c, 7, seed);
  c.save();
  c.globalCompositeOperation = "destination-out";
  c.beginPath();
  c.arc(SW / 2, TOPL, 8.5, 0, TAU);
  c.fill();
  c.restore();
  c.save();
  c.translate(SW / 2, TOPL);
  c.beginPath();
  stripPath(c);
  c.strokeStyle = "rgba(40,30,22,.42)";
  c.lineWidth = 1.3;
  c.stroke();
  c.restore();
}

function colourStrip(key: Family, fi: number) {
  const fam = FAMILIES[key];
  return layer(
    `fandeck:${key}`,
    SW,
    SH,
    (c) => {
      paintPaper(c);
      const sh = shades(key);
      for (let i = 0; i < 6; i++) {
        const y = CHIP0 + i * CHIP_STEP;
        const col = sh[i];
        c.fillStyle = vGrad(c, y, y + CHIP_H, [
          [0, css(mix(col, "#ffffff", 0.07))],
          [1, css(mix(col, "#000000", 0.06))],
        ]);
        c.fillRect(6, y, SW - 12, CHIP_H);
        if (key === "brass") {
          // a metallic's sheen: lighter on the lit side, deeper on the other, a bright line through
          c.fillStyle = hGrad(c, 6, SW - 6, [
            [0, "rgba(255,244,214,.34)"],
            [0.32, "rgba(255,244,214,.05)"],
            [0.58, "rgba(255,250,235,.22)"],
            [0.7, "rgba(255,244,214,0)"],
            [1, "rgba(70,44,10,.22)"],
          ]);
          c.fillRect(6, y, SW - 12, CHIP_H);
        }
        c.fillStyle = "rgba(255,255,255,.16)";
        c.fillRect(6, y, SW - 12, 1.2);
        if (key === "brass" && i === 0) continue; // the label goes here at midnight
        c.fillStyle = lum(col) < 0.5 ? "rgba(255,250,240,.78)" : "rgba(34,26,18,.62)";
        c.font = `600 10.5px ${FONT_UI}`;
        c.letterSpacing = "1px";
        c.textAlign = "left";
        c.fillText(`${fam.code} ${2701 + fi * 10 + i}`, 12, y + CHIP_H - 8);
        c.letterSpacing = "0px";
      }
      // the foot: the family's name, a rule, a line of print, the ring round the rivet
      c.textAlign = "center";
      c.fillStyle = PRINT;
      // the brass's full name is on its label at midnight; its foot says only what it is
      const name = key === "brass" ? "Brass" : fam.name;
      let px = 19;
      c.font = `600 ${px}px ${FONT_DISPLAY}`;
      while (c.measureText(name).width > SW - 18 && px > 13) c.font = `600 ${(px -= 1)}px ${FONT_DISPLAY}`;
      c.fillText(name, SW / 2, 384);
      c.fillStyle = "rgba(42,33,25,.45)";
      c.fillRect(SW / 2 - 22, 393, 44, 1.2);
      c.font = `600 9px ${FONT_UI}`;
      c.letterSpacing = "1.6px";
      c.fillStyle = "rgba(42,33,25,.6)";
      c.fillText(key === "brass" ? "SIX SHADES · METALLIC" : "SIX SHADES · MATT", SW / 2 + 1, 409);
      c.letterSpacing = "0px";
      c.strokeStyle = "rgba(42,33,25,.22)";
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(SW / 2, TOPL, 16, 0, TAU);
      c.stroke();
      finishCard(c, 31 + fi * 7);
    },
    1,
  );
}

function coverStrip() {
  return layer(
    "fandeck:cover",
    SW,
    SH,
    (c) => {
      c.save();
      c.translate(SW / 2, TOPL);
      c.beginPath();
      stripPath(c);
      c.fillStyle = vGrad(c, -TOPL, FOOT, [
        [0, "#2e2d31"],
        [1, "#212023"],
      ]);
      c.fill();
      // a brass hairline frame
      c.beginPath();
      rr(c, -SW / 2 + 9, -TOPL + 9, SW - 18, TOPL - 60, 5);
      c.strokeStyle = "rgba(214,176,104,.7)";
      c.lineWidth = 1.3;
      c.stroke();
      c.restore();
      // the title in brass foil, along the strip
      const foil = vGrad(c, 0, SH, [
        [0, "#f3d49a"],
        [0.5, "#c9a058"],
        [1, "#e6c27e"],
      ]);
      c.save();
      c.translate(SW / 2 + 8, 214);
      c.rotate(-Math.PI / 2);
      c.textAlign = "center";
      c.fillStyle = foil;
      c.font = `600 27px ${FONT_DISPLAY}`;
      c.letterSpacing = "5px";
      c.fillText("THE COLOUR EDIT", 0, 0);
      c.font = `600 10px ${FONT_UI}`;
      c.letterSpacing = "3px";
      c.fillStyle = "rgba(230,200,140,.7)";
      c.fillText("TWELVE SHADES  ·  ONE YEAR", 0, 26);
      c.restore();
      c.letterSpacing = "0px";
      // a small fan, stamped at the foot
      c.save();
      c.translate(SW / 2, 412);
      c.strokeStyle = "rgba(214,176,104,.75)";
      c.lineWidth = 1.4;
      for (let i = -2; i <= 2; i++) {
        c.save();
        c.rotate(i * 0.32);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, -26);
        c.stroke();
        c.restore();
      }
      c.restore();
      finishCard(c, 17);
    },
    1,
  );
}

const PAD = 34;
/** A strip's soft shadow: the strip is drawn far off the texture, and only its shadow is cast back in. */
function shadowSprite() {
  return layer(
    "fandeck:shadow",
    SW + PAD * 2,
    SH + PAD * 2,
    (c, w) => {
      const k = c.canvas.width / w; // texture pixels per unit: shadows ignore the transform
      const far = 3000;
      c.save();
      c.translate(SW / 2 + PAD - far, TOPL + PAD);
      c.shadowColor = "#000";
      c.shadowBlur = 13 * k;
      c.shadowOffsetX = far * k;
      c.beginPath();
      stripPath(c);
      c.fillStyle = "#000";
      c.fill();
      c.restore();
    },
    0.5,
  );
}

const sprite = (key: Key) => (key === "cover" ? coverStrip() : colourStrip(key, SLOTS.indexOf(key)));

// The spotlight's beam: a cone from a lamp high above the frame to the floor (its sides cross
// y -80 at x 392 and 688 and reach the floor at 50 and 1030). On a screen taller than the frame
// it carries on up towards the lamp rather than stopping at an edge.
const BEAM_TOP = -700;
const BEAM_FLOOR = 1120;
/** Where the beam's sides meet. */
const LAMP_Y = -80 - (296 * 1210) / 684;

/** The spotlight's beam, soft-edged, painted once, fading out towards the floor. */
function beam() {
  return layer(
    "fandeck:beam",
    1080,
    BEAM_FLOOR - BEAM_TOP,
    (c, w) => {
      const k = c.canvas.width / w;
      const far = 4000;
      c.translate(0, -BEAM_TOP); // frame units from here on
      c.save();
      c.translate(-far, 0);
      c.shadowColor = "#ffdcae";
      c.shadowBlur = 70 * k;
      c.shadowOffsetX = far * k;
      c.beginPath();
      poly(c, [[540, LAMP_Y], [1030, 1130], [50, 1130]], true);
      c.fillStyle = "#ffdcae";
      c.fill();
      c.restore();
      c.globalCompositeOperation = "destination-in";
      c.fillStyle = vGrad(c, -20, BEAM_FLOOR, [
        [0, "rgba(0,0,0,1)"],
        [0.6, "rgba(0,0,0,.6)"],
        [1, "rgba(0,0,0,0)"],
      ]);
      c.fillRect(0, BEAM_TOP, 1080, BEAM_FLOOR - BEAM_TOP);
    },
    0.25,
  );
}

// ——— Where everything is at a moment ———

/** A strip at one moment: turned about the rivet, flicked outward, lifted and popped. */
interface Strip {
  key: Key;
  a: number;
  out: number;
  lift: number;
  scale: number;
}

function strips(ft: number): Strip[] {
  const settle = E.back(seg(ft, 0.4, 1.6));
  const deckA = (1 - settle) * -9 * DEG;
  const splay = E.inOut(seg(ft, 1.9, 3.1));
  return SLOTS.map((key, slot) => {
    const stack = STACK.indexOf(key);
    const fin = (-SPAN + (slot * 2 * SPAN) / 12) * DEG;
    // closed, the deck splays a little: each strip further back peeks out beyond the one in front
    const peek = Math.sign(fin) * Math.min(Math.abs(fin), (1.5 + stack * 0.85) * DEG) * splay;
    let a = peek;
    let out = 0;
    let lift = 0;
    let scale = 1;
    if (stack < 12) {
      const h = HOURS[stack];
      const x = seg(ft, h - 0.26, h + 0.2);
      a = lerp(peek, fin, E.back(x));
      out = Math.sin(Math.PI * x) * 14; // flicked a little outward as it swings
    } else {
      const l = E.back(seg(ft, LIFT - 0.02, LIFT + 0.8));
      lift = 85 * l;
      scale = 1 + 0.08 * l + 0.05 * Math.sin(Math.PI * seg(ft, LIFT, LIFT + 0.42));
    }
    return { key, a: a + deckA, out, lift, scale };
  });
}

/** Moves to a strip's rivet (offset by dx, dy for its shadow), turned, lifted and scaled as it is now. */
function place(c: CanvasRenderingContext2D, st: Strip, px: number, py: number, dx = 0, dy = 0) {
  c.translate(px + dx, py + dy);
  c.rotate(st.a);
  c.translate(0, -(st.out + st.lift));
  if (st.scale !== 1) {
    c.translate(0, MID);
    c.scale(st.scale, st.scale);
    c.translate(0, -MID);
  }
}

function fanPath(c: CanvasRenderingContext2D, list: readonly Strip[], px: number, py: number) {
  c.beginPath();
  for (const st of list) {
    c.save();
    place(c, st, px, py);
    stripPath(c);
    c.restore();
  }
}

function drawStrip(c: CanvasRenderingContext2D, st: Strip, px: number, py: number, alpha: number, shadowA: number, sdx: number, sdy: number) {
  c.save();
  c.globalAlpha = alpha * shadowA;
  place(c, st, px, py, sdx, sdy);
  c.drawImage(shadowSprite(), -SW / 2 - PAD, -TOPL - PAD, SW + PAD * 2, SH + PAD * 2);
  c.restore();
  c.save();
  c.globalAlpha = alpha;
  place(c, st, px, py);
  c.drawImage(sprite(st.key), -SW / 2, -TOPL, SW, SH);
  c.restore();
}

function rivet(c: CanvasRenderingContext2D, x: number, y: number, ft: number) {
  c.save();
  c.fillStyle = "rgba(0,0,0,.35)";
  c.beginPath();
  c.arc(x + 2, y + 4, 23, 0, TAU);
  c.fill();
  const g = c.createRadialGradient(x - 6, y - 7, 2, x, y, 22);
  g.addColorStop(0, "#fff0c4");
  g.addColorStop(0.35, "#d9ab5b");
  g.addColorStop(0.8, "#8a6428");
  g.addColorStop(1, "#5c401a");
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, 21, 0, TAU);
  c.fill();
  c.strokeStyle = "rgba(60,40,14,.7)";
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(x, y, 13, 0, TAU);
  c.stroke();
  c.strokeStyle = "rgba(255,236,190,.45)";
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(x, y, 20, Math.PI * 1.05, Math.PI * 1.65);
  c.stroke();
  c.restore();
  // a glint as the deck settles
  const gk = seg(ft, 1.45, 2.15);
  if (gk > 0 && gk < 1) {
    const s = Math.sin(gk * Math.PI);
    additive(c, () => {
      glow(c, x - 6, y - 7, 46 * s, "#ffe7b0", 0.9 * s);
      c.fillStyle = rgba("#fff6dc", 0.95 * s);
      c.beginPath();
      poly(c, [[x - 6, y - 7 - 34 * s], [x - 3.5, y - 7], [x - 6, y - 7 + 34 * s], [x - 8.5, y - 7]], true);
      c.fill();
      c.beginPath();
      poly(c, [[x - 6 - 34 * s, y - 7], [x - 6, y - 9.5], [x - 6 + 34 * s, y - 7], [x - 6, y - 4.5]], true);
      c.fill();
    });
  }
}

/** The studio's paint-chip card: Midnight Brass above, its logo on the label below. */
function card(env: RoomEnv, art: LogoArt) {
  const { c, ft } = env;
  const k = seg(ft, INTRO, 7.7);
  if (k <= 0) return;
  const rise = E.back(k);
  // at rest: the colour block 158–318, the label 322–530, the logo 340–452; the lifted
  // brass strip tucks over the label's foot
  const CW = 440;
  const BLOCK = 160;
  const LABEL = 208;
  const x = 540 - CW / 2;
  const y = lerp(730, 158, rise);
  const hgt = BLOCK + 4 + LABEL;
  const box = logoBox(art, 380, 112);
  const ly = y + BLOCK + 4 + 74;
  c.save();
  shadow(c, "rgba(0,0,0,.55)", 46, 0, 18, env.s);
  c.fillStyle = ground(c, art, ly, box.h);
  c.beginPath();
  rr(c, x, y, CW, hgt, 9);
  c.fill();
  noShadow(c);
  // the colour block: Midnight Brass, a metallic's sheen, a gloss crossing it once it lands
  c.save();
  c.beginPath();
  rr(c, x, y, CW, hgt, 9);
  c.clip();
  c.fillStyle = vGrad(c, y, y + BLOCK, [
    [0, "#d3a658"],
    [1, "#b6853d"],
  ]);
  c.fillRect(x, y, CW, BLOCK);
  c.fillStyle = hGrad(c, x, x + CW, [
    [0, "rgba(255,244,214,.26)"],
    [0.35, "rgba(255,244,214,0)"],
    [0.62, "rgba(255,250,235,.14)"],
    [0.75, "rgba(255,244,214,0)"],
    [1, "rgba(70,44,10,.2)"],
  ]);
  c.fillRect(x, y, CW, BLOCK);
  const ss = seg(ft, 7.35, 8.4);
  if (ss > 0 && ss < 1) {
    const bx = lerp(x - 160, x + CW + 160, E.inOut(ss));
    c.fillStyle = hGrad(c, bx - 90, bx + 90, [
      [0, "rgba(255,240,210,0)"],
      [0.5, "rgba(255,240,210,.34)"],
      [1, "rgba(255,240,210,0)"],
    ]);
    c.fillRect(x, y, CW, BLOCK);
  }
  c.fillStyle = "rgba(255,255,255,.22)";
  c.fillRect(x, y + BLOCK - 1, CW, 1);
  c.restore();
  // the colour's name printed on its block, the logo alone on the label
  c.fillStyle = "rgba(40,26,8,.8)";
  c.textAlign = "left";
  c.font = `700 24px ${FONT_DISPLAY}`;
  c.fillText("Midnight Brass", x + 22, y + BLOCK - 20);
  c.textAlign = "right";
  c.font = `600 12.5px ${FONT_UI}`;
  c.letterSpacing = "2px";
  c.fillText("BR 2751", x + CW - 22, y + BLOCK - 23);
  c.letterSpacing = "0px";
  drawArt(c, art, 540, ly, box.w, box.h);
  c.restore();
}

export const fandeck: Room = {
  stars: { share: 0, to: 0 },
  draw(env) {
    const { c, ft, t, art } = env;
    const on = lit(ft, 1);

    // the ground: graphite, a warm spotlight from above
    backdrop(env, GROUND);
    const spot = appear(ft, 0, 1.3) * (1 + 0.35 * on);
    c.save();
    c.globalAlpha = Math.min(1, 0.085 * spot);
    c.drawImage(beam(), 0, BEAM_TOP, 1080, BEAM_FLOOR - BEAM_TOP);
    c.restore();
    pool(c, 540, 800, 640, 560, SPOT, 0.62 * spot);

    // the deck rises into place; its foot never reaches the opening title's words
    const rise = E.out(seg(ft, 0.4, 1.5));
    const alpha = E.out(seg(ft, 0.4, 1.2));
    const px = PX;
    const py = PY + (1 - rise) * 120;
    const list = strips(ft);
    const brass = list[SLOTS.indexOf("brass")];
    // the brass jumps to the front of the deck as it starts to lift, with a small pop towards
    // the eye and a flash of light (a crossfade read as a ghost of the strip over its neighbours)
    const lifted = ft >= LIFT;

    // a studio's card rises from behind the fan into the year's place
    if (art) card(env, art);

    // the year, in brass, above the deck
    const ya = appear(ft, 2.4, 3.3) * yearLeft(env);
    if (ya > 0) {
      const paint = vGrad(c, 345, 472, [
        [0, "#fff2cf"],
        [0.5, "#f3cd84"],
        [1, "#c8923f"],
      ]);
      drawYear(c, ft, 540, 470 + (1 - ya) * 18, 170, { alpha: ya, paint, glow: GLOW, glowA: 0.22 + 0.4 * on, glowR: 24 + 22 * on, s: env.s });
    }

    // the strips, back to front (while the closed deck fades in, only its cover shows: strips
    // faded one over another would show through each other)
    for (let si = alpha < 1 ? 0 : STACK.length - 1; si >= 0; si--) {
      const st = list[SLOTS.indexOf(STACK[si])];
      if (st === brass && lifted) continue;
      drawStrip(c, st, px, py, alpha, 0.42, 3, 9);
    }
    // the spotlight falls off towards the rivet
    c.save();
    c.globalAlpha = alpha;
    fanPath(c, list, px, py);
    c.clip();
    c.fillStyle = vGrad(c, 560, 1100, [
      [0, "rgba(10,7,4,0)"],
      [0.55, "rgba(10,7,4,.22)"],
      [1, "rgba(10,7,4,.55)"],
    ]);
    c.fillRect(0, 380, 1080, 900);
    c.restore();
    c.save();
    c.globalAlpha = alpha;
    rivet(c, px, py, ft);
    c.restore();

    // midnight: the brass strip lifts out of the fan and glows
    if (lifted) {
      const cx = px;
      const cy = py - brass.lift + MID * brass.scale;
      const flash = 1 - E.out(seg(ft, LIFT, LIFT + 0.55));
      additive(c, () => pool(c, cx, cy - 40, 300, 420, GLOW, 0.26 * on + 0.3 * flash));
      const lk = brass.lift / 85;
      drawStrip(c, brass, px, py, 1, 0.42 + 0.3 * lk, 3 + 6 * lk, 9 + 16 * lk);
      c.save();
      place(c, brass, px, py);
      // its chips glow, a slow sheen keeps crossing them
      additive(c, () => {
        c.fillStyle = vGrad(c, -TOPL, -TOPL + 352, [
          [0, rgba(LIT, 0.1 * on)],
          [1, rgba(LIT, 0.02 * on)],
        ]);
        c.fillRect(-SW / 2 + 6, -TOPL + 6, SW - 12, 346);
        const p = ((t * 0.22) % 1.6) - 0.3;
        const sy = lerp(-TOPL - 60, FOOT + 60, p);
        c.fillStyle = vGrad(c, sy - 70, sy + 70, [
          [0, "rgba(255,240,210,0)"],
          [0.5, rgba("#fff0d2", 0.13 * on)],
          [1, "rgba(255,240,210,0)"],
        ]);
        c.fillRect(-SW / 2 + 6, -TOPL + 6, SW - 12, 346);
      });
      // the label on its top chip
      const la = appear(ft, 6.25, 6.95);
      if (la > 0) {
        c.globalAlpha = la;
        c.textAlign = "center";
        c.fillStyle = "rgba(40,26,8,.86)";
        c.font = `600 12.5px ${FONT_UI}`;
        c.letterSpacing = "0.6px";
        c.fillText("Colour of the Year", 0, -TOPL + CHIP0 + 22);
        c.letterSpacing = "0px";
        c.font = `700 16.5px ${FONT_DISPLAY}`;
        c.fillText("Midnight Brass", 0, -TOPL + CHIP0 + 44);
        c.globalAlpha = 1;
      }
      // the light falls off down its length too, so its white foot doesn't outshine the chips
      c.beginPath();
      stripPath(c);
      c.clip();
      c.fillStyle = vGrad(c, -150, FOOT, [
        [0, "rgba(10,7,4,0)"],
        [1, "rgba(10,7,4,.34)"],
      ]);
      c.fillRect(-SW / 2, -150, SW, FOOT + 150);
      c.restore();
    }

    // a gloss sweeps the whole fan at midnight
    const gs = seg(ft, 5.95, 7.25);
    if (gs > 0 && gs < 1) {
      c.save();
      fanPath(c, list, px, py);
      c.clip();
      const bx = lerp(-260, 1340, E.inOut(gs));
      const by = 820;
      const dx = 0.94;
      const dy = -0.34;
      const w = 170;
      const g = c.createLinearGradient(bx - dx * w, by - dy * w, bx + dx * w, by + dy * w);
      g.addColorStop(0, "rgba(255,236,205,0)");
      g.addColorStop(0.5, "rgba(255,236,205,.34)");
      g.addColorStop(1, "rgba(255,236,205,0)");
      // screen, not add: the gloss brightens the deep shades and never burns the pale ones white
      c.globalCompositeOperation = "screen";
      c.fillStyle = g;
      c.fillRect(0, 380, 1080, 760);
      c.restore();
    }
    if (ft > 5.8) motes(c, LIT, t, [180, 900, 360, 1040], 16, 0.34 * on, 9);
  },
};
