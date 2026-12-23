// The linen over the year, moved as cloth: at midnight it is let go, the left corner first, slides over the
// brass figures and falls behind the sofa, 0.7 seconds in 22 poses. Not run by itself: fall.mjs asks for it.
// It takes one core about half a minute, and is kept (cloth/ in the work folder) until this file or the room changes.
//
// It starts from exactly the shape scene.glsl hangs it in (`hung` there), so the first pose is the picture on
// the wall. The cloth is a grid of points held together by lengths: along the threads, across a square, and over
// two and six squares, which keeps it from folding too small. As it falls the six on the wall turns into the
// seven: the figures it may touch change while it covers them. Metres and seconds; x to the right, y up, z out
// of the wall, as in the scene.
import { SCENE, keepCloth } from "./kit.mjs";
import { hanging } from "./trace.mjs";

const W = 241;
const H = 147;
const N = W * H;
const LASTS = 0.7;
/** The poses are a 30-frames-a-second video's own frames, each blurred over this many seconds. */
const POSES = 22;
const SHUTTER = 0.025;
/** One small step. */
const DT = 1 / 1500;

const FALL = {
  /** Heavier than real cloth, and a little ahead of the clock: at midnight it has to be gone. */
  gravity: 17,
  pace: 1.08,
  /** The air: against the face of the cloth, and all round. */
  drag: 0.7,
  damp: 0.15,
  /** How easily it gives across a square, and over two and six squares. */
  shear: 0.2,
  bend: 0.3,
  /** The top hem is let go from left to right within this many seconds, slowly at first. */
  letGo: 0.15,
  letGoPower: 1.8,
  /** The hand throws the hem forward (metres a second), as far down as this; the air behind lifts the sheet a little, unevenly. */
  flick: 2.4,
  flickDeep: 0.13,
  puff: 0.15,
  uneven: 0.8,
  seed: 11,
  /** How much it rubs on the wall, and how far it may stand out where the sofa's back begins, and above that. */
  rub: 0.03,
  gap: 0.142,
  open: 0.75,
  /** Off the figures it forgets them: its lengths go this far back to a flat sheet's. */
  relax: 0.6,
  /** From this second on it falls a little faster, so that its last hem is gone behind the sofa too. */
  gone: 0.48125,
  faster: 13.795,
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const smooth = (a, b, x) => ease(clamp((x - a) / (b - a)));

/** Soft noise over a plane, -1 to 1. */
function noise(x, y) {
  const at = (a, b) => {
    const v = Math.sin((a + b * 57.31) * 127.1 + 11.3) * 43758.5453;
    return v - Math.floor(v);
  };
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = ease(x - i);
  const v = ease(y - j);
  return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v) * 2 - 1;
}

/** Between the four nearest numbers of a grid, `w` to a row. */
const between = (grid, w, gx, gy) => {
  const a = gx | 0;
  const b = gy | 0;
  const u = gx - a;
  const q = b * w + a;
  return lerp(lerp(grid[q], grid[q + 1], u), lerp(grid[q + w], grid[q + w + 1], u), gy - b);
};
/** How far out from the wall the hanging linen is (hanging() in trace.mjs). */
const heightAt = (linen, x, y) => between(linen, 1153, clamp((x + 1.45) / 0.0025, 0, 1151.999), clamp((y - 0.7) / 0.0025, 0, 719.999));
/** How far a place on the wall is from the figures of a year; less than 0 on them. */
const figuresAt = (year, x, y) =>
  between(year, 1160, clamp((x / 2.9 + 0.5) * 1160 - 0.5, 0, 1158.99), clamp(((y - 1.39) / 0.9 + 0.5) * 360 - 0.5, 0, 358.99)) +
  0.45 * Math.hypot(Math.max(0, Math.abs(x) - 1.44), Math.max(0, Math.abs(y - 1.39) - 0.44));

