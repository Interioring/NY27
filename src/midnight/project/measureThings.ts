/**
 * The things in "2027 mm" (./measure.ts), each painted once: the figures in pencil and in brass,
 * the hours' ticks, the steel tape and its case, the laser level, the fluted oak console and what
 * stands on it, and the lamp's light. The film places them.
 */
import { FONT_DISPLAY, FONT_HAND, FONT_UI, TAU, css, glow, hGrad, layer, lerp, mix, mulberry32, noShadow, poly, pool, rgba, rr, shadow, vGrad } from "./kit.ts";
import { B, BL, BR, BT, L, R, deep } from "./measureRoom.ts";

type C = CanvasRenderingContext2D;

// ——— The figures ———

/** Where the reading stands on the wall: four figures a fixed pitch apart, like a counter's wheels, then "mm". */
export const NUM = { x: 211, pitch: 138, base: 548, size: 222, mm: 772 };
/** A figure's cell in the pencil sheet, its baseline and middle. */
export const CELL = { w: 150, h: 212, base: 190 };

/** A canvas of the same pixels, to build a face on before it is laid down. */
function sheet(c: C, w: number, h: number, paint: (q: C) => void): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = c.canvas.width;
  cv.height = c.canvas.height;
  const q = cv.getContext("2d", { willReadFrequently: true });
  if (q) {
    q.scale(cv.width / w, cv.height / h);
    paint(q);
  }
  return cv;
}

function figures(c: C, dx: number, dy: number, text: string) {
  c.font = `700 ${NUM.size}px ${FONT_DISPLAY}`;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  for (let i = 0; i < text.length; i++) c.fillText(text[i]!, NUM.x + (i + 0.5) * NUM.pitch + dx, NUM.base + dy);
}
function unit(c: C, x: number, y: number) {
  c.font = `640 52px ${FONT_UI}`;
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  c.fillText("mm", x, y);
}

/** 0 to 9 and "mm" in soft pencil: a firm outline, shaded in with the side of the lead. */
export const pencilSheet = () =>
  layer(
    "measure:pencil",
    CELL.w * 11,
    CELL.h,
    (c, w, h) => {
      const text = (q: C) => {
        q.font = `700 ${NUM.size}px ${FONT_DISPLAY}`;
        q.textAlign = "center";
        q.textBaseline = "alphabetic";
        for (let i = 0; i < 10; i++) q.fillText(String(i), CELL.w * (i + 0.5), CELL.base);
        unit(q, CELL.w * 10 + 12, CELL.base);
      };
      const face = sheet(c, w, h, (q) => {
        q.fillStyle = "#2a2329";
        text(q);
        q.globalCompositeOperation = "source-atop";
        const r = mulberry32(61);
        q.lineCap = "round";
        for (let i = 0; i < 1500; i++) {
          const x = r() * w;
          const y = r() * h;
          const l = 14 + r() * 30;
          q.strokeStyle = r() < 0.6 ? rgba("#8a7f88", 0.1 + r() * 0.16) : rgba("#0d090c", 0.1 + r() * 0.2);
          q.lineWidth = 1 + r() * 1.8;
          q.beginPath();
          q.moveTo(x - l, y + l * 0.8);
          q.lineTo(x + l, y - l * 0.8);
          q.stroke();
        }
      });
      c.globalAlpha = 0.93;
      c.drawImage(face, 0, 0, w, h);
      c.globalAlpha = 1;
    },
    0.85,
  );

/** The brass figures' texture, in frame units. */
export const BRASS = { x: 196, y: 356, w: 700, h: 232 };

/** "2027 mm" in raised brass: a shadow on the limewash, the metal's thickness, a lit edge, a brushed face. */
export const brassSheet = () =>
  layer(
    "measure:brass",
    BRASS.w,
    BRASS.h,
    (c, w, h) => {
      const s = c.canvas.width / w;
      const at = (q: C, paint: (q: C) => void) => {
        q.save();
        q.translate(-BRASS.x, -BRASS.y);
        paint(q);
        q.restore();
      };
      const all = (q: C, dx: number, dy: number) => {
        figures(q, dx, dy, "2027");
        unit(q, NUM.mm + dx, NUM.base + dy);
      };
      const face = sheet(c, w, h, (q) =>
        at(q, () => {
          const top = NUM.base - NUM.size * 0.77;
          q.fillStyle = vGrad(q, top, NUM.base, [
            [0, "#fff4d2"],
            [0.16, "#ffdf98"],
            [0.46, "#eab458"],
            [0.74, "#c98a33"],
            [1, "#e2a850"],
          ]);
          all(q, 0, 0);
          q.globalCompositeOperation = "source-atop";
          const r = mulberry32(77);
          for (let i = 0; i < 520; i++) {
            const y = lerp(top - 4, NUM.base + 6, r());
            const x = lerp(BRASS.x, BRASS.x + BRASS.w, r());
            q.fillStyle = r() < 0.5 ? rgba("#fffbe6", 0.02 + r() * 0.04) : rgba("#6b3c08", 0.02 + r() * 0.04);
            q.fillRect(x, y, 120 + r() * 320, 0.7);
          }
          // the lamp, low on the left, warms the foot of the first figures
          pool(q, 300, 610, 300, 170, "#fff0bc", 0.55);
        }),
      );
      at(c, () => {
        shadow(c, "rgba(16,2,10,.72)", 15, 6, 15, s);
        c.fillStyle = "#3b1c10";
        all(c, 5, 8);
        noShadow(c);
        for (let i = 7; i > 0; i--) {
          c.fillStyle = css(mix("#8a5820", "#30150e", i / 7));
          all(c, i * 0.62, i);
        }
        c.fillStyle = "#fffae2";
        all(c, -0.9, -1.3);
      });
      c.drawImage(face, 0, 0, w, h);
    },
    0.95,
  );

