// The video's sound: every phone's MP4 has the film's music, whatever its browser's AAC encoder does (src/export/sound.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ours = vi.hoisted(() => ({ calls: 0, frames: 0, fails: false }));
vi.mock("../src/export/aac.ts", () => ({
  encodeAac: async () => {
    ours.calls++;
    if (ours.fails) throw new Error("no WebAssembly");
    return Array.from({ length: ours.frames }, () => new Uint8Array([2]));
  },
}));

import { encodeSound } from "../src/export/sound.ts";
import { joinMp4 } from "../src/export/exportVideo.ts";

const RATE = 48000;
const seconds = 2;
const needed = Math.ceil((RATE * seconds) / 1024);
const music = { length: RATE * seconds, getChannelData: () => new Float32Array(RATE * seconds) } as unknown as AudioBuffer;

/** What Safari said of its stereo AAC until October 2026 (WebKit bug 302253): the inside of an esds box. */
const SAFARI = new Uint8Array([3, 128, 128, 128, 34, 0, 0, 0, 4, 128, 128, 128, 20, 64, 20, 0, 24, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 128, 128, 128, 2, 17, 144, 6, 128, 128, 128, 1, 2]);

/** A browser whose encoder gives `frames` frames, then stops with an error if `fails`. */
function browser({ supported = true, frames = needed, fails = false }) {
  vi.stubGlobal("AudioData", class { close() {} });
  vi.stubGlobal(
    "AudioEncoder",
    class {
      static isConfigSupported = async (config: unknown) => ({ supported, config });
      state = "configured";
      constructor(private readonly init: AudioEncoderInit) {}
      configure() {}
      encode() {}
      async flush() {
        const chunk = { byteLength: 1, copyTo: (to: Uint8Array) => void to.set([1]) } as unknown as EncodedAudioChunk;
        for (let i = 0; i < frames; i++) this.init.output(chunk, { decoderConfig: { codec: "mp4a.40.2", sampleRate: RATE, numberOfChannels: 2, description: SAFARI } });
        if (fails) this.init.error(new DOMException("stopped"));
      }
      close() {
        this.state = "closed";
      }
    },
  );
}

beforeEach(() => void Object.assign(ours, { calls: 0, frames: needed, fails: false }));
afterEach(() => vi.unstubAllGlobals());

describe("the score as AAC", () => {
  it("is the browser's own where it works", async () => {
    browser({});
    const frames = await encodeSound(music);
    expect(frames).toHaveLength(needed);
    expect(frames![0]).toEqual(new Uint8Array([1]));
    expect(ours.calls).toBe(0);
  });

  it("is ours where the browser has no encoder, can't do AAC, stops part way or gives too little", async () => {
    const cases = [() => vi.unstubAllGlobals(), () => browser({ supported: false }), () => browser({ fails: true }), () => browser({ frames: 5 }), () => browser({ frames: 0 })];
    for (const [i, set] of cases.entries()) {
      set();
      expect((await encodeSound(music))?.[0]).toEqual(new Uint8Array([2]));
      expect(ours.calls).toBe(i + 1);
    }
  });

  it("is null, never part of a score, when neither can", async () => {
    ours.frames = 3;
    expect(await encodeSound(music)).toBeNull();
    ours.fails = true;
    expect(await encodeSound(music)).toBeNull();
  });
});

describe("the MP4", () => {
  const has = (file: Uint8Array, bytes: number[]) => file.some((_, i) => bytes.every((b, k) => file[i + k] === b));
  const name = (s: string) => [...s].map((c) => c.charCodeAt(0));
  /** A picture of one frame. */
  const picture = (): Parameters<typeof joinMp4>[0] => {
    class Chunk {
      type = "key";
      timestamp = 0;
      duration = 33_333;
      byteLength = 1;
      copyTo(to: Uint8Array) {
        to.set([9]);
      }
    }
    vi.stubGlobal("EncodedVideoChunk", Chunk);
    return [[new Chunk() as unknown as EncodedVideoChunk, { decoderConfig: { codec: "avc1.640028", codedWidth: 1080, codedHeight: 1920, description: new Uint8Array([1, 100, 0, 40]) } }]];
  };

  it("describes its sound as 48 kHz stereo AAC-LC, whatever Safari said", async () => {
    browser({});
    const file = new Uint8Array(joinMp4(picture(), await encodeSound(music), 1080, 1920));
    expect(has(file, name("mp4a"))).toBe(true);
    expect(has(file, [0x05, 0x80, 0x80, 0x80, 2, 0x11, 0x90])).toBe(true); // the AudioSpecificConfig
    expect(has(file, [...SAFARI])).toBe(false);
  });

  it("has no sound track at all when there is no sound", () => {
    expect(has(new Uint8Array(joinMp4(picture(), null, 1080, 1920)), name("mp4a"))).toBe(false);
  });
});