/** The fall, from the shape the linen hangs in: { W, H, s, poses, points } for keepCloth. */
function fall(start) {
  const o = FALL;
  const make = () => new Float64Array(N);
  const [x, y, z, px, py, pz, vx, vy, vz, nx, ny, nz] = Array.from({ length: 12 }, make);
  for (let j = 0, q = 0; j < H; j++)
    for (let i = 0; i < W; i++, q++) {
      // the sheet's edges on the wall are a little wavy, as in the scene
      const u = -1 + (2 * i) / (W - 1);
      const v = 1 - (2 * j) / (H - 1);
      let a = u * 1.385 - 0.01;
      let b = 1.6 + v * 0.845;
      for (let k = 0; k < 8; k++) {
        a = -0.01 + u * (1.385 + 0.008 * Math.sin(b * 7));
        b = 1.6 + v * (0.845 + 0.012 * Math.sin(a * 17));
      }
      x[q] = a;
      y[q] = b;
      z[q] = heightAt(start.linen, a, b) + 0.004;
    }
  const x0 = Float64Array.from(x);
  const y0 = Float64Array.from(y);

  const ties = [];
  const tie = (i, j, k, l, give) => k < W && l < H && ties.push([j * W + i, l * W + k, give]);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      tie(i, j, i + 1, j, 0);
      tie(i, j, i, j + 1, 0);
    }
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      if (i + 1 < W && j + 1 < H) {
        tie(i, j, i + 1, j + 1, o.shear);
        ties.push([j * W + i + 1, (j + 1) * W + i, o.shear]);
      }
      tie(i, j, i + 2, j, o.bend);
      tie(i, j, i, j + 2, o.bend);
      if (i % 2 === 0 && j % 2 === 0) {
        tie(i, j, i + 6, j, o.bend);
        tie(i, j, i, j + 6, o.bend);
      }
    }
  const n = ties.length;
  const A = Int32Array.from(ties, (t) => t[0]);
  const B = Int32Array.from(ties, (t) => t[1]);
  const give = Float64Array.from(ties, (t) => t[2]);
  const hung = Float64Array.from(ties, ([a, b]) => Math.hypot(x[a] - x[b], y[a] - y[b], z[a] - z[b]));
  const flat = Float64Array.from(ties, ([a, b]) => Math.hypot(x[a] - x[b], y[a] - y[b]));
  const L = Float64Array.from(hung);

  // the hem, two rows of points, is held until its moment
  const free = make().fill(1);
  const letGo = Float64Array.from({ length: W }, (_, i) => o.letGo * Math.pow(clamp((x0[i] + 1.395) / 2.77), o.letGoPower));
  free.fill(0, 0, 2 * W);

  // every pose is written down at the two ends of its shutter's moment
  const points = new Float32Array(POSES * 2 * N * 3);
  const moments = Array.from({ length: POSES }, (_, k) => {
    const at = ((LASTS * k) / (POSES - 1)) * o.pace;
    const half = (SHUTTER * o.pace) / 2;
    return [
      [Math.max(0, at - half), k * 2],
      [k ? at + half : 0, k * 2 + 1],
    ];
  })
    .flat()
    .sort((p, q) => p[0] - q[0]);
  let t = 0;
  let written = 0;
  /** Each point goes part of the way to the middle of its neighbours (along a hem, only of the hem's), so no zigzag of the grid shows. */
  const calmer = (from, by) => {
    const to = make();
    for (let j = 0, q = 0; j < H; j++)
      for (let i = 0; i < W; i++, q++) {
        const side = i === 0 || i === W - 1;
        const hem = j === 0 || j === H - 1;
        let sum = 0;
        let c = 0;
        if (!side || hem) {
          if (i > 0) ((sum += from[q - 1]), c++);
          if (i < W - 1) ((sum += from[q + 1]), c++);
        }
        if (!hem || side) {
          if (j > 0) ((sum += from[q - W]), c++);
          if (j < H - 1) ((sum += from[q + W]), c++);
        }
        to[q] = side && hem ? from[q] : from[q] + by * (sum / c - from[q]);
      }
    return to;
  };
  const write = () => {
    for (; written < moments.length && moments[written][0] <= t + DT / 2; written++) {
      const by = 0.5 * smooth(0, 0.1, t);
      let pose = [x, y, z].map((from) => Float64Array.from(from));
      if (by > 0) for (let r = 0; r < 3; r++) pose = pose.map((from) => calmer(from, by));
      const [X, Y, Z] = pose;
      // …and still doesn't cut through the figures
      if (t > 0.14)
        for (let q = 0; q < N; q++)
          if (Y[q] > 0.94 && Y[q] < 1.85 && Z[q] < 0.2) Z[q] = Math.max(Z[q], lerp(0.036, 0.18, ease(clamp(1 - (figuresAt(start[2027], X[q], Y[q]) - 0.014) / 0.05))));
      const at = moments[written][1] * N * 3;
      for (let q = 0; q < N; q++) points.set([X[q], Y[q], Z[q]], at + q * 3);
    }
  };

  write();
  for (let s = 0; written < moments.length; s++) {
    // which way the cloth faces, for the air
    if (s % 3 === 0)
      for (let j = 0, q = 0; j < H; j++)
        for (let i = 0; i < W; i++, q++) {
          const l = i > 0 ? q - 1 : q;
          const r = i < W - 1 ? q + 1 : q;
          const u = j > 0 ? q - W : q;
          const d = j < H - 1 ? q + W : q;
          const [ax, ay, az] = [x[r] - x[l], y[r] - y[l], z[r] - z[l]];
          const [bx, by, bz] = [x[d] - x[u], y[d] - y[u], z[d] - z[u]];
          const a = ay * bz - az * by;
          const b = az * bx - ax * bz;
          const c = ax * by - ay * bx;
          const m = 1 / (Math.sqrt(a * a + b * b + c * c) + 1e-12);
          nx[q] = a * m;
          ny[q] = b * m;
          nz[q] = c * m;
        }
    for (let i = 0; i < W; i++) if (t >= letGo[i]) free[i] = free[W + i] = 1;

    const slow = 1 - o.damp * DT;
    for (let j = 0, q = 0; j < H; j++)
      for (let i = 0; i < W; i++, q++) {
        px[q] = x[q];
        py[q] = y[q];
        pz[q] = z[q];
        if (free[q] === 0) continue;
        vy[q] -= o.gravity * DT;
        const vn = vx[q] * nx[q] + vy[q] * ny[q] + vz[q] * nz[q];
        const a = Math.min(0.4, o.drag * Math.abs(vn) * DT) * vn;
        vx[q] -= a * nx[q];
        vy[q] -= a * ny[q];
        vz[q] -= a * nz[q];
        const since = t - letGo[i];
        if (since >= 0 && since < 0.05)
          vz[q] += (o.flick / 0.05) * DT * Math.exp(-(((2.445 - y0[q]) / o.flickDeep) ** 2)) * (1 + 0.45 * noise(x0[q] * 2.3 + o.seed * 7, 3));
        if (t < 0.12)
          vz[q] += (o.puff / 0.12) * DT * (1 + o.uneven * noise(x0[q] * 1.7 + o.seed * 3, y0[q] * 1.9 + 5) + 0.35 * noise(x0[q] * 4.1, y0[q] * 1.2 + 9 + o.seed));
        vx[q] *= slow;
        vy[q] *= slow;
        vz[q] *= slow;
        x[q] += vx[q] * DT;
        y[q] += vy[q] * DT;
        z[q] += vz[q] * DT;
      }

    // the lengths, one after the other, from the other end each time
    if (s % 8 === 0) {
      const r = o.relax * smooth(0.02, 0.3, t);
      for (let e = 0; e < n; e++) L[e] = hung[e] + (flat[e] - hung[e]) * r;
    }
    for (let e = 0; e < n; e++) {
      const c = s & 1 ? n - 1 - e : e;
      const a = A[c];
      const b = B[c];
      const both = free[a] + free[b];
      if (both === 0) continue;
      const dx = x[b] - x[a];
      const dy = y[b] - y[a];
      const dz = z[b] - z[a];
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-12;
      const k = (l - L[c]) / (l * (both + give[c]));
      const ax = dx * k;
      const ay = dy * k;
      const az = dz * k;
      x[a] += ax * free[a];
      y[a] += ay * free[a];
      z[a] += az * free[a];
      x[b] -= ax * free[b];
      y[b] -= ay * free[b];
      z[b] -= az * free[b];
    }

    // what it touches: the wood, the figures (the seven grows out as the six goes), the back of the sofa
    const seven = smooth(0.02, 0.14, t);
    for (let q = 0; q < N; q++) {
      if (free[q] === 0) continue;
      const [X, Y] = [x[q], y[q]];
      let wall = 0.036;
      if (Y > 0.96 && Y < 1.83 && z[q] < 0.2) {
        const after = ease(clamp(1 - (figuresAt(start[2027], X, Y) + 0.004) / 0.055)) * lerp(X > 0.62 ? 0 : 1, 1, seven);
        const before = seven < 1 ? ease(clamp(1 - (figuresAt(start[2026], X, Y) + 0.004) / 0.055)) * (1 - seven) : 0;
        wall = lerp(wall, 0.176, Math.max(after, before));
      }
      if (z[q] < wall) {
        const deep = Math.min(wall - z[q], 0.012);
        z[q] += deep;
        const k = Math.min(1, (o.rub * deep) / (Math.hypot(x[q] - px[q], y[q] - py[q]) + 1e-9));
        x[q] -= (x[q] - px[q]) * k;
        y[q] -= (y[q] - py[q]) * k;
      }
      if (Y < 1.5) {
        const sofa = Y < 0.8 ? o.gap : o.gap + o.open * (Y - 0.8) + 0.9 * (Y - 0.8) * (Y - 0.8);
        if (z[q] > sofa) z[q] -= Math.min(z[q] - sofa, 0.006 + 0.1 * (z[q] - sofa));
      }
    }

    const inv = 1 / DT;
    for (let q = 0; q < N; q++) {
      vx[q] = (x[q] - px[q]) * inv;
      vy[q] = (y[q] - py[q]) * inv;
      vz[q] = (z[q] - pz[q]) * inv;
      const m = vx[q] ** 2 + vy[q] ** 2 + vz[q] ** 2;
      if (m > 144) {
        const k = 12 / Math.sqrt(m);
        vx[q] *= k;
        vy[q] *= k;
        vz[q] *= k;
      }
    }
    t += DT;
    write();
  }

  for (let k = 0; k < POSES; k++)
    for (const end of [0, 1]) {
      const late = (LASTS * k) / (POSES - 1) + (end - 0.5) * SHUTTER - o.gone;
      if (late > 0) for (let q = 0; q < N; q++) points[(k * 2 + end) * N * 3 + q * 3 + 1] -= o.faster * late * late;
    }
  return { W, H, s: 2.77 / (W - 1), poses: POSES, points };
}

/** The poses, simulated or as they were kept, for the tracer. In pose 0 the linen still hangs; the last ones are behind the sofa. */
export const fallLinen = () => keepCloth("fall", [import.meta.url, new URL("trace.mjs", import.meta.url).href, SCENE], async () => fall(await hanging()));