// ——— The tape ———

/** The tape's place: the hook's edge, the blade's top and height, and its case's size and place when it is right across. */
export const TAPE = { x: 148, y: 684, h: 58, far: 884, w: 140, tall: 132, mouth: 58 };
/** Where hour `i` (1 to 12) falls along the blade. */
export const hourX = (i: number) => TAPE.x + ((TAPE.far - TAPE.x) * i) / 12;
export const TICKS = { y: 616, h: 68, half: 28 };

/** The hours' ticks and their numbers, pencilled above the blade. */
export const tickSheet = () =>
  layer(
    "measure:ticks",
    TICKS.half * 2 * 11,
    TICKS.h,
    (c) => {
      const r = mulberry32(8);
      c.lineCap = "round";
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.font = `400 25px ${FONT_HAND}`;
      for (let i = 0; i < 11; i++) {
        const x = TICKS.half * (2 * i + 1);
        c.fillStyle = "rgba(40,32,36,.84)";
        c.fillText(String(i + 1), x, 25 + r() * 1.5);
        for (const [a, w] of [[0.5, 3.4], [0.85, 2]] as const) {
          c.strokeStyle = rgba("#2a2126", a);
          c.lineWidth = w;
          c.beginPath();
          c.moveTo(x + (r() - 0.5) * 2, 33);
          c.lineTo(x + (r() - 0.5) * 3, 64);
          c.stroke();
        }
      }
    },
    1,
  );

/** The blade's texture: `lead` before the hook's edge, `len` of steel. */
export const BLADE = { lead: 14, len: 774, up: 8, h: 88 };

/** The blade: convex yellow steel, a tick to each centimetre, its metre in red, and the riveted hook. */
export const bladeSheet = () =>
  layer(
    "measure:blade",
    BLADE.lead + BLADE.len,
    BLADE.h,
    (c) => {
      c.translate(BLADE.lead, BLADE.up);
      const h = TAPE.h;
      c.fillStyle = vGrad(c, 0, h, [[0, "#b97c08"], [0.05, "#f2bd22"], [0.2, "#fff08e"], [0.34, "#ffdc3e"], [0.62, "#f5bd18"], [0.9, "#bd7f08"], [1, "#7d5004"]]);
      c.fillRect(0, 0, BLADE.len, h);
      const cm = (TAPE.far - TAPE.x) / 202.6;
      c.font = `760 22px ${FONT_UI}`;
      c.textAlign = "right";
      c.textBaseline = "alphabetic";
      for (let q = 1; q * cm < BLADE.len; q++) {
        const ten = q % 10 === 0;
        c.fillStyle = ten && q % 100 === 0 ? "#c2281c" : "#1c1508";
        c.fillRect(q * cm - (ten ? 1.2 : 0.55), 1.5, ten ? 2.4 : 1.1, ten ? 31 : q % 5 === 0 ? 21 : 12);
        if (ten && (q < 100 ? true : q % 20 === 0)) c.fillText(String(q), q * cm - (q === 100 ? 1 : 4), 52);
      }
      c.fillStyle = "rgba(255,255,255,.4)";
      c.fillRect(0, 9, BLADE.len, 1.6);
      // the hook: a steel tongue riveted to the blade, turned down over the arris
      c.fillStyle = vGrad(c, 4, h - 4, [[0, "#f0f2f4"], [0.4, "#b9bec4"], [1, "#757b82"]]);
      c.beginPath();
      rr(c, -2, 5, 13, h - 10, 3);
      c.fill();
      for (const y of [18, 40]) {
        c.fillStyle = "#5c6168";
        c.beginPath();
        c.arc(6, y + 1, 3.6, 0, TAU);
        c.fill();
        c.fillStyle = "#e8ebee";
        c.beginPath();
        c.arc(5.6, y, 2.7, 0, TAU);
        c.fill();
      }
      c.fillStyle = hGrad(c, -9, 3, [[0, "#80868c"], [0.35, "#f2f4f6"], [1, "#8b9097"]]);
      c.beginPath();
      rr(c, -9, -6, 11, h + 22, 2.5);
      c.fill();
      c.fillStyle = "rgba(20,14,14,.35)";
      c.fillRect(-9, h + 6, 11, 9);
    },
    1.1,
  );

