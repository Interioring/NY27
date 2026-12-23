/**
 * Pictures for a film that is made of them (Handover Day's room is rendered ahead, about 1 MB):
 * fetched side by side, decoded off the main thread, and kept as canvases the GPU already holds,
 * so a frame that draws a dozen of them neither decodes nor uploads anything. They come through
 * `fetch`, never a cross-origin <img>, so the canvas they are drawn on stays clean for the MP4.
 *
 * A picture that has arrived stays for the page's life; one that failed is forgotten, so the next
 * ask fetches only what is missing.
 */
// what importing a picture gives, for every project these files are checked in (the tests' as well)
/// <reference types="vite/client" />

/** A picture ready to draw, at its own size in pixels. */
export type Picture = CanvasImageSource & { readonly width: number; readonly height: number };

/** The line is given up when none of the pictures has brought a byte for this long: a dropped connection never says so. */
const STALL_MS = 15000;
/** A picture that fails is asked for once more by itself after this long (one lost request in a dozen is common on a phone). */
const AGAIN_MS = 900;

const kept = new Map<string, Promise<Picture>>();
/** When a byte of any picture last arrived: they share one line, so they stall together or not at all. */
let heard = 0;
const quiet = () => performance.now() - heard > STALL_MS;

const later = (ms: number) => new Promise<void>((go) => setTimeout(go, ms));

/** A picture the build put inside the code as a data: URL. Read here: a page's own rules may not let it be fetched. */
function inlined(url: string): Blob | null {
  const head = /^data:([^;,]*);base64,/.exec(url.slice(0, 100));
  if (!head) return null;
  const raw = atob(url.slice(head[0].length));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return new Blob([bytes], { type: head[1] });
}

async function download(url: string): Promise<Blob> {
  const own = inlined(url);
  if (own) return own;
  const line = new AbortController();
  heard = performance.now();
  const watch = setInterval(() => {
    if (quiet()) line.abort();
  }, 1000);
  try {
    const res = await fetch(url, { signal: line.signal });
    if (!res.ok) throw new Error(`The picture ${url} answered ${res.status}`);
    heard = performance.now();
    if (!res.body) return await res.blob();
    const type = res.headers.get("content-type") ?? "";
    const reader = res.body.getReader();
    const parts: BlobPart[] = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return new Blob(parts, { type });
      heard = performance.now();
      parts.push(value);
    }
  } finally {
    clearInterval(watch);
  }
}

/**
 * Decoded off the main thread. Safari makes a bitmap from a file on the main thread but decodes an
 * <img> off it; in the others a bitmap is the one that stays decoded.
 */
async function decode(file: Blob): Promise<{ image: CanvasImageSource; w: number; h: number; free: () => void }> {
  if (typeof createImageBitmap === "function" && !navigator.vendor.startsWith("Apple")) {
    const bitmap = await createImageBitmap(file);
    return { image: bitmap, w: bitmap.width, h: bitmap.height, free: () => bitmap.close() };
  }
  const url = URL.createObjectURL(file);
  const free = () => URL.revokeObjectURL(url);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch (error) {
    free();
    throw error;
  }
  return { image: img, w: img.naturalWidth, h: img.naturalHeight, free };
}

let touch: CanvasRenderingContext2D | null = null;
/**
 * Hands the picture to the GPU now, not in the middle of the film: copied to a canvas of its own,
 * and a corner of that drawn once, since a canvas nobody has drawn from is only a list of things to do.
 */
function toCanvas(image: CanvasImageSource, w: number, h: number): Picture {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  cv.getContext("2d")?.drawImage(image, 0, 0);
  if (!touch) {
    const pad = document.createElement("canvas");
    pad.width = pad.height = 256;
    touch = pad.getContext("2d");
  }
  touch?.drawImage(cv, 0, 0, 1, 1, 0, 0, 1, 1);
  return cv;
}

/** One hand-over at a time, each a task of its own, so the page's frames run between them. (A message, not a timer: timers crawl in a background tab.) */
let turn: Promise<void> = Promise.resolve();
const myTurn = () =>
  (turn = turn.then(
    () =>
      new Promise<void>((go) => {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = () => {
          port1.close();
          go();
        };
        port2.postMessage(0);
      }),
  ));

async function fetchPicture(url: string): Promise<Picture> {
  const file = await download(url).catch((error: unknown) => {
    if (quiet()) throw error;
    return later(AGAIN_MS).then(() => download(url));
  });
  const { image, w, h, free } = await decode(file);
  await myTurn();
  const picture = toCanvas(image, w, h);
  free();
  return picture;
}

function picture(url: string): Promise<Picture> {
  let known = kept.get(url);
  if (!known) {
    known = fetchPicture(url).catch((error: unknown) => {
      kept.delete(url);
      throw error;
    });
    kept.set(url, known);
  }
  return known;
}

/** Fetches and decodes off the main thread; resolves when all are ready. Without a DOM (the tests) resolves to {} at once. A failed download rejects, so it can be asked for again. */
export function loadPictures<K extends string>(urls: Readonly<Record<K, string>>): Promise<Partial<Record<K, Picture>>> {
  if (typeof window === "undefined" || typeof document === "undefined") return Promise.resolve({});
  const names = Object.keys(urls) as K[];
  return Promise.all(names.map((name) => picture(urls[name]))).then((pictures) => {
    const out: Partial<Record<K, Picture>> = {};
    names.forEach((name, i) => (out[name] = pictures[i]));
    return out;
  });
}
