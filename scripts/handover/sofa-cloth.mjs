// The linen over the sofa, moved as cloth: it is dropped over the sofa and comes to rest there, then a hand
// at its front corner draws it off to the right, 1.2 seconds in 37 poses. Not run by itself: sofa.mjs asks for it.
// It takes one core about six minutes, and is kept (cloth/ in the work folder) until this file changes.
//
// The cloth is a grid of points held together by lengths: along the threads, across a square (shear) and over
// two squares (bending). Every small step lets each point fall and brakes it in the air, sets the lengths right
// again, and pushes points out of the sofa, the floor and each other. Nothing is random: the same numbers give
// the same linen, to the last fold. Metres and seconds; x to the right, y up, z out of the wall, as in scene.glsl.
import { keepCloth } from "./kit.mjs";

/** The sheet and how it is laid: its size, how far apart its points are, how stiff it is, and how it is dropped. */
const REST = { wide: 4, long: 2.2, middle: -0.05, s: 0.016, shear: 3, bend: 300, gather: 0.88, press: 40, seed: 33, slip: 0.45, pressed: 1.1, calm: 2.4 };
/** The hand: how much it holds, how far and how evenly it goes, which way, how high it lifts; and the air. */
const PULL = {
  grip: 0.26,
  far: 5.15,
  power: 1.42,
  to: [0.82, 0.57],
  lift: 0.4,
  liftIn: 0.35,
  gather: 0.45,
  slip: 0.22,
  drag: 3,
  damp: 0.6,
  slack: 1.03,
  tug: 0.12,
  top: 0.96,
  topPush: 260,
};
const LASTS = 1.2;
/** One small step, about a thousandth of a second. */
const DT = LASTS / 28 / 44;
const POSES = 37;
/** Steps between two poses; the shutter is open for this many before and after each. */
const STEPS = 34;
const SHUTTER = 9;

const ease = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
const smooth = (a, b, x) => ease((x - a) / (b - a));

