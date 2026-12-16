/**
 * Brass Inlay: brass strips draw a twelve-part medallion into green terrazzo, a stone
 * wedge lays itself for each hour, a polisher's sheen crosses at midnight, and the
 * centre stone turns over to the studio's logo, ringed in brass.
 */
import {
  H,
  TAU,
  W,
  additive,
  appear,
  arcPts,
  brass,
  drawYear,
  dropShadow,
  E,
  fillPlate,
  flip,
  glow,
  ground,
  hour,
  layWall,
  lerp,
  lit,
  marble,
  metalOf,
  oval,
  partial,
  plate,
  plateLogo,
  rgba,
  rimPlate,
  seg,
  shade,
  stroke,
  terrazzo,
  wall,
  type Pts,
  type Room,
} from "./kit.ts";

const CY = 610;

/** The strips, drawn in turn: [from, to, width, points]. */
const STRIPS: ReadonlyArray<readonly [number, number, number, Pts]> = (() => {
  const pt = (i: number, r: number): [number, number] => {
    const a = -Math.PI / 2 + (i / 12) * TAU;
    return [540 + Math.cos(a) * r, CY + Math.sin(a) * r];
  };
  const out: Array<[number, number, number, Pts]> = [
    [0.45, 1.6, 9, arcPts(540, CY, 448, -Math.PI / 2, Math.PI * 1.5, 120)],
    [0.8, 1.9, 4, arcPts(540, CY, 412, Math.PI / 2, -Math.PI * 1.5, 120)],
    [1.1, 2.2, 6, arcPts(540, CY, 248, -Math.PI / 2, Math.PI * 1.5, 90)],
  ];
  for (let i = 0; i < 12; i++) out.push([1.5 + i * 0.05, 2.2 + i * 0.05, 4, [pt(i, 248), pt(i, 412)]]);
  // petals between every other hour
  for (let i = 0; i < 12; i++) {
    const a = pt(i, 412);
    const b = pt(i + 2, 412);
    const m = pt(i + 1, 210);
    const curve = Array.from({ length: 25 }, (_, j): [number, number] => {
      const k = j / 24;
      const q = 1 - k;
      return [q * q * a[0] + 2 * q * k * m[0] + k * k * b[0], q * q * a[1] + 2 * q * k * m[1] + k * k * b[1]];
    });
    out.push([2.0 + i * 0.09, 3.0 + i * 0.09, 3.2, curve]);
  }
  return out;
})();

export const inlay: Room = {
  stars: { share: 0, to: H },
  draw(env) {
    const { c, ft, t, s, pal, art } = env;
    const on = lit(ft);
    layWall(env, wall("inlay", () => terrazzo("t:terrazzo", W, 970, "#0c3426", ["#d9d2bd", "#c9a050", "#4f7c66", "#143f30", "#e8e2d0"]), 130, 1100), 0.85 * appear(ft, 0, 1.1));
    shade(env, pal.sky[0], lerp(0.55, 0.34, on));
    c.save();
    c.globalAlpha = appear(ft, 0.2, 1.3);
    c.save();
    dropShadow(c, s, 50, 20);
    c.beginPath();
    c.arc(540, CY, 452, 0, TAU);
    c.fillStyle = "#082b1f";
    c.fill();
    c.restore();
    c.save();
    c.beginPath();
    c.arc(540, CY, 452, 0, TAU);
    c.clip();
    c.drawImage(marble("t:emerald", 920, 920, "#0d4532", "#bfe0cd", 4), 80, CY - 460, 920, 920);
    // ivory wedges lay themselves, one for each hour
    const ivory = marble("t:ivory", 920, 920, "#e9e1cd", "#8b8266", 8);
    for (let i = 0; i < 12; i++) {
      const k = hour(ft, i, 0.4);
      if (k <= 0) continue;
      const a0 = -Math.PI / 2 + (i / 12) * TAU;
      const a1 = a0 + TAU / 12;
      c.save();
      c.globalAlpha *= k * (i % 2 ? 0.2 : 0.46);
      c.beginPath();
      c.arc(540, CY, 412, a0, a1);
      c.arc(540, CY, 248, a1, a0, true);
      c.closePath();
      c.clip();
      c.drawImage(ivory, 80, CY - 460, 920, 920);
      c.restore();
    }
    c.restore();
    c.restore();

    c.save();
    c.lineCap = "round";
    for (const [a, b, w, pts] of STRIPS) {
      stroke(c, brass(c, 90, 160, 990, 1060, pal), w);
      const head = partial(c, pts, E.inOut(seg(ft, a, b)));
      if (head) additive(c, () => glow(c, head[0], head[1], 26, pal.lit, 0.9));
    }
    c.restore();

    // the polisher's sheen crosses the floor at midnight, then now and again
    const first = seg(ft, 5.6, 6.9);
    const idle = ft > 9 ? (t * 0.16) % 1 : 0;
    const sheen = first > 0 && first < 1 ? first : idle;
    if (sheen > 0)
      additive(c, () => {
        c.beginPath();
        c.arc(540, CY, 452, 0, TAU);
        c.clip();
        const x = lerp(-300, 1400, sheen);
        const g = c.createLinearGradient(x - 160, CY - 90, x + 160, CY + 90);
        g.addColorStop(0, rgba(pal.lit, 0));
        g.addColorStop(0.5, rgba(pal.lit, first < 1 ? 0.45 : 0.18));
        g.addColorStop(1, rgba(pal.lit, 0));
        c.fillStyle = g;
        c.fillRect(0, CY - 460, W, 920);
      });
    additive(c, () => oval(c, 540, CY, 560, 540, pal.lit, 0.14 * on));

    // the centre stone turns over
    const f = flip(env);
    c.save();
    c.translate(540, CY);
    c.scale(f.sx, 1);
    c.globalAlpha = appear(ft, 1.4, 2.4);
    if (f.back && art) {
      const pl = plate(art, 232, 330, 250);
      c.save();
      dropShadow(c, s, 36, 14);
      fillPlate(c, pl, art.disc);
      c.restore();
      fillPlate(c, pl, ground(c, art, pl.logo.y, pl.logo.h));
      rimPlate(c, pl, brass(c, -pl.hw, -pl.hh, pl.hw, pl.hh, pal), 11);
      rimPlate(c, pl, rgba(metalOf(pal), 0.75), 2.5, 19);
      plateLogo(c, art, pl);
    } else {
      c.save();
      dropShadow(c, s, 36, 14);
      c.beginPath();
      c.arc(0, 0, 232, 0, TAU);
      c.fillStyle = "#ece4d2";
      c.fill();
      c.restore();
      c.save();
      c.beginPath();
      c.arc(0, 0, 232, 0, TAU);
      c.clip();
      c.drawImage(marble("t:ivory-centre", 480, 480, "#ece4d2", "#968d72", 15), -240, -240, 480, 480);
      c.restore();
      c.beginPath();
      c.arc(0, 0, 232, 0, TAU);
      stroke(c, brass(c, -232, -232, 232, 232, pal), 10);
      c.stroke();
      drawYear(env, 0, 0, 180, { color: "#123a2b", warm: "#0a2a1e", alpha: appear(ft, 2.4, 3.3), carve: true });
    }
    c.restore();
  },
};
