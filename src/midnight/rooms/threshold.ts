/**
 * Travertine Threshold: a travertine wall and a brass-framed arch with timber pivot
 * doors. Twelve studs light round the arch as the doors open on a furnished room, and
 * at midnight the brass nameplate above turns from the year to the studio's logo.
 */
import {
  H,
  TAU,
  W,
  additive,
  appear,
  archPath,
  brass,
  drawArt,
  drawYear,
  dropShadow,
  E,
  flip,
  glow,
  ground,
  hGrad,
  hour,
  layWall,
  lerp,
  lit,
  logoBox,
  metalOf,
  mix,
  motes,
  oval,
  pin,
  prepareOne,
  rgba,
  rr,
  seg,
  shade,
  stroke,
  travertine,
  vGrad,
  wall,
  wood,
  type Room,
} from "./kit.ts";

/** The doorway. */
const X0 = 250;
const X1 = 830;
const TOP = 494;
const FOOT = 1064;
const AY = TOP + (X1 - X0) / 2;
/**
 * The page's buttons lie over the top of the film, so the nameplate never rises above
 * this (clear of them on a 360×640 phone), whatever the logo's shape. The doorway
 * stands on its sill and shrinks to fit underneath.
 */
const PLATE_TOP = 340;
const PLATE_LOGO_H = 210;

const stone = () => travertine("t:trav", W, 970, "#8d6f4e");
const stoneWall = () => wall("threshold", stone, 130, 1100);
const doorTimber = () => wood("t:door", 300, 640, "#4a2c18", 12);

