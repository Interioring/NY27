// What the Handover Day tools share: where things are, the browser, the denoiser, the one grade every
// picture goes through, and WebP. Not run by itself; docs/handover-film.md tells the whole story.
//
// The film's pictures are rendered here, on this computer, by a small path tracer that runs in Chrome or
// Edge (trace.mjs), and packed by room.mjs (the room), sofa.mjs and fall.mjs (the two pieces of linen).
// Options all three take:
//   --quick          small and grainy: to see a change before the real thing
//   --to <folder>    write the pictures and their manifest there instead of into the film
//   --work <folder>  where the renders are kept from one run to the next (default: ny27-handover in the
//                    computer's temporary folder; about 1 GB, and safe to delete)
//   --no-render      use the renders that are there, even if the scene has changed since
import { chromium } from "playwright-core";
import { createHash } from "node:crypto";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

// ——— The command line and the folders ———

export const has = (name) => process.argv.includes(`--${name}`);
export const option = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
export const QUICK = has("quick");
/** The film's own folder: the manifests go here, the pictures into handover/ beside them. */
export const TO = resolve(option("to", here("../../src/midnight/project")));
/** Quick renders and real ones never mix. */
export const WORK = join(resolve(option("work", join(tmpdir(), "ny27-handover"))), QUICK ? "quick" : "final");
/** Bodoni Moda, the face of the year on the wall: the site's own copy. */
export const FONT = here("../../public/fonts/ny/bodoni-moda.woff2");
export const SCENE = here("scene.glsl");

const start = Date.now();
export const say = (...words) => console.log(`${((Date.now() - start) / 1000).toFixed(0).padStart(4)} s `, ...words);

// ——— Pictures as numbers: float32 RGB, row by row from the top, linear light ———

export const read = (file) => {
  const b = readFileSync(join(WORK, file));
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
export const keep = (file, floats) => {
  mkdirSync(WORK, { recursive: true });
  writeFileSync(join(WORK, file), Buffer.from(floats.buffer, floats.byteOffset, floats.byteLength));
};
export const kept = (file) => existsSync(join(WORK, file));

/** The two linens' simulations. Quick and real renders share them. */
export const CLOTH = join(WORK, "..", "cloth");
/**
 * One of them: { W, H, s, poses } and, in the file <name>.f32, for every pose its W × H points (x, y, z in metres,
 * float32) at the two ends of the shutter's moment. Simulated anew by `make` when one of `files`, which it comes from, has changed.
 */
export async function keepCloth(name, files, make) {
  const note = join(CLOTH, `${name}.json`);
  const key = files
    .reduce((hash, file) => hash.update(readFileSync(file.startsWith("file:") ? new URL(file) : file)), createHash("sha256"))
    .digest("hex")
    .slice(0, 16);
  const before = existsSync(note) ? JSON.parse(readFileSync(note, "utf8")) : null;
  if (before && (before.key === key || has("no-render"))) return before;
  say(`simulating the ${name}'s linen, which takes a few minutes`);
  const { points, ...grid } = await make();
  const cloth = { file: `${name}.f32`, ...grid, key };
  mkdirSync(CLOTH, { recursive: true });
  writeFileSync(join(CLOTH, cloth.file), Buffer.from(points.buffer, points.byteOffset, points.byteLength));
  writeFileSync(note, JSON.stringify(cloth));
  say("the linen has moved");
  return cloth;
}
/** One of its poses, as bytes: all the points at the first end, then all of them at the second. */
export function poseOf({ file, W, H }, pose) {
  const bytes = Buffer.alloc(W * H * 24);
  const from = openSync(join(CLOTH, file), "r");
  readSync(from, bytes, 0, bytes.length, pose * bytes.length);
  closeSync(from);
  return bytes;
}
/** Where the pictures of the whole room and of the year lie in the frame (x, y, w, h), and pixels to a frame unit: a phone's screen is about 1080 across. */
export const ROOM = [-90, -280, 1260, 1460];
export const YEAR = [30, 40, 1020, 760];
export const FINE = QUICK ? 0.45 : 0.9;
/** Where a point of the room (metres) is in the frame, and how far from the camera. */
export const inFrame = (x, y, z) => [540 + (1085.6 * x) / (4.6 - z), 517 - (1085.6 * (y - 1.2)) / (4.6 - z), 4.6 - z];

/** The picture's edges, in frame units: its sides melt away on a wide screen, its foot into the film's own sky. */
export const foot = (y) => 1 - smooth(985, 1090, y);
export const roomEdge = (x, y) => smooth(-90, -10, x) * (1 - smooth(1090, 1170, x)) * foot(y);

export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ——— The browser ———

/** Chrome or Edge, found as in scripts/film-stills.mjs (set CHROME if it is somewhere else). */
export function openBrowser({ graphics = false } = {}) {
  const executablePath = [
    process.env.CHROME,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/usr/bin/google-chrome",
  ].find((p) => p && existsSync(p));
  if (!graphics) return chromium.launch({ executablePath, args: ["--disable-gpu"] });
  const options = { executablePath, args: ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "win32" ? ["--use-angle=d3d11"] : [])] };
  // a profile of its own keeps the compiled scene for the next run; if it is in use or broken, a fresh browser does
  return chromium.launchPersistentContext(join(WORK, "..", "browser"), options).catch(() => chromium.launch(options));
}