export const CASE = { pad: 34, w: 140 + 68, h: 132 + 78 };

/** The tape's case: a yellow shell in black rubber, its lock red, "5 m" on its face. */
export const caseSheet = () =>
  layer(
    "measure:case",
    CASE.w,
    CASE.h,
    (c, w) => {
      const s = c.canvas.width / w;
      c.translate(CASE.pad, CASE.pad - 8);
      const [W, H] = [TAPE.w, TAPE.tall];
      // the lock on its top
      c.fillStyle = vGrad(c, -9, 6, [[0, "#ff6a52"], [0.4, "#d4301f"], [1, "#841509"]]);
      c.beginPath();
      rr(c, 42, -9, 50, 18, 6);
      c.fill();
      c.fillStyle = "rgba(60,6,0,.5)";
      for (let i = 0; i < 5; i++) c.fillRect(52 + i * 7, -7, 2, 7);
      shadow(c, "rgba(12,6,8,.6)", 20, 5, 15, s);
      c.fillStyle = "#1b1c1f";
      c.beginPath();
      rr(c, 0, 0, W, H, 32);
      c.fill();
      noShadow(c);
      c.fillStyle = vGrad(c, 0, H, [[0, "#54565d"], [0.14, "#303136"], [0.7, "#1a1b1e"], [1, "#0d0e10"]]);
      c.beginPath();
      rr(c, 0, 0, W, H, 32);
      c.fill();
      // moulded grips
      for (let i = 0; i < 6; i++) {
        c.fillStyle = "rgba(0,0,0,.6)";
        c.fillRect(W - 11, 36 + i * 11, 10, 5);
        c.fillStyle = "rgba(255,255,255,.14)";
        c.fillRect(W - 11, 41 + i * 11, 10, 1.4);
      }
      // the shell
      c.fillStyle = "rgba(0,0,0,.55)";
      c.beginPath();
      rr(c, 11, 12, W - 26, 96, 25);
      c.fill();
      const g = c.createLinearGradient(12, 10, 104, 112);
      g.addColorStop(0, "#fff07c");
      g.addColorStop(0.3, "#ffd429");
      g.addColorStop(0.72, "#f0b010");
      g.addColorStop(1, "#b97b05");
      c.fillStyle = g;
      c.beginPath();
      rr(c, 12, 11, W - 28, 94, 24);
      c.fill();
      c.strokeStyle = "rgba(255,252,220,.7)";
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(17, 44);
      c.quadraticCurveTo(17, 16, 44, 15);
      c.lineTo(94, 15);
      c.stroke();
      for (const [x, y] of [[26, 92], [110, 92], [110, 24]] as const) {
        c.fillStyle = "#6d4a08";
        c.beginPath();
        c.arc(x, y, 3.6, 0, TAU);
        c.fill();
        c.fillStyle = "#d9dcdf";
        c.beginPath();
        c.arc(x - 0.4, y - 0.5, 2.7, 0, TAU);
        c.fill();
      }
      // its badge
      c.fillStyle = "#8b5a04";
      c.beginPath();
      c.arc(68, 58, 35, 0, TAU);
      c.fill();
      c.fillStyle = vGrad(c, 24, 92, [[0, "#111214"], [1, "#2f3136"]]);
      c.beginPath();
      c.arc(68, 58, 33, 0, TAU);
      c.fill();
      c.font = `800 30px ${FONT_UI}`;
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.fillStyle = "#ffd83a";
      c.fillText("5 m", 68, 69);
      c.save();
      c.beginPath();
      c.arc(68, 58, 33, 0, TAU);
      c.clip();
      pool(c, 54, 30, 40, 20, "#ffffff", 0.32);
      c.restore();
      // the mouth the blade leaves by
      c.fillStyle = "#060607";
      c.beginPath();
      rr(c, -3, TAPE.mouth - 3, 12, TAPE.h + 6, 3);
      c.fill();
      c.fillStyle = "rgba(255,255,255,.16)";
      c.fillRect(20, H - 4, W - 44, 1.4);
    },
    1.1,
  );

// ——— The laser level ———

/** The level's texture: its lens is at (LEVEL.x, LEVEL.y) of it. */
export const LEVEL = { w: 200, h: 224, x: 100, y: 50 };
export const LENS = { x: 540, y: 954 };