/** Soft noise in space, -1 to 1. */
function noise(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  let fx = x - ix;
  let fy = y - iy;
  let fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const at = (a, b, c) => {
    const v = Math.sin(((ix + a) * 1.0 + (iy + b) * 57.31 + (iz + c) * 113.77) * 127.1 + 11.3) * 43758.5453;
    return v - Math.floor(v);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  return (
    mix(
      mix(mix(at(0, 0, 0), at(1, 0, 0), fx), mix(at(0, 1, 0), at(1, 1, 0), fx), fy),
      mix(mix(at(0, 0, 1), at(1, 0, 1), fx), mix(at(0, 1, 1), at(1, 1, 1), fx), fy),
      fz,
    ) *
      2 -
    1
  );
}

// ——— The cloth ———

class Cloth {
  /** W × H points, `s` apart in the flat cloth; `start(i, j)` is where each begins; `shear` and `bend`: how easily it gives (0: not at all). */
  constructor(W, H, s, start, { shear, bend }) {
    this.W = W;
    this.H = H;
    this.N = W * H;
    // where each point is, where it was, how fast it goes, which way the cloth faces there, and whether it is free (1) or held (0)
    for (const name of ["x", "y", "z", "px", "py", "pz", "vx", "vy", "vz", "nx", "ny", "nz"]) this[name] = new Float64Array(this.N);
    this.w = new Float64Array(this.N).fill(1);
    for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) [this.x[q], this.y[q], this.z[q]] = start(i, j);
    const ties = [];
    const tie = (i, j, k, l, give) => {
      if (k < 0 || l < 0 || k >= W || l >= H || i < 0 || j < 0 || i >= W || j >= H) return;
      ties.push([j * W + i, l * W + k, Math.hypot(k - i, l - j) * s, give]);
    };
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        tie(i, j, i + 1, j, 0);
        tie(i, j, i, j + 1, 0);
      }
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        tie(i, j, i + 1, j + 1, shear);
        tie(i + 1, j, i, j + 1, shear);
        tie(i, j, i + 2, j, bend);
        tie(i, j, i, j + 2, bend);
      }
    this.A = Int32Array.from(ties, (t) => t[0]);
    this.B = Int32Array.from(ties, (t) => t[1]);
    this.L = Float64Array.from(ties, (t) => t[2]);
    this.S = Float64Array.from(ties, (t) => t[3]);
    this.steps = 0;
    this.t = 0;
    this.pairs = new Int32Array(this.N * 24);
    this.nPairs = 0;
    this.head = new Int32Array(1 << 17);
    this.next = new Int32Array(this.N);
  }

  directions() {
    const { W, H, x, y, z, nx, ny, nz } = this;
    for (let j = 0, q = 0; j < H; j++)
      for (let i = 0; i < W; i++, q++) {
        const l = i > 0 ? q - 1 : q;
        const r = i < W - 1 ? q + 1 : q;
        const u = j > 0 ? q - W : q;
        const d = j < H - 1 ? q + W : q;
        const ax = x[r] - x[l];
        const ay = y[r] - y[l];
        const az = z[r] - z[l];
        const bx = x[d] - x[u];
        const by = y[d] - y[u];
        const bz = z[d] - z[u];
        const a = ay * bz - az * by;
        const b = az * bx - ax * bz;
        const c = ax * by - ay * bx;
        const m = 1 / (Math.sqrt(a * a + b * b + c * c) + 1e-12);
        nx[q] = a * m;
        ny[q] = b * m;
        nz[q] = c * m;
      }
  }

  /** Which points are close to each other without being neighbours in the cloth: found through a grid of cells `reach` wide. */
  findPairs(reach) {
    const { N, W, x, y, z, head, next } = this;
    const mask = head.length - 1;
    const cell = (a, b, d) => ((a * 73856093) ^ (b * 19349663) ^ (d * 83492791)) & mask;
    const inv = 1 / reach;
    const reach2 = reach * reach;
    head.fill(-1);
    let pairs = this.pairs;
    let n = 0;
    for (let q = 0; q < N; q++) {
      const a = Math.floor(x[q] * inv);
      const b = Math.floor(y[q] * inv);
      const d = Math.floor(z[q] * inv);
      const qi = q % W;
      const qj = (q / W) | 0;
      for (let da = -1; da <= 1; da++)
        for (let db = -1; db <= 1; db++)
          for (let dd = -1; dd <= 1; dd++)
            for (let p = head[cell(a + da, b + db, d + dd)]; p >= 0; p = next[p]) {
              const ex = x[p] - x[q];
              const ey = y[p] - y[q];
              const ez = z[p] - z[q];
              if (ex * ex + ey * ey + ez * ez > reach2) continue;
              if (Math.abs((p % W) - qi) <= 2 && Math.abs(((p / W) | 0) - qj) <= 2) continue;
              if (n * 2 + 2 > pairs.length) {
                const more = new Int32Array(pairs.length * 2);
                more.set(pairs);
                pairs = this.pairs = more;
              }
              pairs[n * 2] = p;
              pairs[n * 2 + 1] = q;
              n++;
            }
      const c = cell(a, b, d);
      next[q] = head[c];
      head[c] = q;
    }
    this.nPairs = n;
  }

  /**
   * One small step. drag, wind: the air; force: hands; hold: moves the points that are held; field: the sofa,
   * kept `thick` away and rubbing by `rub`; things: everything else it may touch; leash: no point further from the hand
   * than the cloth is long; self, near, every: how thick the cloth is to itself, how far ahead pairs are looked for, how often.
   */
  step({ damp, drag, wind, force, hold, leash, field, thick, rub, things, self, near, every, fastest }) {
    const { N, x, y, z, px, py, pz, vx, vy, vz, w, A, B, L, S, nx, ny, nz } = this;
    const t = this.t;
    if (this.steps % 3 === 0) this.directions();
    if (this.steps % every === 0) this.findPairs(self + near);
    const slow = Math.max(0, 1 - damp * DT);
    for (let i = 0; i < N; i++) {
      px[i] = x[i];
      py[i] = y[i];
      pz[i] = z[i];
      if (w[i] === 0) {
        vx[i] = vy[i] = vz[i] = 0;
        continue;
      }
      vy[i] -= 9.81 * DT;
      // the air holds back what moves across the cloth, not along it
      let ux = vx[i];
      let uy = vy[i];
      let uz = vz[i];
      if (wind) {
        const q = wind(x[i], y[i], z[i], t);
        ux -= q[0];
        uy -= q[1];
        uz -= q[2];
      }
      const vn = ux * nx[i] + uy * ny[i] + uz * nz[i];
      let a = drag * Math.abs(vn) * DT;
      if (a > 0.5) a = 0.5;
      a *= vn;
      vx[i] -= a * nx[i];
      vy[i] -= a * ny[i];
      vz[i] -= a * nz[i];
      if (force) force(i, t, this);
      vx[i] *= slow;
      vy[i] *= slow;
      vz[i] *= slow;
      x[i] += vx[i] * DT;
      y[i] += vy[i] * DT;
      z[i] += vz[i] * DT;
    }
    if (hold) hold(this, t + DT);
    // the lengths, one after the other, from the other end each time
    const n = A.length;
    for (let e = 0; e < n; e++) {
      const c = this.steps & 1 ? n - 1 - e : e;
      const a = A[c];
      const b = B[c];
      const wa = w[a];
      const wb = w[b];
      const both = wa + wb;
      if (both === 0) continue;
      const dx = x[b] - x[a];
      const dy = y[b] - y[a];
      const dz = z[b] - z[a];
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-12;
      const q = (l - L[c]) / (l * (both + S[c]));
      const ax = dx * q;
      const ay = dy * q;
      const az = dz * q;
      x[a] += ax * wa;
      y[a] += ay * wa;
      z[a] += az * wa;
      x[b] -= ax * wb;
      y[b] -= ay * wb;
      z[b] -= az * wb;
    }
    if (leash) leash(this);
    // cloth on cloth: pushed apart, and it drags along what lies on it
    for (let e = 0; e < this.nPairs; e++) {
      const a = this.pairs[e * 2];
      const b = this.pairs[e * 2 + 1];
      const dx = x[b] - x[a];
      const dy = y[b] - y[a];
      const dz = z[b] - z[a];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= self * self || d2 < 1e-14) continue;
      const both = w[a] + w[b];
      if (both === 0) continue;
      const l = Math.sqrt(d2);
      const q = ((l - self) / (l * both)) * 0.8;
      x[a] += dx * q * w[a];
      y[a] += dy * q * w[a];
      z[a] += dz * q * w[a];
      x[b] -= dx * q * w[b];
      y[b] -= dy * q * w[b];
      z[b] -= dz * q * w[b];
      const fx = (x[b] - px[b] - x[a] + px[a]) * 0.12;
      const fy = (y[b] - py[b] - y[a] + py[a]) * 0.12;
      const fz = (z[b] - pz[b] - z[a] + pz[a]) * 0.12;
      x[a] += fx * w[a];
      y[a] += fy * w[a];
      z[a] += fz * w[a];
      x[b] -= fx * w[b];
      y[b] -= fy * w[b];
      z[b] -= fz * w[b];
    }
    this.outOf(field, thick, rub);
    things(this);
    if (hold) hold(this, t + DT);
    const inv = 1 / DT;
    for (let i = 0; i < N; i++) {
      let a = (x[i] - px[i]) * inv;
      let b = (y[i] - py[i]) * inv;
      let c = (z[i] - pz[i]) * inv;
      const m = Math.sqrt(a * a + b * b + c * c);
      if (m > fastest) {
        const r = fastest / m;
        a *= r;
        b *= r;
        c *= r;
      }
      vx[i] = a;
      vy[i] = b;
      vz[i] = c;
    }
    this.steps++;
    this.t += DT;
  }

  /** Points inside the sofa are pushed out of it, and rub against it. */
  outOf({ D, nx, ny, nz, x0, y0, z0, h }, thick, mu) {
    const { N, x, y, z, w } = this;
    const ih = 1 / h;
    const sy = nx;
    const sz = nx * ny;
    for (let i = 0; i < N; i++) {
      if (w[i] === 0) continue;
      const gx = (x[i] - x0) * ih;
      const gy = (y[i] - y0) * ih;
      const gz = (z[i] - z0) * ih;
      if (gx < 0 || gy < 0 || gz < 0 || gx >= nx - 1 || gy >= ny - 1 || gz >= nz - 1) continue;
      const a = gx | 0;
      const b = gy | 0;
      const c = gz | 0;
      const u = gx - a;
      const v = gy - b;
      const t = gz - c;
      const q = a + b * sy + c * sz;
      const c000 = D[q];
      if (c000 > 0.06) continue;
      const c100 = D[q + 1];
      const c010 = D[q + sy];
      const c110 = D[q + sy + 1];
      const c001 = D[q + sz];
      const c101 = D[q + sz + 1];
      const c011 = D[q + sz + sy];
      const c111 = D[q + sz + sy + 1];
      const x00 = c000 + (c100 - c000) * u;
      const x10 = c010 + (c110 - c010) * u;
      const x01 = c001 + (c101 - c001) * u;
      const x11 = c011 + (c111 - c011) * u;
      const near = x00 + (x10 - x00) * v;
      const far = x01 + (x11 - x01) * v;
      const d = near + (far - near) * t;
      if (d > thick) continue;
      const kx = ((c100 - c000) * (1 - v) + (c110 - c010) * v) * (1 - t) + ((c101 - c001) * (1 - v) + (c111 - c011) * v) * t;
      const ky = (x10 - x00) * (1 - t) + (x11 - x01) * t;
      const kz = far - near;
      const m = Math.sqrt(kx * kx + ky * ky + kz * kz) + 1e-9;
      const deep = thick - d / Math.max(0.35, m * ih);
      if (deep <= 0) continue;
      const ex = kx / m;
      const ey = ky / m;
      const ez = kz / m;
      const p = Math.min(deep, 0.02);
      x[i] += ex * p;
      y[i] += ey * p;
      z[i] += ez * p;
      this.rub(i, ex, ey, ez, mu * p);
    }
  }

  /** Takes back up to `most` of what a point has slid along a surface that faces (ex, ey, ez). */
  rub(i, ex, ey, ez, most) {
    const { x, y, z, px, py, pz } = this;
    let dx = x[i] - px[i];
    let dy = y[i] - py[i];
    let dz = z[i] - pz[i];
    const dn = dx * ex + dy * ey + dz * ez;
    dx -= dn * ex;
    dy -= dn * ey;
    dz -= dn * ez;
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (l < 1e-12) return;
    const k = Math.min(1, most / l);
    x[i] -= dx * k;
    y[i] -= dy * k;
    z[i] -= dz * k;
  }

  points() {
    const out = new Float32Array(this.N * 3);
    for (let i = 0; i < this.N; i++) out.set([this.x[i], this.y[i], this.z[i]], i * 3);
    return out;
  }
}

