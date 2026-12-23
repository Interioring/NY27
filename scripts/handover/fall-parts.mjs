// What fall.mjs does to each pose on a core of its own, four steps with a file or two between them. Not run by itself.
//
//   cover      how much of every pixel the linen covers while the shutter is open, worked out from its points
//              themselves, so without any grain; and the guides the denoiser needs, just as clean
//   takeApart  the picture rendered with the linen, taken apart into the linen's own colour and the light and
//              shade it throws on everything else
//   steady     that colour, followed along the threads through the poses before and after, so its grain doesn't boil
//   cell       put together again over the film's own room: the colour to lay over it, and how much of it
//
// Everything is on the same grid: the box fall.mjs renders, `w` × `h` pixels. Colours are 0 to 255 once developed.
import { GRADE, develop, inFrame, keep, poseOf, read, smooth } from "./kit.mjs";

const EYE = { x: 540, y: 517, focus: 1085.6, z: 4.6 };

/** The two ends of the shutter's moment. */
function endsOf(cloth, pose) {
  const bytes = poseOf(cloth, pose);
  const all = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
  return [all.subarray(0, all.length / 2), all.subarray(all.length / 2)];
}

/** The cloth's own direction at every point. */
function directionsOf(P, W, H) {
  const out = new Float32Array(P.length);
  for (let j = 0, q = 0; j < H; j++)
    for (let i = 0; i < W; i++, q++) {
      const [l, r] = [(i > 0 ? q - 1 : q) * 3, (i < W - 1 ? q + 1 : q) * 3];
      const [u, d] = [(j > 0 ? q - W : q) * 3, (j < H - 1 ? q + W : q) * 3];
      const [ax, ay, az] = [P[r] - P[l], P[r + 1] - P[l + 1], P[r + 2] - P[l + 2]];
      const [bx, by, bz] = [P[d] - P[u], P[d + 1] - P[u + 1], P[d + 2] - P[u + 2]];
      const [a, b, c] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      const m = 1 / (Math.hypot(a, b, c) + 1e-12);
      out[q * 3] = a * m;
      out[q * 3 + 1] = b * m;
      out[q * 3 + 2] = c * m;
    }
  return out;
}

/** Where its points are in the picture, in pixels (jx, jy into them), and how near: 1 / metres. */
function onPicture(points, view, scale, jx, jy) {
  const N = points.length / 3;
  const [X, Y, R] = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
  for (let i = 0; i < N; i++) {
    const [x, y, far] = inFrame(points[i * 3], points[i * 3 + 1], points[i * 3 + 2]);
    X[i] = (x - view[0]) * scale - jx;
    Y[i] = (y - view[1]) * scale - jy;
    R[i] = 1 / far;
  }
  return { X, Y, R };
}

/**
 * Draws the cloth's squares, two triangles each. `hit` gets every pixel's nearest point: the pixel, three points of
 * the cloth, and the share of each. Gives how near it is (1 / metres), 0 where there is none.
 */
function draw({ X, Y, R }, W, H, w, h, hit) {
  const Z = new Float32Array(w * h);
  const triangle = (a, b, c) => {
    const x0 = X[a];
    const y0 = Y[a];
    const x1 = X[b];
    const y1 = Y[b];
    const x2 = X[c];
    const y2 = Y[c];
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 1e-9) return;
    const left = Math.max(0, Math.ceil(Math.min(x0, x1, x2)));
    const right = Math.min(w - 1, Math.floor(Math.max(x0, x1, x2)));
    const top = Math.max(0, Math.ceil(Math.min(y0, y1, y2)));
    const under = Math.min(h - 1, Math.floor(Math.max(y0, y1, y2)));
    for (let y = top; y <= under; y++)
      for (let x = left; x <= right; x++) {
        const wb = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / area;
        const wc = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / area;
        const wa = 1 - wb - wc;
        if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) continue;
        const near = wa * R[a] + wb * R[b] + wc * R[c];
        const q = y * w + x;
        if (near <= Z[q]) continue;
        Z[q] = near;
        hit(q, a, b, c, wa, wb, wc);
      }
  };
  for (let j = 0; j < H - 1; j++)
    for (let i = 0; i < W - 1; i++) {
      const p = j * W + i;
      triangle(p, p + 1, p + W);
      triangle(p + 1, p + W + 1, p + W);
    }
  return Z;
}