export const levelSheet = () =>
  layer(
    "measure:level",
    LEVEL.w,
    LEVEL.h,
    (c) => {
      c.translate(LEVEL.x, LEVEL.y);
      for (const [x, y] of [[-66, 158], [66, 158], [8, 164]] as const) pool(c, x + 4, y, 26, 7, "#060308", 0.85);
      // three legs, their lower halves steel
      c.lineCap = "round";
      for (const [x, y] of [[-66, 156], [66, 156], [8, 162]] as const) {
        const [mx, my] = [lerp(0, x, 0.55), lerp(76, y, 0.55)];
        for (const [w, col] of [[7, "#4a4d54"], [3.4, "#aab0b8"], [1.2, "#f2f4f6"]] as const) {
          c.strokeStyle = col;
          c.lineWidth = w;
          c.beginPath();
          c.moveTo(mx - (w < 2 ? 1.4 : 0), my);
          c.lineTo(x - (w < 2 ? 1.4 : 0), y - 4);
          c.stroke();
        }
        for (const [w, col, o] of [[11, "#0f1012", 0], [6, "#34363c", -1.2], [1.4, "#7c818a", -3]] as const) {
          c.strokeStyle = col;
          c.lineWidth = w;
          c.beginPath();
          c.moveTo(o, 76);
          c.lineTo(mx + o, my);
          c.stroke();
        }
        c.fillStyle = "#d8a01a";
        c.beginPath();
        c.arc(mx, my, 6, 0, TAU);
        c.fill();
        c.fillStyle = "#0b0b0d";
        c.beginPath();
        c.ellipse(x, y, 7, 4.4, 0, 0, TAU);
        c.fill();
      }
      c.fillStyle = hGrad(c, -15, 15, [[0, "#101113"], [0.4, "#5a5d65"], [1, "#0e0f11"]]);
      c.fillRect(-15, 58, 30, 22);
      // the body, in its rubber
      c.fillStyle = hGrad(c, -44, 44, [[0, "#121315"], [0.2, "#3f4148"], [0.5, "#2b2d32"], [0.8, "#1c1d20"], [1, "#0a0b0c"]]);
      c.beginPath();
      rr(c, -44, -34, 88, 96, 17);
      c.fill();
      c.strokeStyle = "rgba(255,255,255,.28)";
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-40, -14);
      c.quadraticCurveTo(-39, -31, -24, -32.4);
      c.lineTo(26, -32.4);
      c.stroke();
      c.fillStyle = hGrad(c, -44, 44, [[0, "#a87404"], [0.3, "#ffd84a"], [0.6, "#f3b71c"], [1, "#8d5f02"]]);
      c.fillRect(-44, 32, 88, 15);
      c.fillStyle = "rgba(60,36,0,.5)";
      c.fillRect(-44, 45.5, 88, 1.5);
      for (const x of [-10, 10]) {
        c.fillStyle = "#0a0b0c";
        c.beginPath();
        c.arc(x, 54, 3.4, 0, TAU);
        c.fill();
      }
      c.fillStyle = "#58ff9a";
      c.beginPath();
      c.arc(24, 54, 2, 0, TAU);
      c.fill();
      // the window the beams leave by
      c.fillStyle = "#050a07";
      c.beginPath();
      rr(c, -29, -23, 58, 46, 10);
      c.fill();
      c.fillStyle = vGrad(c, -20, 20, [[0, "#0f3a22"], [1, "#0a1c12"]]);
      c.beginPath();
      rr(c, -26, -20, 52, 40, 8);
      c.fill();
      c.fillStyle = "rgba(210,255,226,.16)";
      c.beginPath();
      poly(c, [[-22, -18], [-4, -18], [-18, 18], [-24, 18]], true);
      c.fill();
    },
    1,
  );

/** A soft round light in the laser's green, stretched to wherever it falls. */
export const greenSpot = () => layer("measure:green", 128, 128, (c) => {
  glow(c, 64, 64, 64, "#48f78c", 0.8);
  glow(c, 64, 64, 22, "#d9ffe6", 0.9);
}, 1);
/** A soft round shade, for whatever stands or lands. */
export const shadeSpot = () => layer("measure:shade", 96, 96, (c) => glow(c, 48, 48, 48, "#12040c", 1), 0.8);

// ——— The console, and what stands on it ———

/** The console: its stone's front edge and thickness, the carcass's foot, and the texture's box. */
export const TOPY = 838;
const STONE = 15;
const BODY = 1040;
export const CONSOLE = { x: 96, y: 796, w: 888, h: 324 };
/** Where the things stand, on the stone. */
export const STAND = 829;
/** The lamp's place along it. */
export const LAMP = { x: 284, w: 172, h: 226, foot: 214 };