// ——— What it lies on ———

/** The sofa of scene.glsl, as the distance from a point to it (its velvet and pillows; the feet don't matter). Change both together. */
function sofa(px, py, pz) {
  const box = (x, y, z, bx, by, bz, r) => {
    const qx = Math.abs(x) - bx + r;
    const qy = Math.abs(y) - by + r;
    const qz = Math.abs(z) - bz + r;
    const mx = Math.max(qx, 0);
    const my = Math.max(qy, 0);
    const mz = Math.max(qz, 0);
    return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - r;
  };
  const joined = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  };
  const sx = px + 0.05;
  const sy = py;
  const sz = pz - 0.6;
  const ax = Math.abs(sx);
  let d = box(sx, sy - 0.2, sz, 1.12, 0.09, 0.42, 0.05);
  d = Math.min(d, box(ax - 1.06, sy - 0.33, sz, 0.105, 0.23, 0.44, 0.095));
  d = joined(d, box(sx, sy - 0.5, sz + 0.33, 1.12, 0.29, 0.12, 0.1), 0.03);
  // the seat, and the two cushions of the back
  const swell = (a, b) => (1 - Math.min(a, 1) ** 2) * (1 - Math.min(b, 1) ** 2);
  const cx = ax - 0.485;
  let cy = sy - 0.36;
  let cz = sz - 0.05;
  cy -= 0.028 * swell(Math.abs(cx) / 0.48, Math.abs(cz) / 0.38);
  d = Math.min(d, box(cx, cy, cz, 0.468, 0.085, 0.385, 0.06));
  cy = sy - 0.61;
  cz = sz + 0.17;
  const c = Math.cos(0.17);
  const s = Math.sin(0.17);
  [cy, cz] = [c * cy + s * cz, -s * cy + c * cz];
  cz -= 0.05 * swell(Math.abs(cx) / 0.47, Math.abs(cy) / 0.24);
  d = Math.min(d, box(cx, cy, cz, 0.462, 0.225, 0.085, 0.075));
  d *= 0.84;
  const pillow = (ox, oy, oz, a, b, g, bx, by, bz) => {
    let x = sx - ox;
    let y = sy - oy;
    let z = sz - oz;
    const turn = (p, q, angle) => [Math.cos(angle) * p + Math.sin(angle) * q, -Math.sin(angle) * p + Math.cos(angle) * q];
    [x, y] = turn(x, y, a);
    [y, z] = turn(y, z, b);
    if (g) [x, z] = turn(x, z, g);
    const qx = Math.max(-1, Math.min(1, x / bx));
    const qy = Math.max(-1, Math.min(1, y / by));
    const plump = bz * (0.26 + 0.74 * Math.pow(Math.max((1 - qx * qx) * (1 - qy * qy), 0), 0.42));
    const pinch = (q) => 1 - 0.1 * (1 - Math.abs(q)) * (1 - Math.abs(q));
    return Math.max(Math.abs(x) - bx * pinch(qy), Math.abs(y) - by * pinch(qx), Math.abs(z) - plump) * 0.46;
  };
  return Math.min(
    d,
    pillow(-0.8, 0.635, 0.09, -0.1, 0.3, -0.18, 0.235, 0.225, 0.1),
    pillow(0.83, 0.63, 0.08, 0.12, 0.3, 0.2, 0.235, 0.22, 0.1),
    pillow(0.56, 0.6, 0.19, -0.06, 0.36, 0, 0.2, 0.165, 0.085),
  );
}