/** 128 moments of the open shutter, the squares of the cloth drawn into each, behind the sofa, the lamp and the leaf where they stand in front. */
export function cover({ pose, cloth, view, w, h, colour, moments = 128 }) {
  const { W, H } = cloth;
  const ends = endsOf(cloth, pose);
  const n = w * h;

  // the room's own depth, metres along the ray: at an outline a pixel holds two, and how much of it is the nearer one
  const depth = read("dark-depth.f32");
  const [near, far, share] = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  const at = (x, y) => Math.fround(depth[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 3] * 6);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let [least, most] = [9, 0];
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const v = at(x + i, y + j);
          least = Math.min(least, v);
          most = Math.max(most, v);
        }
      const q = y * w + x;
      const edge = most - least >= 0.08;
      near[q] = edge ? least : at(x, y);
      far[q] = edge ? most : at(x, y);
      share[q] = edge ? (most - at(x, y)) / (most - least) : 1;
    }

  const directions = ends.map((P) => directionsOf(P, W, H));
  const covered = new Float32Array(n);
  const facing = new Float32Array(n * 3);
  const away = new Float32Array(n);
  const scale = w / view[2];
  const between = ([a, b], t) => a.map((v, i) => v * (1 - t) + b[i] * t);
  const seen = new Float32Array(n * 3);
  for (let m = 0; m < moments; m++) {
    const t = (m + 0.5) / moments;
    // a different point inside the pixels, and a different one of the two depths, each time
    const [jx, jy, pick] = [(m * 0.7548776662 + 0.31) % 1, (m * 0.569840291 + 0.77) % 1, (m * 0.6180339887 + 0.5) % 1];
    const now = between(directions, t);
    const nearest = draw(onPicture(between(ends, t), view, scale, jx, jy), W, H, w, h, (q, a, b, c, wa, wb, wc) => {
      for (let e = 0; e < 3; e++) seen[q * 3 + e] = wa * now[a * 3 + e] + wb * now[b * 3 + e] + wc * now[c * 3 + e];
    });
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const q = y * w + x;
        if (!nearest[q]) continue;
        const fy = (y + jy) / scale + view[1];
        const [ax, ay] = [((x + jx) / scale + view[0] - EYE.x) / EYE.focus, (EYE.y - fy) / EYE.focus];
        const long = Math.sqrt(1 + ax * ax + ay * ay);
        const linen = long / nearest[q];
        const room = pick < share[q] ? near[q] : far[q];
        // it lies on the wall and the figures, so only what stands clear of the wall can hide it
        const wall = EYE.z - room / long;
        if (!(wall < 0.13 || (wall < 0.22 && fy < 580) || linen < room + 0.004)) continue;
        covered[q] += 1 / moments;
        away[q] += linen / 6 / moments;
        const [a, b, c] = [seen[q * 3], seen[q * 3 + 1], seen[q * 3 + 2]];
        const side = (a * ax + b * ay - c > 0 ? -1 : 1) / (Math.hypot(a, b, c) || 1);
        [a, b, c].forEach((v, e) => (facing[q * 3 + e] += (v * side * 0.5 + 0.5) / moments));
      }
  }
  keep(`cover-${pose}.f32`, covered);

  const [albedo, normal] = [read("dark-albedo.f32"), read("dark-normal.f32")];
  const guide = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const c = covered[i];
    for (let q = 0; q < 3; q++) {
      albedo[i * 3 + q] = c * colour[q] + (1 - c) * albedo[i * 3 + q];
      normal[i * 3 + q] = facing[i * 3 + q] + (1 - c) * normal[i * 3 + q];
    }
    guide[i * 3] = away[i] + (1 - c) * depth[i * 3];
    guide[i * 3 + 1] = (c * 22) / 32 + (1 - c) * depth[i * 3 + 1];
    guide[i * 3 + 2] = c;
  }
  keep(`with-${pose}-albedo.f32`, albedo);
  keep(`with-${pose}-normal.f32`, normal);
  keep(`with-${pose}-depth.f32`, guide);
}