export const consoleSheet = () =>
  layer(
    "measure:console",
    CONSOLE.w,
    CONSOLE.h,
    (c) => {
      c.translate(-CONSOLE.x, -CONSOLE.y);
      const r = mulberry32(21);
      pool(c, 540, B + 4, 460, 32, "#080206", 0.95);
      pool(c, 540, B + 2, 420, 14, "#080206", 0.9);
      // the oak again, faint in the polished floor
      pool(c, 470, B + 18, 430, 38, "#ce8448", 0.34);
      // the plinth, set back in the shade
      c.fillStyle = vGrad(c, BODY, B, [[0, "#080303"], [1, "#2a1710"]]);
      c.fillRect(L + 16, BODY - 2, R - L - 32, B - BODY + 2);
      // the front: oak reeds, each a half round turned to the lamp
      const n = 60;
      const p = (R - L) / n;
      const y0 = TOPY + STONE;
      const door = [0.02, -0.05, 0.04, -0.02];
      for (let i = 0; i < n; i++) {
        const x = L + i * p;
        const mid = x + p / 2;
        const near = 1 / (1 + Math.pow((mid - LAMP.x) / 400, 2));
        const k = 0.5 + 0.62 * near + door[Math.floor((i / n) * 4)]! + (r() - 0.5) * 0.13;
        const oak = mix("#b37a45", r() < 0.5 ? "#c98f55" : "#9a6436", r() * 0.6);
        const lit = (q: number) => css(q <= 1 ? mix("#1a0a06", oak, q) : mix(oak, "#ffe3b0", Math.min(1, q - 1)));
        const side = mid < LAMP.x ? 0.62 : 0.36;
        c.fillStyle = hGrad(c, x, x + p, [[0, lit(0.1 * k)], [0.13, lit(0.52 * k)], [side, lit(1.24 * k)], [0.86, lit(0.5 * k)], [1, lit(0.06)]]);
        c.fillRect(x, y0, p + 0.4, BODY - y0);
        for (let j = 0; j < 5; j++) {
          c.fillStyle = r() < 0.6 ? rgba("#2c1206", 0.08 + r() * 0.2) : rgba("#ffe0ae", 0.05 + r() * 0.12);
          const gy = lerp(y0, BODY, r() * 0.8);
          c.fillRect(x + 2 + r() * (p - 5), gy, 0.8 + r() * 1.1, Math.min(BODY - gy, 30 + r() * 150));
        }
      }
      // the four doors' gaps
      for (const q of [1, 2, 3]) {
        const x = L + ((R - L) * q) / 4;
        c.fillStyle = "#090302";
        c.fillRect(x - 2.2, y0, 4.4, BODY - y0);
        c.fillStyle = "rgba(255,214,150,.32)";
        c.fillRect(x + 2.2, y0 + 10, 1.2, BODY - y0 - 12);
      }
      // the finger gap under the stone, and the front's fall into shade
      c.fillStyle = vGrad(c, y0, y0 + 46, [[0, "rgba(8,2,2,.96)"], [0.2, "rgba(8,2,2,.8)"], [0.3, "rgba(8,2,2,.42)"], [1, "rgba(8,2,2,0)"]]);
      c.fillRect(L, y0, R - L, 46);
      c.fillStyle = vGrad(c, y0 + 80, BODY, [[0, "rgba(16,4,8,0)"], [1, "rgba(16,4,8,.5)"]]);
      c.fillRect(L, y0 + 80, R - L, BODY - y0 - 80);
      c.fillStyle = "rgba(6,2,2,.8)";
      c.fillRect(L, BODY - 1.6, R - L, 1.6);
      for (const [x, d] of [[L, 1], [R, -1]] as const) {
        c.fillStyle = hGrad(c, x, x + 22 * d, [[0, "rgba(8,2,4,.7)"], [1, "rgba(8,2,4,0)"]]);
        c.fillRect(Math.min(x, x + 22 * d), y0, 22, BODY - y0);
      }
      // the stone: its top, running back to the wall, then its edge
      const by = deep(TOPY);
      const top = () => {
        c.beginPath();
        poly(c, [[L, TOPY], [R, TOPY], [BR, by], [BL, by]], true);
      };
      c.fillStyle = vGrad(c, by, TOPY, [[0, "#8f6a70"], [0.35, "#c0a69c"], [1, "#e9dccb"]]);
      top();
      c.fill();
      c.fillStyle = vGrad(c, TOPY, y0, [[0, "#fdf5e6"], [0.18, "#e5d8c6"], [1, "#a99784"]]);
      c.fillRect(L, TOPY, R - L, STONE);
      c.save();
      c.beginPath();
      poly(c, [[BL, by], [BR, by], [R, TOPY], [R, y0], [L, y0], [L, TOPY]], true);
      c.clip();
      for (let i = 0; i < 34; i++) {
        const x = lerp(L - 40, R, r());
        c.strokeStyle = r() < 0.7 ? rgba("#6d544c", 0.08 + r() * 0.2) : rgba("#ffffff", 0.16 + r() * 0.2);
        c.lineWidth = 0.7 + r() * 1.6;
        c.beginPath();
        c.moveTo(x, by - 2);
        c.bezierCurveTo(x + 22, by + 10, x + 24 + r() * 50, TOPY - 6, x + 40 + r() * 60, TOPY);
        c.lineTo(x + 44 + r() * 60, y0);
        c.stroke();
      }
      // it is polished: the limewash lies dark in its far half, and the light along its edge
      pool(c, LAMP.x, TOPY - 8, 250, 16, "#fff0cc", 0.55);
      c.fillStyle = vGrad(c, by, by + 8, [[0, "rgba(38,8,24,.65)"], [1, "rgba(38,8,24,0)"]]);
      c.fillRect(L, by, R - L, 8);
      c.restore();
      c.fillStyle = "rgba(255,253,244,.9)";
      c.fillRect(L, TOPY - 0.8, R - L, 1.8);
      c.fillStyle = hGrad(c, 520, R, [[0, "rgba(40,16,20,0)"], [1, "rgba(40,16,20,.34)"]]);
      c.beginPath();
      poly(c, [[L, y0], [L, TOPY], [BL, by], [BR, by], [R, TOPY], [R, y0]], true);
      c.fill();
      // the hair of shadow each side: made to the millimetre
      c.fillStyle = "rgba(6,1,4,.9)";
      c.fillRect(L - 1, TOPY, 2, BODY - TOPY);
      c.fillRect(R - 1, TOPY, 2, BODY - TOPY);
    },
    0.86,
  );