/** The sofa on a grid of true distances near its surface, so that cloth lying a little off it rounds every hard corner. */
function sofaField() {
  const h = 0.0125;
  const [x0, y0, z0] = [-1.45, -0.02, 0.05];
  const nx = Math.ceil((1.36 - x0) / h) + 1;
  const ny = Math.ceil((1.03 - y0) / h) + 1;
  const nz = Math.ceil((1.25 - z0) / h) + 1;
  const N = nx * ny * nz;
  const sy = nx;
  const sz = nx * ny;
  const rough = new Float32Array(N);
  for (let k = 0, i = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let q = 0; q < nx; q++, i++) rough[i] = sofa(x0 + q * h, y0 + j * h, z0 + k * h);
  // the surface runs between grid points of which one is inside; each point learns the nearest place on it from its neighbours, sweeping both ways twice
  const place = new Float32Array(N * 3).fill(1e9);
  const best = new Float32Array(N).fill(1e9);
  const offer = (i, X, Y, Z, x, y, z) => {
    const d = (X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2;
    if (d < best[i]) {
      best[i] = d;
      place[i * 3] = X;
      place[i * 3 + 1] = Y;
      place[i * 3 + 2] = Z;
    }
  };
  for (let k = 0, i = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let q = 0; q < nx; q++, i++)
        for (const [to, inside, along] of [
          [1, q < nx - 1, [1, 0, 0]],
          [sy, j < ny - 1, [0, 1, 0]],
          [sz, k < nz - 1, [0, 0, 1]],
        ]) {
          if (!inside || rough[i] > 0 === rough[i + to] > 0) continue;
          const t = rough[i] / (rough[i] - rough[i + to]);
          const at = [q + along[0] * t, j + along[1] * t, k + along[2] * t];
          offer(i, ...at, q, j, k);
          offer(i + to, ...at, q + along[0], j + along[1], k + along[2]);
        }
  const band = 0.09;
  const reach = (band / h) ** 2 * 1.3;
  for (let pass = 0; pass < 2; pass++)
    for (const s of [1, -1]) {
      const way = (n) => (s > 0 ? [0, n, 1] : [n - 1, -1, -1]);
      const [k0, k1, dk] = way(nz);
      const [j0, j1, dj] = way(ny);
      const [q0, q1, dq] = way(nx);
      for (let k = k0; k !== k1; k += dk)
        for (let j = j0; j !== j1; j += dj)
          for (let q = q0; q !== q1; q += dq)
            for (let c = -1; c <= 0; c++)
              for (let b = -1; b <= 1; b++)
                for (let e = -1; e <= 1; e++) {
                  if (c === 0 && (b > 0 || (b === 0 && e >= 0))) continue;
                  const Q = q + e * s;
                  const J = j + b * s;
                  const K = k + c * s;
                  if (Q < 0 || J < 0 || K < 0 || Q >= nx || J >= ny || K >= nz) continue;
                  const n = Q + J * sy + K * sz;
                  if (best[n] < reach) offer(q + j * sy + k * sz, place[n * 3], place[n * 3 + 1], place[n * 3 + 2], q, j, k);
                }
    }
  const D = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const d = Math.min(Math.sqrt(best[i]) * h, band);
    D[i] = rough[i] < 0 ? -d : d;
  }
  return { D, nx, ny, nz, x0, y0, z0, h };
}