const level = (image, i) => image[i * 3] * 0.3 + image[i * 3 + 1] * 0.59 + image[i * 3 + 2] * 0.11;

/** c × L + (1 - c) × S × f is the picture, where c is how much the linen covers, L its colour, S the room without it, and f what this finds: how much lighter or darker the linen makes the room there. */
export function takeApart({ pose, w, h, scale, around, halo }) {
  const n = w * h;
  const cover = read(`cover-${pose}.f32`);
  const K = [0.375, 0.25, 0.0625];
  /** Soft blurs, each twice as wide as the one before; with `room` they stop where the room without the linen has an edge. */
  const softer = (image, channels, passes, { from = 0, room } = {}) => {
    for (let pass = from; pass < from + passes; pass++) {
      const step = 1 << pass;
      const out = new Float32Array(image.length);
      const v = new Float64Array(channels);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const a = y * w + x;
          let sum = 0;
          v.fill(0);
          for (let j = -2; j <= 2; j++) {
            const yy = y + j * step;
            if (yy < 0 || yy >= h) continue;
            for (let i = -2; i <= 2; i++) {
              const xx = x + i * step;
              if (xx < 0 || xx >= w) continue;
              const b = yy * w + xx;
              let k = K[Math.abs(i)] * K[Math.abs(j)];
              if (room) {
                const { far, colour, strict } = room;
                k *= Math.exp(
                  -Math.abs(far[a] - far[b]) * (60 / step) -
                    strict * ((colour[a * 3] - colour[b * 3]) ** 2 + (colour[a * 3 + 1] - colour[b * 3 + 1]) ** 2 + (colour[a * 3 + 2] - colour[b * 3 + 2]) ** 2),
                );
              }
              sum += k;
              for (let q = 0; q < channels; q++) v[q] += image[b * channels + q] * k;
            }
          }
          for (let q = 0; q < channels; q++) out[a * channels + q] = v[q] / sum;
        }
      image = out;
    }
    return image;
  };

  // both pictures developed inside the rest of the lit room, so the light that spreads in the lens is right up to their edges
  const [W, H, left, top] = around;
  const rest = read("around.f32");
  const developed = (name) => {
    const image = read(`${name}.dn`);
    const whole = new Float32Array(W * H * 3);
    for (let i = 0; i < whole.length; i++) whole[i] = rest[i] + rest[whole.length + i] * halo;
    for (let y = 0; y < h; y++) for (let x = 0; x < w * 3; x++) whole[((y + top) * W + left) * 3 + x] = image[y * w * 3 + x] * GRADE.ex;
    const out = develop(whole, W, H, scale);
    const box = new Float32Array(n * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w * 3; x++) box[y * w * 3 + x] = out[((y + top) * W + left) * 3 + x];
    return box;
  };
  const [linen, room] = [developed(`with-${pose}-all`), developed(`without-${pose}-all`)];

  // light and shade, from means over the pixels the linen leaves clear, so that grain is not taken for light
  const far = read("dark-depth.f32")
    .filter((_, i) => i % 3 === 0)
    .map((v) => v * 6);
  const colour = read("dark-albedo.f32");
  const pair = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const clear = 1 - smooth(0, 0.03, cover[i]);
    for (let q = 0; q < 3; q++) {
      pair[i * 6 + q] = (linen[i * 3 + q] + 3) * clear;
      pair[i * 6 + 3 + q] = (room[i * 3 + q] + 3) * clear;
    }
  }
  const close = softer(pair, 6, 3, { room: { far, colour, strict: 30 } });
  const wide = softer(close, 6, 3, { from: 3, room: { far, colour, strict: 4 } });
  const shade = new Float32Array(n * 3);
  for (let i = 0; i < n; i++)
    for (let q = 0; q < 3; q++) {
      const [a, b] = [close[i * 6 + q] + 0.03 * wide[i * 6 + q] + 1e-4, close[i * 6 + 3 + q] + 0.03 * wide[i * 6 + 3 + q] + 1e-4];
      shade[i * 3 + q] = Math.min(1.7, Math.max(0.12, a / b));
    }

  // the linen's own colour: the picture where it is whole; in its blurred rim, what is left once the room behind is taken away, from means again
  const rim = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const c = cover[i];
    for (let q = 0; q < 3; q++) rim[i * 4 + q] = c ** 3 * (linen[i * 3 + q] - (1 - c) * room[i * 3 + q] * shade[i * 3 + q]);
    rim[i * 4 + 3] = c ** 4;
  }
  const tight = softer(rim, 4, 2);
  const loose = softer(tight, 4, 3, { from: 2 });
  const own = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const whole = smooth(0.86, 0.995, cover[i]);
    for (let q = 0; q < 3; q++) {
      const mean = Math.min(255, Math.max(0, (tight[i * 4 + q] + 0.05 * loose[i * 4 + q]) / (tight[i * 4 + 3] + 0.05 * loose[i * 4 + 3] + 1e-9)));
      own[i * 3 + q] = mean + (linen[i * 3 + q] - mean) * whole;
    }
  }
  // stray specks in it: a pixel far from the middle of its 25 neighbours takes theirs
  const before = Float32Array.from(own);
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const at = y * w + x;
      if (cover[at] < 0.5) continue;
      const round = [];
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (cover[at + j * w + i] > 0.4) round.push(at + j * w + i);
      if (round.length < 12) continue;
      round.sort((a, b) => level(before, a) - level(before, b));
      const [low, middle, high] = [round.length >> 2, round.length >> 1, (round.length * 3) >> 2].map((k) => level(before, round[k]));
      if (Math.abs(level(before, at) - middle) <= 4 + 0.6 * (high - low)) continue;
      const some = round.slice(round.length >> 2, round.length - (round.length >> 2));
      for (let q = 0; q < 3; q++) own[at * 3 + q] = some.reduce((sum, i) => sum + before[i * 3 + q], 0) / some.length;
    }
  keep(`own-${pose}.f32`, own);
  keep(`shade-${pose}.f32`, shade);
}