/** The things on the console, side by side on one sheet, each standing on its foot at its middle. */
export const PROPS = { h: 232, foot: 218, lampOff: 90, lampOn: 270, books: 440, plant: 620, w: 740, half: 86 };

function lamp(c: C, on: boolean) {
  const brassy = (x0: number, x1: number) => hGrad(c, x0, x1, on ? [[0, "#8a5a1e"], [0.3, "#ffe9a8"], [0.55, "#e0a848"], [1, "#6f4310"]] : [[0, "#4b3216"], [0.3, "#c9a262"], [0.55, "#94692c"], [1, "#3a230c"]]);
  c.fillStyle = brassy(-36, 36);
  c.beginPath();
  c.ellipse(0, -4, 36, 8, 0, 0, Math.PI);
  c.lineTo(-36, -8);
  c.ellipse(0, -8, 36, 8, 0, Math.PI, TAU);
  c.lineTo(36, -4);
  c.fill();
  c.fillStyle = on ? "#f7d58a" : "#8f6f3e";
  c.beginPath();
  c.ellipse(0, -8.6, 33, 6.6, 0, 0, TAU);
  c.fill();
  c.fillStyle = "rgba(60,30,4,.5)";
  c.beginPath();
  c.ellipse(2, -8, 12, 3, 0, 0, TAU);
  c.fill();
  c.fillStyle = brassy(-3.6, 3.6);
  c.fillRect(-3.6, -104, 7.2, 96);
  for (const [y, w] of [[-18, 7], [-58, 6], [-98, 6.4]] as const) {
    c.fillStyle = brassy(-w, w);
    c.beginPath();
    rr(c, -w, y, 2 * w, 8, 3);
    c.fill();
  }
  // the shade: linen on a frame, a little of its open top in view
  const [t, b, y0, y1] = [40, 66, -176, -94];
  const side = () => {
    c.beginPath();
    c.moveTo(-t, y0);
    c.lineTo(-b, y1);
    c.quadraticCurveTo(0, y1 + 9, b, y1);
    c.lineTo(t, y0);
    c.quadraticCurveTo(0, y0 + 5, -t, y0);
    c.closePath();
  };
  side();
  c.fillStyle = on ? vGrad(c, y0, y1, [[0, "#ffd78a"], [0.4, "#fff0c4"], [0.72, "#ffe2a0"], [1, "#ffc668"]]) : vGrad(c, y0, y1, [[0, "#b7a293"], [1, "#8d7770"]]);
  c.fill();
  c.save();
  side();
  c.clip();
  if (on) {
    pool(c, 0, -138, 58, 46, "#fffdf0", 0.95);
    c.fillStyle = hGrad(c, -b, b, [[0, "rgba(206,108,30,.62)"], [0.24, "rgba(240,160,70,.1)"], [0.76, "rgba(240,160,70,.1)"], [1, "rgba(206,108,30,.62)"]]);
  } else c.fillStyle = hGrad(c, -b, b, [[0, "rgba(20,6,12,.6)"], [0.4, "rgba(20,6,12,.04)"], [1, "rgba(20,6,12,.62)"]]);
  c.fillRect(-b, y0 - 4, 2 * b, y1 - y0 + 14);
  const r = mulberry32(33);
  for (let i = 0; i < 60; i++) {
    const q = -1 + (2 * i) / 59;
    c.strokeStyle = r() < 0.5 ? "rgba(120,56,10,.12)" : "rgba(255,255,240,.13)";
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(q * t, y0);
    c.lineTo(q * b, y1 + 8);
    c.stroke();
  }
  c.restore();
  c.lineWidth = 2.2;
  c.strokeStyle = on ? "rgba(178,92,22,.85)" : "rgba(50,30,26,.8)";
  c.beginPath();
  c.moveTo(-b, y1);
  c.quadraticCurveTo(0, y1 + 9, b, y1);
  c.stroke();
  c.fillStyle = on ? "#fff9e4" : "#6b5a55";
  c.beginPath();
  c.ellipse(0, y0, t, 3.6, 0, 0, TAU);
  c.fill();
  c.strokeStyle = on ? "rgba(200,120,40,.8)" : "rgba(50,30,26,.7)";
  c.lineWidth = 1.4;
  c.stroke();
}