/** The floor and the rug, the wall behind, the lamp's foot; and, once it is drawn off, the table and the plant. */
const thingsRound = (floorRub, moving) => (cloth) => {
  const { N, x, y, z, w } = cloth;
  for (let i = 0; i < N; i++) {
    if (w[i] === 0) continue;
    const floor = (x[i] > -1.2 && x[i] < 1.24 && z[i] > 0.82 && z[i] < 2.42 ? 0.021 : 0.001) + 0.007;
    if (y[i] < floor) {
      const p = floor - y[i];
      y[i] = floor;
      cloth.rub(i, 0, 1, 0, floorRub * p);
    }
    // behind the sofa hangs the other linen, which stands further out over the figures
    const wall = y[i] > 0.74 ? 0.118 : y[i] < 0.68 ? 0.05 : 0.05 + ((y[i] - 0.68) / 0.06) * 0.068;
    if (z[i] < wall) {
      const p = Math.min(0.01, wall - z[i]);
      z[i] += p;
      cloth.rub(i, 0, 0, 1, 0.1 * p);
    }
    {
      const dx = x[i] + 1.46;
      const dz = z[i] - 0.42;
      const r = Math.sqrt(dx * dx + dz * dz);
      const R = y[i] < 0.034 ? 0.158 : 0.024;
      if (r < R) {
        if (R > 0.1 && y[i] > 0.02) y[i] = 0.034;
        else {
          x[i] += (dx / r) * (R - r);
          z[i] += (dz / r) * (R - r);
        }
      }
    }
    if (!moving) continue;
    {
      const dx = x[i] - 0.14;
      const dz = z[i] - 1.92;
      const r = Math.sqrt(dx * dx + dz * dz);
      if (r < 0.485 && y[i] < 0.37 && y[i] > 0.29) {
        const a = 0.485 - r;
        const b = 0.37 - y[i];
        if (b < a) {
          y[i] = 0.37;
          cloth.rub(i, 0, 1, 0, 0.2 * b);
        } else {
          x[i] += (dx / r) * a;
          z[i] += (dz / r) * a;
        }
      } else if (r < 0.27 && y[i] <= 0.29) {
        const a = 0.27 - r;
        x[i] += (dx / r) * a;
        z[i] += (dz / r) * a;
      }
    }
    {
      const dx = x[i] - 1.52;
      const dz = z[i] - 0.62;
      const r = Math.sqrt(dx * dx + dz * dz);
      const R = y[i] < 0.33 ? 0.16 : y[i] < 1.05 ? 0.3 : 0;
      if (r < R) {
        const a = Math.min(0.02, R - r);
        x[i] += (dx / r) * a;
        z[i] += (dz / r) * a;
      }
    }
  }
};

