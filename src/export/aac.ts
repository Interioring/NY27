import {
  AudioBufferSource,
  BlobSource,
  BufferTarget,
  EncodedAudioPacketSource,
  EncodedPacket,
  EncodedPacketSink,
  EncodedVideoPacketSource,
  Input,
  MP4,
  Mp4OutputFormat,
  NullTarget,
  Output,
} from "mediabunny";
import { registerAacEncoder } from "@mediabunny/aac-encoder";
import { MUSIC_SAMPLE_RATE } from "../audio/player.ts";
import { FRAME_US } from "./sound.ts";

/**
 * Our own AAC encoder (FFmpeg's, as WebAssembly, in a worker), for browsers without a working one.
 * About 370 KB, so it is a chunk of its own that only those browsers fetch: import it lazily.
 */
registerAacEncoder();

export async function encodeAac(music: AudioBuffer, bitrate: number): Promise<Uint8Array[]> {
  const frames: Uint8Array[] = [];
  const source = new AudioBufferSource({ codec: "aac", bitrate, onEncodedPacket: (packet) => void frames.push(packet.data) });
  const output = new Output({ format: new Mp4OutputFormat(), target: new NullTarget() }); // only the frames are wanted
  output.addAudioTrack(source);
  await output.start();
  await source.add(music);
  await output.finalize();
  return frames;
}

/** A recorded MP4 has no sound: the same picture, untouched, with the score's AAC frames beside it. */
export async function addSound(silent: Blob, frames: Uint8Array[]): Promise<Blob> {
  const picture = await new Input({ source: new BlobSource(silent), formats: [MP4] }).getPrimaryVideoTrack();
  const codec = await picture?.getCodec();
  const decoderConfig = await picture?.getDecoderConfig();
  if (!picture || !codec || !decoderConfig) throw new Error("The recording has no picture.");
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const video = new EncodedVideoPacketSource(codec);
  const audio = new EncodedAudioPacketSource("aac");
  output.addVideoTrack(video);
  output.addAudioTrack(audio);
  await output.start();
  const adding = (async () => {
    for await (const packet of new EncodedPacketSink(picture).packets()) await video.add(packet, { decoderConfig });
    video.close();
  })();
  const seconds = FRAME_US / 1_000_000;
  // AAC-LC, 48 kHz, stereo (an AudioSpecificConfig)
  const about = { decoderConfig: { codec: "mp4a.40.2", sampleRate: MUSIC_SAMPLE_RATE, numberOfChannels: 2, description: new Uint8Array([0x11, 0x90]) } };
  for (const [i, frame] of frames.entries()) await audio.add(new EncodedPacket(frame, "key", i * seconds, seconds), about);
  audio.close();
  await adding;
  await output.finalize();
  if (!target.buffer) throw new Error("Nothing was written.");
  return new Blob([target.buffer], { type: "video/mp4" });
}