/** A WebP picture's RGBA bytes. */
export async function unpack(page, bytes) {
  const [text, w, h] = await page.evaluate(async (text) => {
    const picture = await createImageBitmap(await (await fetch(`data:image/webp;base64,${text}`)).blob());
    const canvas = document.createElement("canvas");
    canvas.width = picture.width;
    canvas.height = picture.height;
    const c = canvas.getContext("2d", { willReadFrequently: true });
    c.drawImage(picture, 0, 0);
    const reader = new FileReader();
    const read = new Promise((done) => (reader.onload = done));
    reader.readAsDataURL(new Blob([c.getImageData(0, 0, canvas.width, canvas.height).data]));
    await read;
    return [reader.result.split(",")[1], canvas.width, canvas.height];
  }, bytes.toString("base64"));
  return { data: Buffer.from(text, "base64"), w, h };
}

/** Packs RGBA bytes as WebP in a page's canvas, and unpacks them again, so a tool can see what the packing lost. */
export async function webp(page, rgba, w, h, quality) {
  const [file, back] = await page.evaluate(
    async ([text, w, h, quality]) => {
      const raw = atob(text);
      const data = new Uint8ClampedArray(raw.length);
      for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i);
      const sheet = () => {
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        return [canvas, canvas.getContext("2d", { willReadFrequently: true })];
      };
      const base64 = (blob) =>
        new Promise((done) => {
          const reader = new FileReader();
          reader.onload = () => done(reader.result.split(",")[1]);
          reader.readAsDataURL(blob);
        });
      const [canvas, c] = sheet();
      c.putImageData(new ImageData(data, w, h), 0, 0);
      const packed = await new Promise((done) => canvas.toBlob(done, "image/webp", quality));
      const [, again] = sheet();
      again.drawImage(await createImageBitmap(packed), 0, 0);
      return [await base64(packed), await base64(new Blob([again.getImageData(0, 0, w, h).data]))];
    },
    [Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength).toString("base64"), w, h, quality],
  );
  const bytes = Buffer.from(file, "base64");
  if (bytes.toString("latin1", 8, 12) !== "WEBP") throw new Error("This browser can't write WebP.");
  return { bytes, back: Buffer.from(back, "base64") };
}

/**
 * The poses of a piece of linen in one picture, row by row: `cells` are RGBA bytes of w × h, or null for an empty one.
 * As many to a row as makes it nearly square. Its clearness is kept in `levels` steps, which packs far smaller; if it
 * is still over `most` bytes, the quality goes down until it isn't. Gives { bytes, back, cols }.
 */
export async function packPoses(page, cells, w, h, { quality, levels = 32, most = Infinity }) {
  const wide = (cols) => [cols * w, Math.ceil(cells.length / cols) * h];
  const square = (cols) => (Math.max(...wide(cols)) > 4096 ? Infinity : Math.abs(wide(cols)[0] - wide(cols)[1]));
  const cols = Array.from({ length: cells.length }, (_, i) => i + 1).reduce((a, b) => (square(b) < square(a) ? b : a));
  const [W, H] = wide(cols);
  const sheet = Buffer.alloc(W * H * 4);
  cells.forEach((cell, i) => {
    if (cell) for (let y = 0; y < h; y++) cell.copy(sheet, ((Math.floor(i / cols) * h + y) * W + (i % cols) * w) * 4, y * w * 4, (y + 1) * w * 4);
  });
  for (let i = 3; i < sheet.length; i += 4) sheet[i] = Math.round((Math.round((sheet[i] / 255) * (levels - 1)) / (levels - 1)) * 255);
  for (; ; quality -= 0.03) {
    const packed = await webp(page, sheet, W, H, quality);
    if (packed.bytes.length <= most || quality < 0.3) return { ...packed, cols };
  }
}

/** A picture in its place beside the manifest; true size is told by the caller. */
export function writePicture(name, bytes) {
  mkdirSync(join(TO, "handover"), { recursive: true });
  writeFileSync(join(TO, "handover", `${name}.webp`), bytes);
}
export const writeManifest = (file, text) => writeFileSync(join(TO, file), text);