// ——— Dropped over the sofa ———

/** How the sheet is held before it falls, from the side: [z, y] from its front edge up over the seat and down behind the back. */
const HELD = [
  [1.76, 0.96],
  [0.62, 0.96],
  [0.42, 1.0],
  [0.22, 1.03],
  [0.135, 1.0],
  [0.135, 0.5],
];

function dropped(field) {
  const o = REST;
  const W = Math.round(o.wide / o.s) + 1;
  const H = Math.round(o.long / o.s) + 1;
  const held = (v) => {
    for (let i = 0; ; i++) {
      const [z0, y0] = HELD[i];
      const [z1, y1] = HELD[i + 1];
      const l = Math.hypot(z1 - z0, y1 - y0);
      if (v <= l || i === HELD.length - 2) return [z0 + (z1 - z0) * (v / l), y0 + (y1 - y0) * (v / l)];
      v -= l;
    }
  };
  // a little gathered from side to side, in uneven waves, so that it keeps folds
  const wave = 0.23;
  const cloth = new Cloth(
    W,
    H,
    o.s,
    (i, j) => {
      const u = (i / (W - 1) - 0.5) * o.wide;
      const v = j * o.s;
      const [z, y0] = held(v);
      const phase = u / wave + 0.55 * noise(u * 2.2 + 3, v * 0.9, o.seed) + 0.25 * noise(u * 5, v * 1.7, 7);
      const y = y0 + (wave / Math.PI) * Math.sqrt(1 / o.gather - 1) * 1.25 * Math.sin(2 * Math.PI * phase) * (0.75 + 0.5 * noise(u * 3, v * 1.3, 11));
      return [u * o.gather + o.middle, y + 0.012 * noise(u * 4, v * 4, o.seed) + 0.004 * noise(u * 17, v * 17, 3), z + 0.012 * noise(u * 4 + 9, v * 4, o.seed)];
    },
    o,
  );
  // hands press it into the seat, against the back and over the arms; then it grips where it lies, they let go, and it comes to rest
  const hands = (i, t, { x: X, y: Y, z: Z, vy, vz }) => {
    const x = Math.abs(X[i] + 0.05);
    const y = Y[i];
    const z = Z[i];
    const k = smooth(0.05, 0.3, t) * (1 - smooth(o.pressed + 0.15, o.pressed + 0.5, t));
    if (k <= 0) return;
    if (x < 0.9 && z > 0.48 && z < 1.02 && y < 1.1) vy[i] -= o.press * k * DT;
    if (x < 1.05 && z > 0.25 && z < 0.7 && y > 0.45 && y < 1.1) vz[i] -= o.press * 0.6 * k * DT;
    if (x > 1.0 && x < 1.3 && y > 0.5 && y < 1.0) vy[i] -= o.press * 0.5 * k * DT;
  };
  const touch = { drag: 3, field, thick: 0.014, self: 0.011, near: 0.008, every: 10 };
  const steps = Math.round(o.pressed / DT) + Math.round(o.calm / DT);
  for (let k = 0; k < steps; k++) {
    const t = k * DT;
    const grip = smooth(o.pressed - 0.25, o.pressed + 0.05, t);
    const calm = smooth(o.pressed + 0.6, o.pressed + 1.2, t);
    cloth.step({
      ...touch,
      damp: 2.5 + 2 * grip + 26 * calm,
      force: t < o.pressed + 0.5 ? hands : null,
      rub: o.slip + (0.7 - o.slip) * grip,
      things: thingsRound(0.15 + 0.6 * grip, false),
      fastest: calm > 0.5 ? 1.5 : 14,
    });
  }
  // the little trembling that is left is averaged away
  const mean = new Float64Array(cloth.N * 3);
  for (let k = 0; k < 48; k++) {
    cloth.step({ ...touch, damp: 28, rub: 0.75, things: thingsRound(0.75, false), fastest: 0.6 });
    for (let i = 0; i < cloth.N; i++) {
      mean[i * 3] += cloth.x[i] / 48;
      mean[i * 3 + 1] += cloth.y[i] / 48;
      mean[i * 3 + 2] += cloth.z[i] / 48;
    }
  }
  return { W, H, points: Float32Array.from(mean) };
}