function books(c: C) {
  const pile = [[0, 132, 21, "#e4d6bf", "#a8462f"], [-5, 114, 19, "#ad4c34", "#f0d9a8"], [4, 122, 20, "#1c4150", "#d9b56a"]] as const;
  let y = 0;
  for (const [dx, w, h, col, foil] of pile) {
    const x = dx - w / 2;
    c.fillStyle = "rgba(14,3,8,.6)";
    c.beginPath();
    rr(c, x + 2, y - h + 2, w, h, 4);
    c.fill();
    c.fillStyle = vGrad(c, y - h, y, [[0, css(mix(col, "#fff2d8", 0.4))], [0.22, col], [0.75, css(mix(col, "#14060c", 0.22))], [1, css(mix(col, "#14060c", 0.6))]]);
    c.beginPath();
    rr(c, x, y - h, w, h, 4);
    c.fill();
    c.fillStyle = rgba(foil, 0.85);
    c.fillRect(x + 14, y - h + 3, 2.2, h - 6);
    c.fillRect(x + w - 17, y - h + 3, 2.2, h - 6);
    c.fillRect(x + w * 0.34, y - h * 0.58, w * 0.3, 2);
    // the lamp reaches their near ends
    c.fillStyle = hGrad(c, x, x + w * 0.5, [[0, "rgba(255,214,140,.42)"], [1, "rgba(255,214,140,0)"]]);
    c.fillRect(x + 1, y - h + 1, w * 0.5, h - 2);
    y -= h;
  }
  c.beginPath();
  poly(c, [[-57, y + 1], [65, y + 1], [58, y - 5], [-50, y - 5]], true);
  c.fillStyle = "#376474";
  c.fill();
}

function plant(c: C) {
  const r = mulberry32(12);
  const [x, y, h] = [0, -76, 128];
  const n = 15;
  const leaves = Array.from({ length: n }, (_, i) => ({ a: -Math.PI / 2 + ((i + 0.5) / n - 0.5) * 2.5 + (r() - 0.5) * 0.25, l: h * (0.62 + r() * 0.42), k: r() }));
  leaves.sort((p, q) => q.l * Math.sin(-q.a) - p.l * Math.sin(-p.a));
  for (const { a, l, k } of leaves) {
    const bend = Math.cos(a) * l * 0.28;
    const tx = x + Math.cos(a) * l;
    const ty = y + Math.sin(a) * l + Math.abs(Math.cos(a)) * l * 0.32;
    const mx = x + Math.cos(a) * l * 0.45 - bend * 0.2;
    const my = y + Math.sin(a) * l * 0.74;
    const w = h * 0.085;
    const d = Math.hypot(ty - y, tx - x) || 1;
    const [nx, ny] = [-(ty - y) / d, (tx - x) / d];
    const g = c.createLinearGradient(x, y, tx, ty);
    g.addColorStop(0, css(mix("#22361f", "#0d1410", 0.4)));
    g.addColorStop(0.45, css(mix("#56783f", "#33502c", k)));
    g.addColorStop(1, css(mix("#a9bb6c", "#7e9a52", k)));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(mx + nx * w, my + ny * w, tx, ty);
    c.quadraticCurveTo(mx - nx * w, my - ny * w, x, y);
    c.fill();
    c.strokeStyle = "rgba(232,240,180,.4)";
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(mx, my, tx, ty);
    c.stroke();
    c.strokeStyle = "rgba(255,206,160,.28)";
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(mx + (ny < 0 ? -nx : nx) * w, my - Math.abs(ny) * w, tx, ty);
    c.stroke();
  }
  // the pot: a matt glaze, lit from the lamp's side
  const pot = () => {
    c.beginPath();
    c.moveTo(-27, -80);
    c.bezierCurveTo(-56, -44, -47, -2, -23, 0);
    c.lineTo(23, 0);
    c.bezierCurveTo(47, -2, 56, -44, 27, -80);
    c.closePath();
  };
  pot();
  c.fillStyle = hGrad(c, -48, 48, [[0, "#c7a68c"], [0.2, "#f2dfc6"], [0.5, "#c5ab98"], [0.84, "#755c5a"], [1, "#4a3439"]]);
  c.fill();
  c.save();
  pot();
  c.clip();
  c.fillStyle = vGrad(c, -80, 0, [[0, "rgba(255,226,196,.2)"], [0.4, "rgba(30,8,18,0)"], [1, "rgba(30,8,18,.55)"]]);
  c.fillRect(-60, -82, 120, 84);
  c.strokeStyle = "rgba(60,30,30,.16)";
  c.lineWidth = 1.4;
  for (let i = 0; i < 7; i++) {
    c.beginPath();
    c.moveTo(-60, -70 + i * 11);
    c.quadraticCurveTo(0, -64 + i * 11, 60, -70 + i * 11);
    c.stroke();
  }
  c.restore();
  c.fillStyle = "#2b1a1a";
  c.beginPath();
  c.ellipse(0, -80, 27, 4.4, 0, 0, TAU);
  c.fill();
  c.strokeStyle = "#e6cfb6";
  c.lineWidth = 2.4;
  c.beginPath();
  c.ellipse(0, -80, 27, 4.4, 0, 0, Math.PI);
  c.stroke();
}

