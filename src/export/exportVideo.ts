import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import type { SceneData } from "../greeting/frame.ts";
import type { Film } from "../greeting/film.ts";
import { MUSIC_SAMPLE_RATE } from "../audio/player.ts";
import { midnightFilm } from "../midnight/film.ts";
import { FRAME_US, encodeSound } from "./sound.ts";

/**
 * Vertical 9:16 MP4 for WhatsApp Status and Instagram Stories.
 *
 * Primary path: WebCodecs H.264 + an MP4 muxer, rendering each frame from the
 * same `draw(t)` the screen uses, so the file matches the greeting exactly and
 * encodes faster than real time. Fallback: MediaRecorder, only when it can
 * record real MP4. Never hands back WebM labelled as MP4.
 */

const FPS = 30;
// Sized for WhatsApp Status and Instagram Stories, which re-compress uploads
// to roughly 1–4 Mbps anyway: ~4.4 MB for the 14 s film at 1080p (it was 9.3 MB
// at 5.5 Mbps with no visible gain once shared). Fewer keyframes spend the same
// budget on picture instead.
const BITRATE_1080 = 2_500_000;
const BITRATE_720 = 1_500_000;
const KEYFRAME_EVERY_S = 5;
/** The size MediaRecorder records at. */
const RECORDED = { width: 720, height: 1280 };

export type ExportMethod = "webcodecs" | "mediarecorder";

interface EncoderChoice {
  config: VideoEncoderConfig;
  width: number;
  height: number;
}

async function pickEncoder(): Promise<EncoderChoice | null> {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") return null;
  const sizes: Array<[number, number, string]> = [
    [1080, 1920, "28"], // level 4.0
    [720, 1280, "1f"], // level 3.1
  ];
  const profiles = ["64", "4d", "42"]; // high, main, baseline
  for (const [width, height, level] of sizes) {
    for (const profile of profiles) {
      const config: VideoEncoderConfig = {
        codec: `avc1.${profile}00${level}`,
        width,
        height,
        bitrate: width >= 1080 ? BITRATE_1080 : BITRATE_720,
        framerate: FPS,
        avc: { format: "avc" },
      };
      try {
        const support = await VideoEncoder.isConfigSupported(config);
        if (support.supported) return { config: support.config ?? config, width, height };
      } catch {
        // try the next configuration
      }
    }
  }
  return null;
}

function recorderMp4Type(): string | null {
  if (typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement === "undefined") return null;
  if (!("captureStream" in HTMLCanvasElement.prototype)) return null;
  for (const type of ["video/mp4;codecs=avc1.42E01F", "video/mp4;codecs=avc1", "video/mp4"]) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return null;
}

export async function detectExport(): Promise<ExportMethod | null> {
  if (await pickEncoder()) return "webcodecs";
  if (recorderMp4Type()) return "mediarecorder";
  return null;
}

export class ExportCancelled extends Error {}

export interface ExportResult {
  blob: Blob;
  /** False when the score could not be made or encoded: the video is then silent. */
  withMusic: boolean;
  width: number;
  height: number;
  /** The film's length, in whole seconds. */
  seconds: number;
}

export async function exportGreetingVideo(
  data: SceneData,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
  film: Film = midnightFilm,
  /**
   * Asked before each frame: true (the film is playing on the page) gives way a little, so playback
   * stays smooth. It may take its time to answer, which holds the video where it is.
   */
  gentle?: () => boolean | Promise<boolean>,
): Promise<ExportResult> {
  await film.loadFonts(data, "video");
  const choice = await pickEncoder();
  if (choice) return encodeWithWebCodecs(film, data, choice, onProgress, signal, gentle);
  const type = recorderMp4Type();
  if (type) {
    const sound = soundOf(film, data);
    const silent = await recordWithMediaRecorder(film, data, type, onProgress, signal);
    const blob = await withSound(silent, await sound);
    return { blob: blob ?? silent, withMusic: Boolean(blob), ...RECORDED, seconds: Math.ceil(film.duration) };
  }
  throw new Error("This browser can't make MP4 video.");
}

/**
 * The film's score as AAC frames; null when there is none to be had. It is composed and encoded while
 * the frames are drawn, not after them: the video is ready seconds sooner.
 */
