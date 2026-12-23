// The path tracer: renders the Handover Day room (scene.glsl) in a WebGL page of Chrome or Edge, one light
// at a time. It follows light the way it really travels, so shadows, bounces and the glow on the walnut
// come by themselves. Not run by itself: room.mjs, sofa.mjs and fall.mjs hand it lists of jobs. A picture
// already rendered from the same scene and job is not rendered again (renders.json in the work folder).
//
// A job:
//   tag      its pictures' name: <tag>-<light>.f32, and what the denoiser needs: <tag>-albedo, -normal, -depth
//   view     [x, y, w, h] in the film's frame units (1080 × 1920), scale: pixels to a unit
//   lights   one picture for each: 0 dusk through the window, 1 the hall, 2 the floor lamp, 3 4 5 the spots
//            over the wall, 6 7 the ceiling cove, 8 9 10 the shelves, 11 the spot over the table, 12 midnight
//            (the glow behind 2027), 13 the uplighter behind the plant. ["all"]: one picture of them all, each
//            times its strength in `w` and tried as often as `chances` says (only for the wall's linen)
//   samples  paths of light to a pixel: a prime number for single lights, which are then spread evenly
//   year     1: brass numerals on the wall, 0: bare walnut. text: "2026" or "2027"
//   sheet    1: the linen hangs over the year
//   linen    "SOFA" or "WALL": which of the two moved pieces of linen this picture is of, and
//   mesh     { file, pose, W, H, s, fine, crumple }: its points, simulated by sofa-cloth.mjs or fall-cloth.mjs:
//            W × H of them, s metres apart; `fine` halves the squares that many times, `crumple` adds small
//            creases (metres deep). Without a mesh it is the same picture, to the last grain, without the linen
//   off      [x, y]: where in a whole picture this part of it lies, in pixels from its foot; with it a part
//            has the very same grain as the whole
//   chances  { file, w, h }: a small picture of how often each light is tried, place by place: sixteen
//            float32 a place, the first fourteen adding up to 1. It changes the grain, never the light
//   guides   false if an earlier job with this tag made them. guideSamples: their samples, if not 16, 16, 8
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FONT, SCENE, WORK, has, keep, kept, openBrowser, poseOf, say } from "./kit.mjs";

const RECORD = join(WORK, "renders.json");
const nameOf = (light) => (light === "all" ? "all" : `g${light}`);

const floats = (base64) => {
  const b = Buffer.from(base64, "base64");
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};

/** A page of our own with the tracer in it, which finds the face of the year and the linen's points beside it. */
async function open(scene) {
  const browser = await openBrowser({ graphics: true });
  const page = await browser.newPage();
  page.on("console", (m) => /GPU stall|GL Driver/.test(m.text()) || say("  " + m.text()));
  await page.route("http://handover.local/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/")
      return route.fulfill({ contentType: "text/html", body: "<style>@font-face{font-family:Year;src:url(/year.woff2);font-weight:400 900}</style><body>" });
    if (path === "/year.woff2") return route.fulfill({ body: readFileSync(FONT) });
    const [, what, file, pose, W, H] = path.split("/");
    return route.fulfill({ body: what === "mesh" ? poseOf({ file, W, H }, pose) : readFileSync(join(WORK, file)) });
  });
  await page.goto("http://handover.local/");
  await page.evaluate(tracer, scene);
  return { browser, page };
}

/**
 * What the wall's linen falls from (fall-cloth.mjs), as the scene has it: `linen`, how far it stands out from the wall,
 * 1153 × 721 places 2.5 mm apart from x -1.45, y 0.70; and for each year how far every point of its 2.9 × 0.9 m panel
 * (1160 × 360 places round y 1.39) is from the numerals' edge, less than 0 inside them. In metres, the lowest row first.
 */
export async function hanging({ scene = readFileSync(SCENE, "utf8") } = {}) {
  const { browser, page } = await open(scene);
  const [linen, before, after] = (await page.evaluate(() => window.hanging())).map(floats);
  await browser.close();
  return { linen, 2026: before, 2027: after };
}

