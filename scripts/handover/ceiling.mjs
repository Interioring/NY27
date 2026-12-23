// The ceiling of the Handover Day room, made calm. It is one plain colour, so any grain left in it shows, and the
// packing would turn it into blocks: its light is made as smooth as light on a plain ceiling is. The lamps set in
// it keep their edges. In the wide pictures the bare wall beyond the frame, on the right, gets the same. Not run by
// itself: room.mjs does this to every light's picture of the whole room.
//
// The numbers in here (how high the ceiling is, its colour, where its lamps and the uplighter are) are
// scene.glsl's. Who changes them there has to change them here.
import { blur, keep, read, smooth } from "./kit.mjs";

/** How much of each pixel is ceiling, 0 to 1: it looks straight down, and ends where the wall begins (170 in the film's frame). */
export function ceilingOf(normal, [, top], w, h, scale, end = 170) {
  const share = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) if (top + (Math.floor(i / w) + 0.5) / scale < end) share[i] = Math.min(1, Math.max(0, 1 - normal[i * 3 + 1] / 0.5));
  return share;
}

const COLOUR = [0.66, 0.61, 0.54];
/** The uplighter in the corner: where it stands, where it points, the colour of its light. */
const LAMP = [1.7, 0.05, 0.17];
const AIM = [-0.16, 1, -0.05];
const WARM = [1, 0.58, 0.28];
const isLamp = (x, z) => Math.hypot(x - 0.14, z - 1.75) < 0.075 || [-1, 0, 1].some((k) => Math.hypot(x + 0.02 - k * 0.9, z - 0.235) < 0.055);

/** The light on the bare wall beyond the frame, without its last bright specks and as smooth as light is; the plaster keeps its own colour. */
function calmWall(picture, normal, albedo, view, w, h, scale) {
  const isWall = (x, y) => x >= 0 && y >= 0 && x < w && y < h && view[0] + (x + 0.5) / scale > 1100 && normal[(y * w + x) * 3] < 0.02;
  const known = new Float32Array(w * h * 3);
  const light = new Float32Array(w * h * 3);
  const level = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!isWall(x, y)) continue;
      const i = y * w + x;
      known[i * 3] = 1;
      for (let q = 0; q < 3; q++) {
        light[i * 3 + q] = picture[i * 3 + q] / (albedo[i * 3 + q] + 0.02);
        level[i] += light[i * 3 + q];
      }
    }
  const even = Float32Array.from(light);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!known[i * 3]) continue;
      const round = [];
      for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) if (isWall(x + k, y + j)) round.push(level[i + j * w + k]);
      const middle = round.sort((a, b) => a - b)[round.length >> 1];
      if (level[i] > 1.12 * middle) for (let q = 0; q < 3; q++) even[i * 3 + q] = (light[i * 3 + q] * middle) / level[i];
    }
  const [soft, of] = [blur(even, 2, w, h), blur(known, 2, w, h)];
  for (let i = 0; i < w * h; i++) if (known[i * 3]) for (let q = 0; q < 3; q++) picture[i * 3 + q] = (soft[i * 3 + q] / of[i * 3]) * (albedo[i * 3 + q] + 0.02);
}

/** Works on <tag>-g<light>.dn, the light's picture without its grain, and writes it back. */
export function calm({ tag, light, view, w, h, scale, wide = false }) {
  const file = `${tag}-g${light}.dn`;
  const picture = read(file);
  const normal = read(`${tag}-normal.f32`);
  const share = ceilingOf(normal, view, w, h, scale);
  /** The point of the ceiling a pixel looks at, metres: x, z. */
  const pointOf = (i) => {
    const x = view[0] + ((i % w) + 0.5) / scale;
    const y = view[1] + (Math.floor(i / w) + 0.5) / scale;
    const far = 1.42 / ((517 - y) / 1085.6);
    return [(far * (x - 540)) / 1085.6, 4.6 - far];
  };

  // The plant's leaves throw a shapeless shadow on the ceiling, which reads as a stain. So the ceiling alone gets
  // the uplighter's light as it would fall without the plant, and round it what the room throws back.
  if (light === 13) {
    const direct = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (share[i] < 0.02) continue;
      const [x, z] = pointOf(i);
      const [dx, dy, dz] = [LAMP[0] - x, LAMP[1] - 2.62, LAMP[2] - z];
      const square = dx * dx + dy * dy + dz * dz;
      const far = Math.sqrt(square);
      const middle = -(dx * AIM[0] + dy * AIM[1] + dz * AIM[2]) / far / Math.hypot(...AIM);
      direct[i] = ((1.15 * (smooth(0.72, 0.97, middle) + 0.1 * smooth(0.1, 0.7, middle))) / square) * (-dy / far);
    }
    const rest = new Float32Array(w * h * 3);
    const known = new Float32Array(w * h * 3);
    for (let i = 0; i < w * h; i++) {
      if (share[i] <= 0.98) continue;
      known[i * 3] = 1;
      for (let q = 0; q < 3; q++) {
        const lamp = direct[i] * COLOUR[q] * WARM[q];
        const all = picture[i * 3 + q];
        rest[i * 3 + q] = Math.min(0.02, all > 0.8 * lamp ? Math.max(0, all - lamp) : all);
      }
    }
    const r = Math.round(40 * scale);
    const [soft, of] = [blur(rest, r, w, h), blur(known, r, w, h)];
    for (let i = 0; i < w * h; i++)
      if (share[i] >= 0.02)
        for (let q = 0; q < 3; q++)
          picture[i * 3 + q] = picture[i * 3 + q] * (1 - share[i]) + (direct[i] * COLOUR[q] * WARM[q] + soft[i * 3 + q] / Math.max(1e-3, of[i * 3])) * share[i];
  }

  // a wide soft blur of the ceiling alone, but for the lamps in it and a little round them
  const known = new Float32Array(w * h * 3);
  const plain = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    if (share[i] <= 0.985 || isLamp(...pointOf(i))) continue;
    known[i * 3] = 1;
    for (let q = 0; q < 3; q++) plain[i * 3 + q] = picture[i * 3 + q];
  }
  const r = Math.max(1, Math.round(6 * scale));
  const [soft, of] = [blur(plain, r, w, h), blur(known, r, w, h)];
  for (let i = 0; i < w * h; i++) if (known[i * 3]) for (let q = 0; q < 3; q++) picture[i * 3 + q] = soft[i * 3 + q] / of[i * 3];
  if (wide) calmWall(picture, normal, read(`${tag}-albedo.f32`), view, w, h, scale);
  keep(file, picture);
}