export const threshold: Room = {
  stars: { share: 0, to: H },
  prepare: () => prepareOne([stone, stoneWall, doorTimber]),
  draw(env) {
    const { c, ft, t, s, pal, art, left, right } = env;
    const on = lit(ft);
    const open = E.inOut(seg(ft, 3.6, 5.6));
    layWall(env, stoneWall(), appear(ft, 0, 1.2));
    shade(env, pal.sky[0], lerp(0.66, 0.44, on));
    // the stone's joints, on past the frame's edges
    stroke(c, "rgba(20,12,6,.42)", 2);
    c.beginPath();
    [330, 560, 790].forEach((y, i) => {
      c.moveTo(Math.min(0, left), y);
      c.lineTo(Math.max(W, right), y);
      for (let x = 80 + i * 130 - 390 * Math.ceil(Math.max(0, -left) / 390); x < Math.max(W, right); x += 390) {
        c.moveTo(x, y);
        c.lineTo(x, y + 230);
      }
    });
    c.stroke();
    const box = art ? logoBox(art, 500, PLATE_LOGO_H) : { w: 0, h: 0 };
    const slot = Math.max(210, art ? box.h + 68 : 0);
    const plateY = PLATE_TOP + slot / 2;
    const door = Math.min(0.8, (FOOT - PLATE_TOP - slot - 16) / (FOOT - TOP + 30));
    additive(c, () => oval(c, 540, plateY, 420, 210, pal.lit, 0.2 * appear(ft, 2.2, 3.4) + 0.12 * on));

    c.save();
    c.translate(540, FOOT);
    c.scale(door, door);
    c.translate(-540, -FOOT);
    // the room behind
    c.save();
    c.beginPath();
    archPath(c, X0, X1, TOP, FOOT);
    c.closePath();
    c.clip();
    const bright = 0.35 + 0.65 * on;
    c.fillStyle = vGrad(c, TOP, FOOT, [
      [0, "#5d3b1f"],
      [0.7, "#c08a4c"],
      [1, "#6b4526"],
    ]);
    c.fillRect(X0, TOP, X1 - X0, FOOT - TOP);
    c.fillStyle = vGrad(c, 920, FOOT, [
      [0, "#7a4f2a"],
      [1, "#3a2413"],
    ]);
    c.fillRect(X0, 920, X1 - X0, FOOT - 920);
    stroke(c, "rgba(35,18,6,.35)", 2);
    c.beginPath();
    for (let i = -4; i <= 4; i++) {
      c.moveTo(540 + i * 52, 920);
      c.lineTo(540 + i * 150, FOOT);
    }
    c.stroke();
    c.beginPath();
    archPath(c, 640, 760, 640, 920);
    c.fillStyle = "rgba(255,224,174,.34)";
    c.fill();
    stroke(c, "rgba(70,42,16,.6)", 5);
    c.stroke();
    // a pendant, a sofa, a table and a vase of leaves
    additive(c, () => glow(c, 446, 660, 190, [255, 214, 160], 0.55 * bright));
    stroke(c, "rgba(40,22,8,.85)", 3);
    c.beginPath();
    c.moveTo(446, TOP);
    c.lineTo(446, 610);
    c.stroke();
    c.beginPath();
    c.arc(446, 652, 44, 0, TAU);
    c.fillStyle = rgba(mix("#7a5a3a", "#fff0d2", bright), 1);
    c.fill();
    c.fillStyle = "rgba(46,24,10,.92)";
    c.beginPath();
    rr(c, 332, 840, 260, 52, [22, 22, 6, 6]);
    rr(c, 318, 878, 288, 62, 14);
    c.fill();
    c.fillRect(334, 940, 8, 20);
    c.fillRect(582, 940, 8, 20);
    c.beginPath();
    rr(c, 664, 930, 92, 14, 6);
    c.fill();
    c.fillRect(706, 944, 8, 30);
    for (let i = 0; i < 11; i++) {
      const a = -Math.PI / 2 + (i - 5) * 0.24;
      const r = 120 + (i % 3) * 30;
      c.beginPath();
      c.ellipse(782 + Math.cos(a) * r * 0.55, 880 + Math.sin(a) * r, 13, 46, a + Math.PI / 2, 0, TAU);
      c.fill();
    }
    c.beginPath();
    rr(c, 756, 872, 54, 76, [6, 6, 24, 24]);
    c.fill();
    c.fillStyle = rgba("#150b04", 0.6 * (1 - bright) + 0.25 * (1 - open));
    c.fillRect(X0, TOP, X1 - X0, FOOT - TOP);

    // two pivot doors, swinging edge-on
    const dw = ((X1 - X0) / 2) * (1 - 0.84 * open);
    const timber = doorTimber();
    for (const dir of [1, -1]) {
      const x = dir === 1 ? X0 : X1 - dw;
      c.drawImage(timber, x, TOP, dw, FOOT - TOP);
      const edge = [
        [0, "rgba(0,0,0,.45)"],
        [1, rgba(pal.lit, 0.32 * open)],
      ] as const;
      c.fillStyle = dir === 1 ? hGrad(c, x, x + dw, edge) : hGrad(c, x + dw, x, edge);
      c.fillRect(x, TOP, dw, FOOT - TOP);
      const px = dir === 1 ? x + dw - 26 * (1 - 0.6 * open) : x + 26 * (1 - 0.6 * open);
      stroke(c, brass(c, px - 5, 690, px + 5, 880, pal), 10 * (1 - 0.5 * open));
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(px, 690);
      c.lineTo(px, 890);
      c.stroke();
      c.lineCap = "butt";
    }
    // the light through the gap before they open
    if (open < 1 && ft > 3.6)
      additive(c, () => {
        c.fillStyle = hGrad(c, 500, 580, [
          [0, rgba(pal.lit, 0)],
          [0.5, rgba(pal.lit, 0.55 * (1 - open))],
          [1, rgba(pal.lit, 0)],
        ]);
        c.fillRect(500, TOP, 80, FOOT - TOP);
      });
    c.restore();

    // light across the threshold
    additive(c, () => {
      c.beginPath();
      c.moveTo(X0 + 20, FOOT);
      c.lineTo(X1 - 20, FOOT);
      c.lineTo(X1 + 150, 1104);
      c.lineTo(X0 - 150, 1104);
      c.fillStyle = vGrad(c, FOOT, 1104, [
        [0, rgba(pal.lit, 0.55 * open)],
        [1, rgba(pal.lit, 0)],
      ]);
      c.fill();
      oval(c, 540, 820, 560, 420, pal.lit, 0.2 * open + 0.12 * on);
    });
    c.lineCap = "butt";
    c.beginPath();
    archPath(c, X0 - 8, X1 + 8, TOP - 8, FOOT);
    stroke(c, brass(c, X0, TOP, X1, FOOT, pal), 16);
    c.stroke();
    c.beginPath();
    archPath(c, X0 - 30, X1 + 30, TOP - 30, FOOT);
    stroke(c, rgba(metalOf(pal), 0.6), 2.5);
    c.stroke();
    // twelve brass studs on the arch count the hours
    for (let i = 0; i < 12; i++) {
      const a = Math.PI + ((i + 0.5) / 12) * Math.PI;
      const k = hour(ft, i);
      const x = 540 + Math.cos(a) * 320;
      const y = AY + Math.sin(a) * 320;
      pin(c, x, y, 7, pal);
      if (k > 0) additive(c, () => glow(c, x, y, 34, pal.lit, 0.85 * k));
    }
    c.restore();

    // the brass nameplate turns from the year to the studio
    const f = flip(env);
    const w = f.back ? Math.max(340, box.w + 96) : 500;
    const h = f.back ? box.h + 68 : 210;
    c.save();
    c.globalAlpha = appear(ft, 1.9, 2.9);
    c.translate(540, plateY);
    c.scale(1, f.sx);
    c.save();
    dropShadow(c, s, 40, 20, 0.65);
    c.beginPath();
    rr(c, -w / 2, -h / 2, w, h, 16);
    c.fillStyle = brass(c, -w / 2, -h / 2, w / 2, h / 2, pal);
    c.fill();
    c.restore();
    if (f.back && art) {
      c.beginPath();
      rr(c, -w / 2 + 13, -h / 2 + 13, w - 26, h - 26, 8);
      c.fillStyle = ground(c, art, 0, box.h);
      c.fill();
      drawArt(c, art, 0, 0, box.w, box.h);
    } else {
      stroke(c, "rgba(58,36,8,.55)", 2);
      c.beginPath();
      rr(c, -w / 2 + 18, -h / 2 + 18, w - 36, h - 36, 8);
      c.stroke();
      drawYear(env, 0, 0, 160, { color: "#3b2508", warm: "#2a1903", alpha: appear(ft, 2.4, 3.3) * appear(ft, 1.9, 2.9), carve: true });
    }
    for (const [dx, dy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const)
      pin(c, dx * (w / 2 - 7), dy * (h / 2 - 7), 4.5, pal);
    // it catches the light once
    const sweep = seg(ft, 7.7, 8.7);
    if (sweep > 0 && sweep < 1)
      additive(c, () => {
        const x = lerp(-w, w, sweep);
        c.beginPath();
        rr(c, -w / 2, -h / 2, w, h, 16);
        c.clip();
        c.fillStyle = hGrad(c, x - 70, x + 70, [
          [0, "rgba(255,240,200,0)"],
          [0.5, "rgba(255,240,200,.55)"],
          [1, "rgba(255,240,200,0)"],
        ]);
        c.fillRect(-w / 2, -h / 2, w, h);
      });
    c.restore();
    motes(c, pal.lit, t, { x0: 300, x1: 780, y0: 520, y1: 1090, n: 26, a: 0.42 * open, seed: 11 });
  },
};