// ——— Drawn off ———

function drawnOff(field, { W, H, points }) {
  const o = PULL;
  const N = W * H;
  const { s } = REST;
  const cloth = new Cloth(W, H, s, (i, j) => points.subarray((j * W + i) * 3, (j * W + i) * 3 + 3), REST);
  // the hand holds what lies round the front right corner, and gathers it as it goes
  const held = [];
  let [cx, cy, cz] = [0, 0, 0];
  const far = new Float64Array(N);
  for (let q = 0; q < N; q++) {
    const away = Math.hypot((q % W) * s - (W - 1) * s, ((q / W) | 0) * s);
    far[q] = Math.max(0.05, away * o.slack);
    if (away >= o.grip) continue;
    held.push(q);
    cx += cloth.x[q];
    cy += cloth.y[q];
    cz += cloth.z[q];
  }
  cx /= held.length;
  cy /= held.length;
  cz /= held.length;
  const from = held.map((q) => [cloth.x[q] - cx, cloth.y[q] - cy, cloth.z[q] - cz]);
  const way = Math.hypot(...o.to);
  const [dx, dz] = [o.to[0] / way, o.to[1] / way];
  const hand = [cx, cy, cz];
  const hold = (c, t) => {
    const gone = Math.pow(Math.max(0, t) / LASTS, o.power) * o.far;
    const gathered = 1 + (o.gather - 1) * ease(t / 0.22);
    const up = o.lift * ease(t / o.liftIn);
    hand[0] = cx + dx * gone;
    hand[1] = Math.max(0.03, cy + up);
    hand[2] = cz + dz * gone;
    held.forEach((q, i) => {
      c.x[q] = cx + dx * gone + from[i][0] * gathered;
      c.z[q] = cz + dz * gone + from[i][2] * gathered;
      c.y[q] = Math.max(0.03, cy + up + from[i][1] * gathered);
      c.w[q] = 0;
    });
  };
  const leash = ({ x, y, z, w }) => {
    for (let q = 0; q < N; q++) {
      if (w[q] === 0) continue;
      const ax = x[q] - hand[0];
      const ay = y[q] - hand[1];
      const az = z[q] - hand[2];
      const d = Math.sqrt(ax * ax + ay * ay + az * az);
      if (d <= far[q]) continue;
      const k = ((d - far[q]) / d) * o.tug;
      x[q] -= ax * k;
      y[q] -= ay * k;
      z[q] -= az * k;
    }
  };
  const wind = (x, y, z, t) => [
    1.1 * noise(x * 2.1, y * 2.3 + t * 3, z * 2.1),
    1.1 * noise(x * 2.3 + 7, y * 2.1, z * 1.9 + t * 3),
    1.1 * noise(x * 1.9, y * 2.2 + 5, z * 2.3 + t * 3),
  ];
  // it never billows over the year on the wall
  const low = (i, t, c) => {
    const h = c.y[i] - o.top;
    if (h <= 0) return;
    c.vy[i] -= h * o.topPush * DT;
    c.vy[i] *= 1 - 6 * DT;
  };
  const how = {
    force: low,
    damp: o.damp,
    drag: o.drag,
    wind,
    field,
    thick: 0.014,
    rub: o.slip,
    things: thingsRound(0.25, true),
    leash,
    hold,
    self: 0.011,
    near: 0.02,
    every: 8,
    fastest: 16,
  };
  const out = new Float32Array(POSES * 2 * N * 3);
  const last = (POSES - 1) * STEPS + SHUTTER;
  for (let k = 0; k <= last; k++) {
    for (let i = 0; i < POSES; i++) {
      if (k === Math.max(0, i * STEPS - SHUTTER)) out.set(cloth.points(), i * 2 * N * 3);
      if (k === (i ? i * STEPS + SHUTTER : 0)) out.set(cloth.points(), (i * 2 + 1) * N * 3);
    }
    cloth.step(how);
  }
  return out;
}

/** The poses, simulated or as they were kept, for the tracer. Pose 0 is the linen at rest. */
export const sofaLinen = () =>
  keepCloth("sofa", [import.meta.url], () => {
    const field = sofaField();
    const rest = dropped(field);
    return { W: rest.W, H: rest.H, s: REST.s, poses: POSES, points: drawnOff(field, rest) };
  });