const soundOf = (film: Film, data: SceneData) =>
  film
    .renderMusic(data)
    .then(encodeSound)
    .catch(() => null);

/** A recording with its sound put in, or null when that can't be done. */
async function withSound(silent: Blob, sound: Uint8Array[] | null): Promise<Blob | null> {
  if (!sound) return null;
  try {
    return await (await import("./aac.ts")).addSound(silent, sound);
  } catch {
    return null;
  }
}

type Picture = Array<[EncodedVideoChunk, EncodedVideoChunkMetadata | undefined]>;

/** The finished MP4. The muxer is never given the browser's own description of the sound: see sound.ts. */
export function joinMp4(picture: Picture, sound: Uint8Array[] | null, width: number, height: number): ArrayBuffer {
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: "avc", width, height, frameRate: FPS },
    ...(sound ? { audio: { codec: "aac" as const, numberOfChannels: 2, sampleRate: MUSIC_SAMPLE_RATE } } : {}),
    fastStart: "in-memory",
    firstTimestampBehavior: "offset",
  });
  for (const [chunk, meta] of picture) muxer.addVideoChunk(chunk, meta);
  sound?.forEach((frame, i) => muxer.addAudioChunkRaw(frame, "key", i * FRAME_US, FRAME_US));
  muxer.finalize();
  return target.buffer;
}

async function encodeWithWebCodecs(
  film: Film,
  data: SceneData,
  { config, width, height }: EncoderChoice,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
  gentle?: () => boolean | Promise<boolean>,
): Promise<ExportResult> {
  const canvas = document.createElement("canvas");
  const renderer = film.create(canvas, "play");
  renderer.showInvite = true; // the video carries no link, so it ends on the address
  renderer.resize(width, height);
  renderer.setData(data);

  const soundReady = soundOf(film, data);
  const picture: Picture = [];
  let failure: unknown = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => void picture.push([chunk, meta]),
    error: (e) => {
      failure = e;
    },
  });
  encoder.configure(config);

  const DURATION = film.duration;
  const total = Math.round(DURATION * FPS);
  const frameUs = 1_000_000 / FPS;
  try {
    for (let i = 0; i < total; i++) {
      if (signal?.aborted) throw new ExportCancelled();
      if (failure) throw failure;
      renderer.draw(i / FPS);
      const frame = new VideoFrame(canvas, { timestamp: Math.round(i * frameUs), duration: Math.round(frameUs) });
      encoder.encode(frame, { keyFrame: i % (FPS * KEYFRAME_EVERY_S) === 0 });
      frame.close();
      while (encoder.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 4));
      if (await gentle?.()) await new Promise((r) => setTimeout(r, 12));
      if (i % 4 === 0) {
        onProgress((i + 1) / total);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    await encoder.flush();
    if (failure) throw failure;
    const sound = await soundReady;
    const mp4 = joinMp4(picture, sound, width, height);
    onProgress(1);
    return { blob: new Blob([mp4], { type: "video/mp4" }), withMusic: Boolean(sound), width, height, seconds: Math.ceil(DURATION) };
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
}

async function recordWithMediaRecorder(
  film: Film,
  data: SceneData,
  mimeType: string,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  const renderer = film.create(canvas, "play");
  renderer.showInvite = true;
  renderer.resize(RECORDED.width, RECORDED.height);
  renderer.setData(data);
  renderer.draw(0);
  const stream = canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: BITRATE_720 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  const done = new Promise<void>((resolve) => (recorder.onstop = () => resolve()));
  recorder.start(250);
  const start = performance.now();
  const DURATION = film.duration;
  await new Promise<void>((resolve, reject) => {
    const tick = () => {
      if (signal?.aborted) {
        recorder.stop();
        reject(new ExportCancelled());
        return;
      }
      const t = (performance.now() - start) / 1000;
      renderer.draw(Math.min(t, DURATION));
      onProgress(Math.min(1, t / DURATION));
      if (t >= DURATION + 0.2) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  recorder.stop();
  await done;
  stream.getTracks().forEach((tr) => tr.stop());
  const type = recorder.mimeType || mimeType;
  if (!type.startsWith("video/mp4")) throw new Error("Recorder did not produce MP4.");
  return new Blob(chunks, { type: "video/mp4" });
}