export async function trace(jobs, { scene = readFileSync(SCENE, "utf8") } = {}) {
  if (has("no-render")) return say("using the renders as they are");
  mkdirSync(WORK, { recursive: true });
  const done = existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, "utf8")) : {};
  const keyOf = (job, what) => {
    const { lights, boost, guides, ...rest } = job;
    const hash = createHash("sha256").update(JSON.stringify([scene, rest, what, boost?.[String(what)]]));
    if (job.mesh) hash.update(poseOf(job.mesh, job.mesh.pose));
    return hash.digest("hex").slice(0, 16);
  };
  const isNew = (file, key) => !(kept(file) && done[file] === key);
  const todo = [];
  for (const job of jobs) {
    const wanted = job.lights.map((light) => ({ light, file: `${job.tag}-${nameOf(light)}.f32`, key: keyOf(job, light) })).filter((p) => isNew(p.file, p.key));
    const guideKey = keyOf(job, "guides");
    const guides = job.guides !== false && isNew(`${job.tag}-depth.f32`, guideKey);
    if (wanted.length || guides) todo.push({ job, wanted, guides, guideKey });
  }
  if (!todo.length) return say("every light is rendered already");

  const { browser, page } = await open(scene);
  for (const { job, wanted, guides, guideKey } of todo) {
    const w = Math.round(job.view[2] * job.scale);
    const h = Math.round(job.view[3] * job.scale);
    if (job.mesh) await page.evaluate((m) => window.setMesh(m), { ...job.mesh, linen: job.linen });
    const render = async (mode, light, samples, file, key) => {
      keep(file, floats(await page.evaluate((all) => window.render(...all), [{ ...job, w, h, weights: job.w }, mode, light, samples])));
      done[file] = key;
      writeFileSync(RECORD, JSON.stringify(done));
    };
    const times = [];
    if (guides)
      for (const [mode, name] of [
        [1, "albedo"],
        [2, "normal"],
        [3, "depth"],
      ])
        await render(mode, 0, job.guideSamples?.[mode - 1] ?? [16, 16, 8][mode - 1], `${job.tag}-${name}.f32`, guideKey);
    for (const { light, file, key } of wanted) {
      const t0 = Date.now();
      await render(0, light, job.boost?.[String(light)] ?? job.samples, file, key);
      times.push(`${nameOf(light)} ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
    say(`rendered ${job.tag} ${w} × ${h}: ${times.join(", ") || "guides"}`);
  }
  await browser.close();
}

/** Runs in the page: sets up WebGL, then waits for render() and setMesh(). */
async function tracer(source) {
  await document.fonts.load("700 100px Year");
  const gl = document.createElement("canvas").getContext("webgl2");
  gl.getExtension("EXT_color_buffer_float");
  gl.getExtension("OES_texture_float_linear");

  const shader = (type, text) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, text);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const programs = {};
  /** The scene with these #defines, compiled once (it takes half a minute with the linen in it). */
  const program = (defines) =>
    (programs[defines] ??= (() => {
      const t0 = performance.now();
      const p = gl.createProgram();
      gl.attachShader(p, shader(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.;gl_Position=vec4(p,0,1);}"));
      gl.attachShader(p, shader(gl.FRAGMENT_SHADER, source.replace("#version 300 es", `#version 300 es\n${defines}`)));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      console.log(`compiled the scene (${defines.replace(/#define|\n/g, " ").trim() || "plain"}) in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
      return p;
    })());

  const texture = (inner, format, w, h, data, soft = false) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, gl.FLOAT, data);
    for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, soft ? gl.LINEAR : gl.NEAREST);
    for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
    return t;
  };

  // ——— The year on the wall: a picture of how far every point of a 2.9 × 0.9 m panel is from the numerals' edge,
  // and a spread of points inside them for the light behind ———
  const GW = 1160;
  const GH = 360;
  const PX = GW / 2.9; // pixels to a metre
  const years = {};
  const yearOf = (text) =>
    (years[text] ??= (() => {
      const canvas = document.createElement("canvas");
      canvas.width = GW;
      canvas.height = GH;
      // drawn by the processor: a graphics chip draws the digits a hair differently, and the linen would fall differently
      const c = canvas.getContext("2d", { willReadFrequently: true });
      c.fillStyle = "#fff";
      c.font = "700 245px Year";
      c.textAlign = "center";
      c.scale(PX / 236, PX / 236); // 236 frame units to a metre at the wall
      [...text].forEach((digit, i) => c.fillText(digit, [310, 471, 633, 780][i] - 545 + 1.45 * 236, 0.45 * 236 + 84));
      const image = c.getImageData(0, 0, GW, GH).data;
      const inside = new Uint8Array(GW * GH);
      for (let i = 0; i < inside.length; i++) inside[i] = image[i * 4 + 3] > 127 ? 1 : 0;
      const toEdge = distances(Float64Array.from(inside, (q) => (q ? 1e9 : 0)));
      const toShape = distances(Float64Array.from(inside, (q) => (q ? 0 : 1e9)));
      const field = new Float32Array(GW * GH);
      const points = [];
      for (let y = 0; y < GH; y++)
        for (let x = 0; x < GW; x++) {
          const i = y * GW + x;
          field[(GH - 1 - y) * GW + x] = (inside[i] ? -Math.sqrt(toEdge[i]) + 0.5 : Math.sqrt(toShape[i]) - 0.5) / PX;
          if (inside[i] && (x * 7 + y * 13) % 11 === 0) points.push((x / GW - 0.5) * 2.9, 1.39 + (0.5 - y / GH) * 0.9);
        }
      const rows = Math.ceil(points.length / 512);
      const padded = new Float32Array(512 * rows);
      padded.set(points);
      return { distances: field, field: texture(gl.R32F, gl.RED, GW, GH, field, true), points: texture(gl.RG32F, gl.RG, 256, rows, padded), n: points.length / 2 };
    })());
  /** Squared distance to the nearest zero, exact (Felzenszwalb and Huttenlocher): along the columns, then the rows. */
  function distances(from) {
    const out = Float64Array.from(from);
    const line = (n, get, set) => {
      const v = new Int32Array(n);
      const z = new Float64Array(n + 1);
      const a = new Float64Array(n);
      for (let i = 0; i < n; i++) a[i] = get(i);
      let k = 0;
      z[0] = -1e12;
      z[1] = 1e12;
      for (let q = 1; q < n; q++) {
        let s;
        do s = (a[q] + q * q - a[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
        while (s <= z[k] && --k > -1);
        k++;
        v[k] = q;
        z[k] = s;
        z[k + 1] = 1e12;
      }
      k = 0;
      for (let q = 0; q < n; q++) {
        while (z[k + 1] < q) k++;
        set(q, (q - v[k]) ** 2 + a[v[k]]);
      }
    };
    for (let x = 0; x < GW; x++)
      line(
        GH,
        (i) => out[i * GW + x],
        (i, q) => (out[i * GW + x] = q),
      );
    for (let y = 0; y < GH; y++)
      line(
        GW,
        (i) => out[y * GW + i],
        (i, q) => (out[y * GW + i] = q),
      );
    return out;
  }

  // ——— The simulated linen: its points at the two ends of the shutter's moment, their directions, where each is in
  // the cloth, and a tree of boxes over the squares between them, so a ray looks at a few squares, not thousands ———
  let mesh = null;
  let meshKey = "";
  const list = (data) => {
    const rows = Math.max(1, Math.ceil(data.length / 4 / 2048));
    const full = new Float32Array(2048 * rows * 4);
    full.set(data);
    return texture(gl.RGBA32F, gl.RGBA, 2048, rows, full);
  };
  /** Twice as many points each way, on a smooth curve through the simulated ones. */
  const finer = (P, W, H) => {
    const W2 = 2 * W - 1;
    const out = new Float32Array(W2 * (2 * H - 1) * 3);
    const between = (at, i, n) => {
      const a = at(i);
      const b = at(i + 1);
      return (9 * (a + b) - (i > 0 ? at(i - 1) : 2 * a - b) - (i + 2 < n ? at(i + 2) : 2 * b - a)) / 16;
    };
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++)
        for (let c = 0; c < 3; c++) {
          const o = (2 * j * W2 + 2 * i) * 3 + c;
          out[o] = P[(j * W + i) * 3 + c];
          if (i < W - 1) out[o + 3] = between((k) => P[(j * W + k) * 3 + c], i, W);
        }
    for (let j = 0; j < H - 1; j++)
      for (let i = 0; i < W2; i++) for (let c = 0; c < 3; c++) out[((2 * j + 1) * W2 + i) * 3 + c] = between((k) => out[(2 * k * W2 + i) * 3 + c], j, H);
    return out;
  };
  /** The small creases linen keeps from being folded, as a height over the flat cloth (u, v in metres). */
  const creases = (u, v) => {
    const at = (a, b) => {
      const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    const noise = (x, y) => {
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      let fx = x - ix;
      let fy = y - iy;
      fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
      fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
      const [a, b, c, d] = [at(ix, iy), at(ix + 1, iy), at(ix, iy + 1), at(ix + 1, iy + 1)];
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
    const wu = u + 0.018 * noise(u * 9, v * 9 + 4);
    const wv = v + 0.018 * noise(u * 9 + 7, v * 9);
    const ridge = (f, a, b) => (1 - Math.abs(2 * noise(wu * f + a, wv * f + b) - 1)) ** 2;
    return 0.9 * ridge(17, 3, 8) + 0.55 * ridge(34, 21, 5) + 0.25 * ridge(67, 9, 31) + 0.8 * noise(u * 8 + 2, v * 8);
  };
  window.setMesh = async ({ file, pose, W, H, s, fine = 0, crumple = 0, linen }) => {
    const key = [file, pose, fine, crumple].join("/");
    if (key === meshKey) return;
    meshKey = key;
    mesh?.textures.forEach((t) => gl.deleteTexture(t));
    const poseAt = async (k) => new Float32Array(await (await fetch(`/mesh/${file}/${k}/${W}/${H}`)).arrayBuffer());
    const all = await poseAt(pose);
    let N = W * H;
    let ends = [all.subarray(0, N * 3), all.subarray(N * 3)];
    // the wall's linen keeps the weave it has where it hangs at rest; the sofa's has a hem along its edges
    const hung = linen === "WALL" ? (await poseAt(0)).subarray(0, N * 3) : null;
    for (let k = 0; k < fine; k++) {
      ends = ends.map((P) => finer(P, W, H));
      W = 2 * W - 1;
      H = 2 * H - 1;
      s /= 2;
      N = W * H;
    }
    const points = (P) => {
      const out = new Float32Array(N * 4);
      for (let i = 0; i < N; i++) out.set(P.subarray(i * 3, i * 3 + 3), i * 4);
      return out;
    };
    const directions = (P) => {
      const out = new Float32Array(N * 4);
      for (let j = 0, q = 0; j < H; j++)
        for (let i = 0; i < W; i++, q++) {
          const l = (i > 0 ? q - 1 : q) * 3;
          const r = (i < W - 1 ? q + 1 : q) * 3;
          const u = (j > 0 ? q - W : q) * 3;
          const d = (j < H - 1 ? q + W : q) * 3;
          const [ax, ay, az] = [P[r] - P[l], P[r + 1] - P[l + 1], P[r + 2] - P[l + 2]];
          const [bx, by, bz] = [P[d] - P[u], P[d + 1] - P[u + 1], P[d + 2] - P[u + 2]];
          const [a, b, c] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
          const m = 1 / (Math.hypot(a, b, c) + 1e-12);
          out.set([a * m, b * m, c * m], q * 4);
        }
      return out;
    };
    if (crumple)
      for (const P of ends) {
        const out = directions(P);
        for (let j = 0, q = 0; j < H; j++)
          for (let i = 0; i < W; i++, q++) {
            const deep = (creases(i * s, j * s) - 1.1) * crumple;
            for (let c = 0; c < 3; c++) P[q * 3 + c] += out[q * 4 + c] * deep;
          }
      }
    const flat = new Float32Array(N * 4); // x, y in the cloth, and how far its edge is
    if (!hung) for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) flat.set([i * s, j * s, Math.min(i, W - 1 - i, j, H - 1 - j) * s], q * 4);
    const nodes = 2 * (W - 1) * (H - 1) - 1;
    const tree = new Float32Array(nodes * 16); // for each end: a box (least, most); then where to go on when it is missed, and its square
    let next = 0;
    const fromEye = (q) => ends[0][q * 3] ** 2 + (ends[0][q * 3 + 1] - 1.2) ** 2 + (ends[0][q * 3 + 2] - 4.6) ** 2;
    const grow = (i0, i1, j0, j1) => {
      const n = next++;
      const o = n * 16;
      if (i1 - i0 === 1 && j1 - j0 === 1) {
        const q = j0 * W + i0;
        ends.forEach((P, end) => {
          for (let c = 0; c < 3; c++) {
            const v = [q, q + 1, q + W, q + W + 1].map((i) => P[i * 3 + c]);
            tree[o + end * 8 + c] = Math.min(...v) - 2e-4;
            tree[o + end * 8 + 4 + c] = Math.max(...v) + 2e-4;
          }
        });
        tree[o + 7] = q;
      } else {
        const wide = i1 - i0 >= j1 - j0;
        const m = wide ? (i0 + i1) >> 1 : (j0 + j1) >> 1;
        const halves = wide
          ? [
              [i0, m, j0, j1],
              [m, i1, j0, j1],
            ]
          : [
              [i0, i1, j0, m],
              [i0, i1, m, j1],
            ];
        const [a, b] = halves.map(([i0, i1, j0, j1]) => fromEye(((j0 + j1) >> 1) * W + ((i0 + i1) >> 1)));
        if (a > b) halves.reverse(); // the half nearer the camera first: it hides the other
        const l = grow(...halves[0]);
        const r = grow(...halves[1]);
        for (const z of [0, 8])
          for (let c = 0; c < 3; c++) {
            tree[o + z + c] = Math.min(tree[l * 16 + z + c], tree[r * 16 + z + c]);
            tree[o + z + 4 + c] = Math.max(tree[l * 16 + z + 4 + c], tree[r * 16 + z + 4 + c]);
          }
        tree[o + 7] = -1;
      }
      tree[o + 3] = next;
      return n;
    };
    grow(0, W - 1, 0, H - 1);
    mesh = {
      n: nodes,
      W,
      textures: [list(points(ends[0])), list(points(ends[1])), list(directions(ends[0])), list(directions(ends[1])), list(hung ? points(hung) : flat), list(tree)],
    };
  };

  // ——— One picture: samples are added up in a pair of float textures, a strip at a time so the screen stays alive ———
  const targets = {};
  const targetsOf = (w, h) =>
    (targets[`${w}x${h}`] ??= [0, 1].map(() => {
      const t = texture(gl.RGBA32F, gl.RGBA, w, h, null);
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f };
    }));
  const maps = {};
  /** How often each light is tried, as four soft textures. */
  const chancesOf = async ({ file, w, h }) =>
    (maps[file] ??= [new Float32Array(await (await fetch(`/chances/${file}`)).arrayBuffer())].flatMap((all) =>
      [0, 1, 2, 3].map((k) =>
        texture(
          gl.RGBA32F,
          gl.RGBA,
          w,
          h,
          Float32Array.from({ length: w * h * 4 }, (_, i) => all[(i >> 2) * 16 + k * 4 + (i & 3)]),
          true,
        ),
      ),
    ));

  /** mode 0: light. 1, 2, 3: the surface's colour, its direction, its depth and material. Gives float32 RGB as base64, top row first. */
  window.render = async (job, mode, light, samples) => {
    const { w, h } = job;
    const year = yearOf(job.text ?? (job.year ? "2027" : "2026"));
    const pair = targetsOf(w, h);
    const p = program((mode ? "#define GUIDE\n" : "") + (job.sheet ? "#define SHEET\n" : "") + (job.linen ? `#define MESH\n#define ${job.linen}\n` : ""));
    gl.useProgram(p);
    const at = (name) => gl.getUniformLocation(p, name);
    const whole = (name, v) => gl.uniform1i(at(name), v);
    const put = (unit, name, t) => {
      whole(name, unit);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
    };
    put(1, "uGlyph", year.field);
    put(2, "uPts", year.points);
    whole("uPtsN", year.n);
    if (job.linen) {
      ["uCA", "uCB", "uNA", "uNB", "uRS", "uBV"].forEach((name, i) => put(3 + i, name, job.mesh ? mesh.textures[i] : year.points));
      whole("uCN", job.mesh ? mesh.n : 0);
      whole("uCW", job.mesh ? mesh.W : 1);
    }
    if (job.linen === "WALL") {
      const chances = job.chances && (await chancesOf(job.chances));
      gl.useProgram(p);
      for (let k = 0; k < 4; k++) put(9 + k, `uPr${k}`, chances?.[k] ?? year.points);
      gl.uniform1fv(
        at("uW"),
        Array.from({ length: 14 }, (_, g) => job.weights?.[g] ?? 1),
      );
    }
    whole("uPrev", 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(at("uRes"), w, h);
    gl.uniform4f(at("uView"), ...job.view);
    gl.uniform2i(at("uOff"), ...(job.off ?? [0, 0]));
    whole("uGroup", light === "all" ? 0 : light);
    whole("uMode", mode);
    whole("uYear", job.year ?? 0);
    gl.uniform1f(at("uNS"), light === "all" || mode ? 0 : samples);

    gl.viewport(0, 0, w, h);
    gl.disable(gl.SCISSOR_TEST);
    for (const { f } of pair) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.enable(gl.SCISSOR_TEST);
    const strips = Math.max(2, Math.ceil((w * h) / (job.linen ? 120000 : 220000)));
    const one = new Float32Array(4);
    let k = 0;
    for (let i = 0; i < samples; i++, k ^= 1) {
      whole("uFrame", i + 1);
      gl.bindTexture(gl.TEXTURE_2D, pair[k].t);
      gl.bindFramebuffer(gl.FRAMEBUFFER, pair[k ^ 1].f);
      for (let r = 0; r < strips; r++) {
        const y0 = Math.floor((h * r) / strips);
        const y1 = Math.floor((h * (r + 1)) / strips);
        gl.scissor(0, y0, w, y1 - y0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.readPixels(0, y0, 1, 1, gl.RGBA, gl.FLOAT, one); // waits for the strip: Windows resets a chip that is busy too long
      }
      if (i % 6 === 0) await new Promise((r) => setTimeout(r));
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, pair[k].f);
    const sum = new Float32Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, sum);
    const out = new Float32Array(w * h * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let q = 0; q < 3; q++) out[(y * w + x) * 3 + q] = sum[((h - 1 - y) * w + x) * 4 + q] / samples;
    return base64(out);
  };
  const base64 = (data) =>
    new Promise((done) => {
      const reader = new FileReader();
      reader.onload = () => done(reader.result.split(",")[1]);
      reader.readAsDataURL(new Blob([data]));
    });

  /** The linen over 2026 as the scene hangs it, and the outlines of both years (see hanging, above). */
  window.hanging = () => {
    const [w, h] = [1153, 721];
    const p = program("#define HUNG\n");
    // both made first: making a texture takes the place of the one that is bound
    const field = yearOf("2026").field;
    const target = targetsOf(w, h)[0].f;
    gl.useProgram(p);
    gl.uniform1i(gl.getUniformLocation(p, "uGlyph"), 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, field);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.SCISSOR_TEST);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const all = new Float32Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, all);
    return Promise.all([all.filter((_, i) => i % 4 === 0), yearOf("2026").distances, yearOf("2027").distances].map(base64));
  };
}
