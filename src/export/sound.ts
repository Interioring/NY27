import { MUSIC_SAMPLE_RATE } from "../audio/player.ts";

/**
 * The film's score as AAC, the only sound WhatsApp and Instagram play in an MP4 on every phone.
 *
 * The browser's own encoder comes first. Where there is none (an iPhone before iOS 26, Firefox,
 * Chrome on Linux), or it stops part way, ours does the work (aac.ts), fetched only then.
 *
 * Only the encoded frames are taken from the browser, never what it says about them: up to October
 * 2026 Safari described its AAC wrongly (WebKit bug 302253), and an MP4 carrying that description is
 * silent, though the page believes it has music. The muxer writes the right one by itself.
 */

/** Samples in one AAC-LC frame, whoever encodes it. */
const FRAME = 1024;
/** How long one frame lasts, in microseconds. */
export const FRAME_US = (FRAME / MUSIC_SAMPLE_RATE) * 1_000_000;

const CONFIG = { codec: "mp4a.40.2", sampleRate: MUSIC_SAMPLE_RATE, numberOfChannels: 2, bitrate: 128_000 } satisfies AudioEncoderConfig;

/** The score's AAC frames in order, one every `FRAME_US`; null when it can't be encoded here at all. */
export async function encodeSound(music: AudioBuffer): Promise<Uint8Array[] | null> {
  // all of the score, not the part before an encoder gave up
  const whole = (frames: Uint8Array[]) => frames.length * FRAME >= music.length;
  try {
    const frames = await byBrowser(music);
    if (whole(frames)) return frames;
  } catch {
    // ours, then
  }
  try {
    const { encodeAac } = await import("./aac.ts");
    const frames = await encodeAac(music, CONFIG.bitrate);
    return whole(frames) ? frames : null;
  } catch {
    return null;
  }
}

/** By the browser's encoder: no frames when it has none for AAC. */
async function byBrowser(music: AudioBuffer): Promise<Uint8Array[]> {
  if (typeof AudioEncoder === "undefined" || typeof AudioData === "undefined") return [];
  if (!(await AudioEncoder.isConfigSupported(CONFIG)).supported) return [];
  const frames: Uint8Array[] = [];
  let failure: unknown = null;
  const encoder = new AudioEncoder({
    output: (chunk) => {
      const frame = new Uint8Array(chunk.byteLength);
      chunk.copyTo(frame);
      frames.push(frame);
    },
    error: (e) => {
      failure = e;
    },
  });
  try {
    encoder.configure(CONFIG);
    const block = 4800;
    const left = music.getChannelData(0);
    const right = music.getChannelData(1);
    for (let start = 0; start < music.length && !failure; start += block) {
      const n = Math.min(block, music.length - start);
      const planar = new Float32Array(n * 2);
      planar.set(left.subarray(start, start + n), 0);
      planar.set(right.subarray(start, start + n), n);
      const data = new AudioData({
        format: "f32-planar",
        sampleRate: MUSIC_SAMPLE_RATE,
        numberOfFrames: n,
        numberOfChannels: 2,
        timestamp: Math.round((start / MUSIC_SAMPLE_RATE) * 1_000_000),
        data: planar,
      });
      encoder.encode(data);
      data.close();
    }
    await encoder.flush();
    if (failure) throw failure;
    return frames;
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
}