export const propSheet = () =>
  layer(
    "measure:props",
    PROPS.w,
    PROPS.h,
    (c) => {
      for (const [x, paint] of [[PROPS.lampOff, () => lamp(c, false)], [PROPS.lampOn, () => lamp(c, true)], [PROPS.books, () => books(c)], [PROPS.plant, () => plant(c)]] as const) {
        c.save();
        c.translate(x, PROPS.foot);
        paint();
        c.restore();
      }
    },
    1,
  );

/** The lamp's light on the limewash and the near cheek, added over the room: a texture small enough to be soft. */
export const LAMPLIGHT = { x: L, y: 250, w: 700, h: 590 };
export const lampLight = () =>
  layer(
    "measure:lamplight",
    LAMPLIGHT.w,
    LAMPLIGHT.h,
    (c) => {
      c.translate(-LAMPLIGHT.x, -LAMPLIGHT.y);
      c.save();
      c.beginPath();
      c.rect(BL, BT, BR - BL, TOPY - BT);
      c.clip();
      glow(c, LAMP.x, 700, 440, "#d25a42", 0.5);
      glow(c, LAMP.x, 690, 210, "#ff9a48", 0.36);
      // up out of the shade and down below it, the way a shade cuts its light on a wall
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < 7; i++) {
        const k = i / 6;
        c.fillStyle = vGrad(c, 440, 662, [[0, "rgba(255,170,110,0)"], [1, "rgba(255,186,120,.05)"]]);
        c.beginPath();
        poly(c, [[LAMP.x - 34, 662], [LAMP.x + 34, 662], [LAMP.x + lerp(60, 190, k), 440], [LAMP.x - lerp(60, 190, k), 440]], true);
        c.fill();
        c.fillStyle = vGrad(c, 730, 836, [[0, "rgba(255,196,130,.09)"], [1, "rgba(255,186,120,.03)"]]);
        c.beginPath();
        poly(c, [[LAMP.x - 60, 730], [LAMP.x + 60, 730], [LAMP.x + lerp(90, 230, k), 838], [LAMP.x - lerp(90, 230, k), 838]], true);
        c.fill();
      }
      c.restore();
      c.beginPath();
      poly(c, [[L, 460], [BL, 470], [BL, deep(TOPY)], [L, TOPY]], true);
      c.save();
      c.clip();
      pool(c, BL + 4, 710, 90, 210, "#ffb066", 0.62);
      c.restore();
    },
    0.3,
  );

/** Lays a whole texture back at its place, in frame units. */
export function lay(c: C, cv: HTMLCanvasElement, x: number, y: number, w: number, h: number) {
  c.drawImage(cv, x, y, w, h);
}
/** Lays a part of one, given in the texture's own units (`w` wide in all). */
export function cut(c: C, cv: HTMLCanvasElement, w: number, sx: number, sy: number, sw: number, sh: number, x: number, y: number, dw = sw, dh = sh) {
  const k = cv.width / w;
  c.drawImage(cv, sx * k, sy * k, sw * k, sh * k, x, y, dw, dh);
}