// ——— The denoiser ———

/**
 * Several sets of samples of the same light, put together by their `weight`. A set may cover only a part of the
 * picture, `box` ([x, y, w, h] in pixels), and may end softly between two of its `rows`.
 */
function together(sets, w, h) {
  const sum = new Float32Array(w * h * 3);
  const weights = new Float32Array(w * h);
  for (const { file, weight, box: [left, top, wide, high] = [0, 0, w, h], rows } of sets) {
    const from = read(file);
    for (let y = 0; y < high; y++) {
      const m = weight * (rows ? 1 - smooth(rows[0], rows[1], y + top) : 1);
      for (let x = 0; x < wide; x++) {
        const at = (y + top) * w + x + left;
        weights[at] += m;
        for (let q = 0; q < 3; q++) sum[at * 3 + q] += from[(y * wide + x) * 3 + q] * m;
      }
    }
  }
  for (let i = 0; i < sum.length; i++) sum[i] /= weights[Math.floor(i / 3)];
  return sum;
}

/** Lone dark pixels are grain too, and in the grooves of the wood they would stay as specks: they are brought up to their neighbours. */
function withoutDarkSpecks(light, albedo, w, h) {
  const out = Float32Array.from(light);
  const level = new Float32Array(w * h);
  for (let i = 0; i < level.length; i++) level[i] = (light[i * 3] + light[i * 3 + 1] + light[i * 3 + 2]) / (albedo[i * 3] + albedo[i * 3 + 1] + albedo[i * 3 + 2] + 0.06);
  const around = new Float64Array(8);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const at = y * w + x;
      let k = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) around[k++] = level[at + j * w + i];
      around.sort();
      const low = around[1] * 0.85;
      if (level[at] < low) for (let q = 0; q < 3; q++) out[at * 3 + q] = level[at] > 1e-6 ? light[at * 3 + q] * (low / level[at]) : low * (albedo[at * 3 + q] + 0.02);
    }
  return out;
}

/**
 * Takes the grain out of one light's picture, guided by what the tracer saw there (the surface's own
 * colour, its direction, its depth and material), so an edge or a weave is never blurred.
 */
export function denoise(light, albedo, normal, depth, w, h, { passes = 4, sigma = 0.55 } = {}) {
  // a lone bright speck is brought down to its neighbours
  const calm = Float32Array.from(light);
  const level = (i) => (light[i] + light[i + 1] + light[i + 2]) / (albedo[i] + albedo[i + 1] + albedo[i + 2] + 0.06);
  const around = new Float64Array(8);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const at = (y * w + x) * 3;
      const own = level(at);
      let k = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) around[k++] = level(((y + j) * w + x + i) * 3);
      around.sort();
      const top = around[5] * 1.25 + 0.002;
      if (own > top) for (let q = 0; q < 3; q++) calm[at + q] = light[at + q] * (top / own);
    }

  // the light alone, without the surface's colour: four soft blurs, each twice as wide, that stop at edges
  let now = new Float32Array(light.length);
  for (let i = 0; i < now.length; i++) now[i] = calm[i] / (albedo[i] + 0.02);
  const K = [0.375, 0.25, 0.0625];
  for (let pass = 0; pass < passes; pass++) {
    const step = 1 << pass;
    const s = sigma / (1 << pass);
    const next = new Float32Array(now.length);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const a = (y * w + x) * 3;
        const la = Math.log(now[a] + now[a + 1] + now[a + 2] + 0.02);
        let sum = 0;
        let r = 0;
        let g = 0;
        let b = 0;
        for (let j = -2; j <= 2; j++) {
          const yy = y + j * step;
          if (yy < 0 || yy >= h) continue;
          for (let i = -2; i <= 2; i++) {
            const xx = x + i * step;
            if (xx < 0 || xx >= w) continue;
            const c = (yy * w + xx) * 3;
            const turn = (normal[a] - normal[c]) ** 2 + (normal[a + 1] - normal[c + 1]) ** 2 + (normal[a + 2] - normal[c + 2]) ** 2;
            const far = Math.abs(depth[a] - depth[c]);
            const other = Math.abs(depth[a + 1] - depth[c + 1]);
            const lc = Math.log(now[c] + now[c + 1] + now[c + 2] + 0.02);
            const k = K[Math.abs(i)] * K[Math.abs(j)] * Math.exp(-turn * 26 - (far * 90) / step - other * 60 - ((la - lc) / s) ** 2 * 0.5);
            sum += k;
            r += now[c] * k;
            g += now[c + 1] * k;
            b += now[c + 2] * k;
          }
        }
        next[a] = r / sum;
        next[a + 1] = g / sum;
        next[a + 2] = b / sum;
      }
    now = next;
  }
  for (let i = 0; i < now.length; i++) now[i] *= albedo[i] + 0.02;
  return now;
}

