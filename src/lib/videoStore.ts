import type { Film } from "../greeting/film.ts";
import type { SceneData } from "../greeting/frame.ts";
import { ExportCancelled, exportGreetingVideo } from "../export/exportVideo.ts";
import { track } from "./analytics.ts";
import { currentPath } from "./router.ts";
import { SEND_PATH } from "./sender.ts";

/**
 * Each greeting's MP4 is made once (the user's request, 29 Dec 2026: back from "Send to many", the
 * page was "Preparing your video" all over again). The video belongs to the greeting, not to the
 * page showing it:
 *   - a finished one is kept in memory, and in this browser's own storage for when the phone reloads
 *     the page (it often does while WhatsApp is in front). It never leaves the device this way.
 *   - one being made goes on over "Send to many", waits a few minutes while any other page is open (their
 *     films need the phone to themselves), and is picked up where it is when its greeting is opened again.
 * A greeting never changes once it is made (an edit is a new greeting), so its id is the key.
 */
export interface MadeVideo {
  id: string;
  blob: Blob;
  withMusic: boolean;
  /** When it was made (ms). */
  at: number;
  /** Someone wanted it, and it has been counted (`export_completed`). */
  counted: boolean;
}

/** The videos kept, newest last. Each is about 5 MB. */
const KEEP = 3;
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;
const made = new Map<string, MadeVideo>();

const fresh = (at: number) => Date.now() - at < KEEP_MS;

/** A greeting's finished video, if this page load has it at hand. */
export function madeVideo(id: string): MadeVideo | undefined {
  return made.get(id);
}

function remember(video: MadeVideo) {
  made.delete(video.id);
  made.set(video.id, video);
  for (const id of made.keys()) {
    if (made.size <= KEEP) break;
    made.delete(id);
  }
}

// ——— In the browser's storage (Cache Storage): the page works the same without it ———

const STORE = "ny27-videos-2";
/** Kept until 30 Dec 2026, when many phones made their videos silent (src/export/sound.ts): none of those is used again. */
const OLD_STORE = "ny27-videos";
/** The name a video is kept under; nothing is ever fetched from it. */
const entry = (id: string) => `/kept-videos/${id}.mp4`;

async function openStore(): Promise<Cache | null> {
  try {
    return typeof caches === "undefined" ? null : await caches.open(STORE);
  } catch {
    return null; // a private window, or storage is turned off
  }
}

async function store(video: MadeVideo) {
  if (!video.withMusic) return; // after a reload it is made again, which may bring its music
  try {
    caches.delete(OLD_STORE).catch(() => undefined);
    const cache = await openStore();
    if (!cache) return;
    const headers = { "content-type": "video/mp4", "x-at": String(video.at), "x-counted": video.counted ? "1" : "0" };
    await cache.put(entry(video.id), new Response(video.blob, { headers }));
    // Only the newest few stay.
    const all = await Promise.all((await cache.keys()).map(async (key) => ({ key, at: Number((await cache.match(key))?.headers.get("x-at")) || 0 })));
    all.sort((a, b) => b.at - a.at);
    await Promise.all(all.filter((v, i) => i >= KEEP || !fresh(v.at)).map((v) => cache.delete(v.key)));
  } catch {
    // full, or refused: it is still in memory
  }
}

/** A greeting's finished video, from memory or from this browser's storage. */
export async function recallVideo(id: string): Promise<MadeVideo | undefined> {
  const now = made.get(id);
  if (now) return now;
  try {
    const kept = await (await openStore())?.match(entry(id));
    if (!kept) return undefined;
    const at = Number(kept.headers.get("x-at")) || 0;
    const blob = await kept.blob();
    if (!fresh(at) || !blob.size) return undefined;
    // finished, or read, by someone else meanwhile
    if (!made.has(id)) remember({ id, blob, withMusic: true, at, counted: kept.headers.get("x-counted") === "1" });
    return made.get(id);
  } catch {
    return undefined;
  }
}

// ——— Being made: one at a time ———

interface Watcher {
  onProgress: (fraction: number) => void;
  /** True while the page's own film plays: the video gives way to it. */
  gentle: () => boolean;
}

export interface VideoJob {
  id: string;
  progress: number;
  /** Someone wants this video; one made ahead that nobody asks for isn't counted. */
  asked: boolean;
  result: Promise<MadeVideo>;
  cancel: () => void;
  /** Follow it from a page. Returns the way to stop following, which doesn't stop the video. */
  watch: (watcher: Watcher) => () => void;
}

let job: VideoJob | null = null;

/** The video being made for a greeting, if there is one. */
export function videoJob(id: string): VideoJob | undefined {
  return job?.id === id ? job : undefined;
}

/** While it is held: how often it looks whether to go on, and how long before it gives up its memory. */
const HELD_MS = 200;
const HELD_MOST_MS = 3 * 60 * 1000;
const onSendPage = () => currentPath().startsWith(SEND_PATH);

/** Make a greeting's video, or join the one already being made. Another greeting's gives way to it. */
export function makeVideo(id: string, data: SceneData, film: Film): VideoJob {
  if (job?.id === id) return job;
  job?.cancel();
  const ctrl = new AbortController();
  const watchers = new Set<Watcher>();
  const pace = async () => {
    for (let held = 0; !watchers.size && !onSendPage() && !ctrl.signal.aborted; held += HELD_MS) {
      if (held >= HELD_MOST_MS) mine.cancel();
      else await new Promise((r) => setTimeout(r, HELD_MS));
    }
    return !watchers.size || [...watchers].some((w) => w.gentle());
  };
  const onProgress = (fraction: number) => {
    mine.progress = fraction;
    for (const w of watchers) w.onProgress(fraction);
  };
  const make = async (): Promise<MadeVideo> => {
    try {
      const { blob, withMusic } = await exportGreetingVideo(data, onProgress, ctrl.signal, film, pace);
      const video: MadeVideo = { id, blob, withMusic, at: Date.now(), counted: mine.asked };
      if (mine.asked) track("export_completed");
      remember(video);
      void store(video);
      return video;
    } catch (err) {
      if (mine.asked && !(err instanceof ExportCancelled)) track("export_failed");
      throw err;
    } finally {
      if (job === mine) job = null;
    }
  };
  const mine: VideoJob = {
    id,
    progress: 0,
    asked: false,
    result: Promise.resolve().then(make),
    cancel: () => {
      ctrl.abort();
      if (job === mine) job = null;
    },
    watch: (w) => {
      watchers.add(w);
      return () => watchers.delete(w);
    },
  };
  mine.result.catch(() => undefined); // nobody may be watching when it stops
  job = mine;
  return mine;
}

/** Resolves when no video is being made (or `signal` says to stop waiting): a phone encodes one at a time best. */
export async function videosSettled(signal: AbortSignal): Promise<void> {
  if (!job || signal.aborted) return;
  await Promise.race([job.result.catch(() => undefined), new Promise((r) => signal.addEventListener("abort", r, { once: true }))]);
}

/** Someone wants this greeting's video, to send or to save. It counts once, however often they come back to it. */
export function videoWanted(id: string) {
  const making = videoJob(id);
  if (making) {
    if (!making.asked) track("export_started");
    making.asked = true;
    return;
  }
  const video = made.get(id);
  if (!video || video.counted) return;
  track("export_started");
  track("export_completed");
  video.counted = true;
  void store(video);
}