/** One spot of this cloth (the bowl of the old 6: point 212 of row 92) crinkles finer than the picture and glitters as it falls. */
const GLITTER = { i: 212, j: 92, from: 4 };

/**
 * Every pixel of a pose is a known point of the cloth. Where the same point is seen in the two poses before and the two
 * after, turned the same way and about as bright, their colours are averaged: the grain left by the tracer neither boils
 * nor shows, and folds and the edges of the light stay where they are. Crinkles too small for the picture are smoothed.
 */
export function steady({ pose, poses, cloth, view, w, h, scale }) {
  const { W, H } = cloth;
  const n = w * h;
  /** How bright the linen is round each pixel, 7 pixels wide, twice. */
  const softLevel = (own, cover) => {
    const [bright, known] = [(i) => (cover[i] > 0.6 ? level(own, i) : 0), (i) => (cover[i] > 0.6 ? 1 : 0)].map((value) => {
      let image = Float32Array.from({ length: n }, (_, i) => value(i));
      for (let pass = 0; pass < 2; pass++)
        for (const [count, others, step, other] of [
          [w, h, 1, w],
          [h, w, w, 1],
        ]) {
          const out = new Float32Array(n);
          for (let e = 0; e < others; e++)
            for (let i = 0; i < count; i++)
              for (let k = Math.max(0, i - 3); k <= Math.min(count - 1, i + 3); k++) out[i * step + e * other] += image[k * step + e * other];
          image = out;
        }
      return image;
    });
    return bright.map((v, i) => (known[i] > 1e-3 ? v / known[i] : 0));
  };
  /** A pose in the middle of the shutter's moment: its points in the picture, and which point of the cloth each pixel shows. */
  const lookAt = (k) => {
    const [a, b] = endsOf(cloth, k);
    const points = a.map((v, i) => (v + b[i]) / 2);
    const on = onPicture(points, view, scale, 0.5, 0.5);
    const threads = new Float32Array(n * 2).fill(-1);
    const near = draw(on, W, H, w, h, (q, a, b, c, wa, wb, wc) => {
      threads[q * 2] = wa * (a % W) + wb * (b % W) + wc * (c % W);
      threads[q * 2 + 1] = wa * Math.floor(a / W) + wb * Math.floor(b / W) + wc * Math.floor(c / W);
    });
    const own = read(`own-${k}.f32`);
    const cover = read(`cover-${k}.f32`);
    return { ...on, turned: directionsOf(points, W, H), threads, near, own, cover, soft: softLevel(own, cover) };
  };
  /** The value of a grid (the cloth's points, or a picture's pixels) between four of its places. */
  const between = (grid, wide, x, y, channels = 1, q = 0) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const at = (j * wide + i) * channels + q;
    const row = (o) => grid[o] * (1 - x + i) + grid[o + channels] * (x - i);
    return row(at) * (1 - y + j) + row(at + wide * channels) * (y - j);
  };

  const here = lookAt(pose);
  const sum = Float32Array.from(here.own);
  const weights = new Float32Array(n).fill(1);
  for (const other of poses) {
    const apart = Math.abs(other - pose);
    if (apart === 0 || apart > 2) continue;
    const there = lookAt(other);
    for (let o = 0; o < n; o++) {
      if (here.cover[o] < 0.3 || here.threads[o * 2] < 0) continue;
      const u = Math.min(W - 1.001, here.threads[o * 2]);
      const v = Math.min(H - 1.001, Math.max(0, here.threads[o * 2 + 1]));
      const x = between(there.X, W, u, v);
      const y = between(there.Y, W, u, v);
      if (x < 1 || y < 1 || x > w - 2 || y > h - 2) continue;
      const p = Math.floor(y) * w + Math.floor(x);
      if (Math.min(there.cover[p], there.cover[p + 1], there.cover[p + w], there.cover[p + w + 1]) < 0.9) continue;
      // hidden there by another fold
      if (there.near[Math.round(y) * w + Math.round(x)] - between(there.R, W, u, v) > 0.0022) continue;
      let turn = 0;
      for (let q = 0; q < 3; q++) turn += (between(here.turned, W, u, v, 3, q) - between(there.turned, W, u, v, 3, q)) ** 2;
      const brighter = between(there.soft, w, x, y) - here.soft[o];
      const m = (apart === 1 ? 0.8 : 0.45) * Math.exp(-turn * 6 - (brighter / 15) ** 2);
      if (m < 0.01) continue;
      weights[o] += m;
      for (let q = 0; q < 3; q++) sum[o * 3 + q] += m * between(there.own, w, x, y, 3, q);
    }
  }
  const out = sum.map((v, i) => v / weights[Math.floor(i / 3)]);

  /** Takes `much` of a pixel's own colour for the mean of the linen `r` pixels round it. */
  const calm = (r, wide, much) => {
    const before = Float32Array.from(out);
    for (let y = r; y < h - r; y++)
      for (let x = r; x < w - r; x++) {
        const o = y * w + x;
        const t = here.threads[o * 2] < 0 ? 0 : much(o) * smooth(0.5, 0.9, here.cover[o]);
        if (!(t > 0)) continue;
        const mean = [0, 0, 0];
        let all = 0;
        for (let j = -r; j <= r; j++)
          for (let i = -r; i <= r; i++) {
            const e = o + j * w + i;
            if (here.cover[e] <= 0.8) continue;
            const m = Math.exp(-(i * i + j * j) / wide);
            all += m;
            for (let q = 0; q < 3; q++) mean[q] += before[e * 3 + q] * m;
          }
        if (all > 1) for (let q = 0; q < 3; q++) out[o * 3 + q] += (mean[q] / all - before[o * 3 + q]) * t;
      }
  };
  // where the cloth turns to and fro within a few pixels
  calm(5, 14, (o) => {
    const turn = [0, 0, 0];
    let count = 0;
    for (let j = -3; j <= 3; j++)
      for (let i = -3; i <= 3; i++) {
        const e = o + j * w + i;
        if (here.threads[e * 2] < 0) continue;
        const p = Math.round(here.threads[e * 2 + 1]) * W + Math.round(here.threads[e * 2]);
        for (let q = 0; q < 3; q++) turn[q] += here.turned[p * 3 + q];
        count++;
      }
    return smooth(0.12, 0.3, 1 - Math.hypot(...turn) / Math.max(1, count));
  });
  if (pose >= GLITTER.from)
    calm(10, 40, (o) => {
      const far = Math.hypot(here.threads[o * 2] - GLITTER.i, (here.threads[o * 2 + 1] - GLITTER.j) * 0.75);
      return (pose === GLITTER.from ? 0.5 : 1) * (1 - smooth(11, 20, far));
    });
  keep(`steady-${pose}.f32`, out);
}