// ——— The grade: how bright each light is, and the one tone curve ———

/** `w`: each light's strength; `ex`: exposure; `con`, `sat`, `bloom`: contrast, colour, and how much light spreads in the lens. */
export const GRADE = JSON.parse(readFileSync(here("grade.json"), "utf8"));

const tone = (x) => {
  x = Math.max(0, x);
  return Math.min(1, Math.pow((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 1 / 2.2));
};

/** Three box blurs, which together are as good as a soft round one. */
export function blur(image, r, w, h) {
  for (let pass = 0; pass < 3; pass++)
    for (const [n, m, along, across] of [
      [w, h, 3, w * 3],
      [h, w, w * 3, 3],
    ]) {
      const out = new Float32Array(image.length);
      for (let y = 0; y < m; y++)
        for (let q = 0; q < 3; q++) {
          const at = (i) => image[Math.min(n - 1, Math.max(0, i)) * along + y * across + q];
          let sum = 0;
          for (let i = -r; i <= r; i++) sum += at(i);
          for (let i = 0; i < n; i++) {
            out[i * along + y * across + q] = sum / (2 * r + 1);
            sum += at(i + r + 1) - at(i - r);
          }
        }
      image = out;
    }
  return image;
}

/** A sum of lights (each times its strength and the exposure) as the film shows it: 0 to 255, not yet rounded. `scale`: pixels to a frame unit. */
export function develop(sum, w, h, scale) {
  const light = new Float32Array(sum);
  const hot = light.map((v) => Math.min(6, Math.max(0, v - 0.75)));
  const near = blur(hot, Math.max(1, Math.round(1080 * scale * 0.006)), w, h);
  const wide = blur(hot, Math.max(1, Math.round(1080 * scale * 0.028)), w, h);
  const out = new Float32Array(w * h * 3);
  const v = [0, 0, 0];
  for (let i = 0; i < w * h; i++) {
    for (let q = 0; q < 3; q++) v[q] = light[i * 3 + q] + GRADE.bloom * (near[i * 3 + q] + wide[i * 3 + q] * 1.6);
    const grey = v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11;
    for (let q = 0; q < 3; q++) {
      let t = tone(grey + (v[q] - grey) * GRADE.sat);
      t += GRADE.con * (t * t * (3 - 2 * t) - t);
      out[i * 3 + q] = 255 * Math.min(1, Math.max(0, t));
    }
  }
  return out;
}

// ——— Work for the other cores: this file again, as a worker ———

const TASKS = {
  /** <tag>-<light>.dn, from its samples, or from more than one `sets` of them. `guides`: whose guides it takes, if not its own. `lift`: lone dark pixels too. */
  denoise({ tag, light, sets, guides = tag, lift = false, w, h, passes, sigma }) {
    const [albedo, normal, depth] = ["albedo", "normal", "depth"].map((name) => read(`${guides}-${name}.f32`));
    let picture = sets ? together(sets, w, h) : read(`${tag}-${light}.f32`);
    if (lift) picture = withoutDarkSpecks(picture, albedo, w, h);
    keep(`${tag}-${light}.dn`, denoise(picture, albedo, normal, depth, w, h, { passes, sigma }));
  },
  /** <name>.dev: a `sum` made by the caller, or of `parts`, each [tag, light], denoised and at its strength ("all" has them in it). */
  develop({ name, sum, parts, w, h, scale }) {
    if (parts) {
      sum = new Float32Array(w * h * 3);
      for (const [tag, light] of parts) {
        const from = read(`${tag}-${light === "all" ? light : `g${light}`}.dn`);
        const strength = GRADE.ex * (light === "all" ? 1 : GRADE.w[light]);
        for (let i = 0; i < sum.length; i++) sum[i] += from[i] * strength;
      }
    }
    keep(`${name}.dev`, develop(sum, w, h, scale));
  },
};

/** Runs one of the tasks above on a core of its own, or what another `file` beside this one exports by that name. */
export const onACore = (task, data, file) =>
  new Promise((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { task, data, file }, argv: process.argv.slice(2) });
    worker.on("message", done);
    worker.on("error", fail);
  });

/** `work` for every item, at most `n` at a time. */
export async function side(n, items, work) {
  const line = [...items.keys()];
  const out = [];
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (line.length) {
        const i = line.shift();
        out[i] = await work(items[i], i);
      }
    }),
  );
  return out;
}

if (!isMainThread && workerData?.task) {
  const { task, data, file } = workerData;
  const run = (tasks) => parentPort.postMessage(tasks[task](data) ?? true);
  if (file) import(file).then(run);
  else run(TASKS);
}