/** An image of `channels` a pixel at another size: means under a tent. */
export function resized(image, channels, [w0, h0], [w1, h1]) {
  const run = (from, a0, a1, others, index) => {
    const out = new Float32Array((from.length / a0) * a1);
    const k = a0 / a1;
    const r = Math.max(1, k);
    for (let i = 0; i < a1; i++) {
      const x = (i + 0.5) * k - 0.5;
      const near = [];
      for (let j = Math.ceil(x - r); j <= x + r; j++) if (1 - Math.abs(j - x) / r > 0) near.push([Math.min(a0 - 1, Math.max(0, j)), 1 - Math.abs(j - x) / r]);
      const sum = near.reduce((s, [, v]) => s + v, 0);
      for (let e = 0; e < others; e++)
        for (let q = 0; q < channels; q++) {
          let v = 0;
          for (const [j, m] of near) v += from[index(j, e, a0) * channels + q] * m;
          out[index(i, e, a1) * channels + q] = v / sum;
        }
    }
    return out;
  };
  return run(
    run(image, w0, w1, h0, (i, e, a) => e * a + i),
    h0,
    h1,
    w1,
    (i, e) => i * w1 + e,
  );
}

/**
 * What has to lie over the film's own picture S so that it becomes the one with the linen: outside the linen as thin
 * as it can be, clear where the linen changes nothing. The film's own picture comes in files: `lit`, the room with every
 * light on and the linen on the wall; `year`, the year laid over it, and `halo`, the glow to add, `glow` of it by now.
 * Pose 0 is `lit` itself, seen over the year. `from`: the first row rendered for this pose.
 */
export function cell({ pose, view, w, h, scale, size: [cw, ch], glow, from }) {
  const n = w * h;
  const cover = read(`cover-${pose}.f32`);
  const lit = read("lit.f32");
  const halo = read("halo.f32");
  const there = read("there.f32"); // how much of the year's own picture lies over the room, 0 to 1
  const film = read("year.f32").map((v, i) => Math.min(255, v + halo[i] * glow));

  let own = lit;
  let shade;
  if (pose) {
    own = read(`steady-${pose}.f32`);
    shade = read(`shade-${pose}.f32`);
  } else {
    // the shade the hanging linen throws on the wood beside it: from the film's two pictures
    shade = new Float32Array(n * 3);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const at = y * w + x;
        const sums = [0, 0, 0, 0, 0, 0];
        if (cover[at] <= 0.98)
          for (let j = Math.max(0, y - 5); j <= Math.min(h - 1, y + 5); j++)
            for (let i = Math.max(0, x - 5); i <= Math.min(w - 1, x + 5); i++) {
              const o = j * w + i;
              if (cover[o] >= 0.02) continue;
              for (let q = 0; q < 3; q++) {
                sums[q] += lit[o * 3 + q] + 3;
                sums[q + 3] += film[o * 3 + q] + 3;
              }
            }
        for (let q = 0; q < 3; q++) shade[at * 3 + q] = (sums[q] + 1) / (sums[q + 3] + 1);
      }
  }

  const wanted = new Float32Array(n * 3);
  const need = new Float32Array(n);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const [fx, fy] = [view[0] + (x + 0.5) / scale, view[1] + (y + 0.5) / scale];
      // light and shade only where the year's picture lies, softly up to its edges and to where rendering began
      let may = there[i] * smooth(172, 186, fx) * (1 - smooth(892, 906, fx)) * (1 - smooth(686, 700, fy));
      if (from > 0) may *= smooth(from, from + 24, y);
      const c = cover[i];
      for (let q = 0; q < 3; q++) {
        const o = i * 3 + q;
        const by = shade[o] - 1;
        const room = Math.min(255, film[o] * (1 + Math.sign(by) * Math.max(0, Math.abs(by) - 0.045) * 1.045 * may));
        wanted[o] = c * own[o] + (1 - c) * room;
        need[i] = Math.max(need[i], room < film[o] ? 1 - room / Math.max(1, film[o]) : (room - film[o]) / Math.max(1, 255 - film[o]));
      }
    }

  // at the size of the cells: how much has to be covered, a little wider and softer than what needs it
  const small = (image, channels) => resized(image, channels, [w, h], [cw, ch]);
  const [to, under, linen] = [small(wanted, 3), small(film, 3), small(cover, 1)];
  const lines = (out, make) => {
    for (const [count, others, step, other] of [
      [cw, ch, 1, cw],
      [ch, cw, cw, 1],
    ]) {
      const from = out;
      out = new Float32Array(from.length);
      for (let e = 0; e < others; e++)
        make(
          (i) => from[Math.min(count - 1, Math.max(0, i)) * step + e * other],
          (i, v) => (out[i * step + e * other] = v),
          count,
        );
    }
    return out;
  };
  const grown = lines(small(need, 1), (get, set, count) => {
    for (let i = 0; i < count; i++) set(i, Math.max(get(i - 2), get(i - 1), get(i), get(i + 1), get(i + 2)));
  });
  const mean = (get, set, count) => {
    for (let i = 0; i < count; i++) set(i, (get(i - 2) + get(i - 1) + get(i) + get(i + 1) + get(i + 2)) / 5);
  };
  const thin = lines(lines(grown, mean), mean);

  const out = Buffer.alloc(cw * ch * 4);
  for (let y = 0; y < ch; y++)
    for (let x = 0; x < cw; x++) {
      const i = y * cw + x;
      const border = smooth(1, 12, Math.min(x, cw - 1 - x) + 0.5) * smooth(1, 12, Math.min(y, ch - 1 - y) + 0.5);
      const a = Math.max(0, 1 - (1 - linen[i]) * (1 - Math.min(1, thin[i])) - 6 / 255) * (255 / 249);
      const alpha = Math.round(a * border * 255) / 255;
      for (let q = 0; q < 3; q++)
        out[i * 4 + q] = Math.round(
          alpha > 0 ? Math.min(255, Math.max(0, under[i * 3 + q] + (to[i * 3 + q] - under[i * 3 + q]) / Math.max(alpha / border, 1e-3))) : under[i * 3 + q],
        );
      out[i * 4 + 3] = Math.round(alpha * 255);
    }
  keep(`cell-${pose}.f32`, Float32Array.from(out));
}
