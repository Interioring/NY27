/**
 * Each business film style's own music (the user's request, 14 Dec 2026: "each style its
 * own"). The Midnight Mandala keeps the site's score (score.ts). Like it, these are
 * original, synthesised in the browser, seeded, and keyed to the film's timeline, so the
 * page and the exported MP4 carry the same sound.
 *
 * Every score has the same shape as the film: a quiet opening that counts towards
 * midnight, a midnight sound of its own, then its tune and rhythm, a flourish as the
 * logo arrives and as the name blooms, and a last chord at the sign-off.
 */
import { mulberry32 } from "../greeting/random.ts";
import { MUSIC_SAMPLE_RATE } from "../audio/player.ts";
import type { FilmStyleId } from "../../shared/filmStyles.ts";
import { DURATION, MIDNIGHT, PHYSICS, T, filmBursts, hourTimes } from "./timeline.ts";
import { FILM_STYLE_SCENES, fireworksFrom } from "./styles.ts";
import { bell, celesta, firework, hz, makeImpulse, makeNoise, pad, tick, type Ctx } from "./score.ts";

export type Instrument = "piano" | "brass" | "square" | "flute" | "pluck" | "glass" | "marimba" | "toy" | "celesta";
type Beat = "none" | "brush" | "march" | "synth" | "frame" | "royal" | "clap" | "pop";

export interface StyleScore {
  /** MIDI note of the key's root (60 is middle C). */
  key: number;
  bpm: number;
  /** Semitones above the key for each chord from midnight, one chord to a bar; the last is home. */
  chords: number[][];
  lead: Instrument;
  /** The tune: [beats after the downbeat, semitones above the key, length in beats]. */
  tune: Array<[number, number, number]>;
  beat: Beat;
  bass: "none" | "walk" | "pulse" | "long";
  /** How loud and how bright the pad is. */
  pad: [number, number];
  room: number;
}

export const STYLE_SCORES: Record<Exclude<FilmStyleId, "mandala">, StyleScore> = {
  // Champagne Toast: a swinging lounge piano with brushes and a walking bass, in F
  toast: {
    key: 65, bpm: 112, lead: "piano", beat: "brush", bass: "walk", pad: [0.07, 1800], room: 0.2,
    chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [-10, -7, -3, 0], [-5, -1, 2, 5], [0, 4, 7, 9]],
    tune: [[0, 16, 1], [1.66, 14, 0.4], [2, 12, 1], [3, 9, 1], [4.66, 7, 0.4], [5, 9, 1], [6, 12, 2], [8, 17, 1], [9.66, 16, 0.4], [10, 14, 1], [11, 11, 1]],
  },
  // Golden Doors: a stately brass fanfare over timpani and strings, in B flat
  doors: {
    key: 58, bpm: 84, lead: "brass", beat: "march", bass: "long", pad: [0.16, 2400], room: 0.42,
    chords: [[0, 4, 7], [5, 9, 12], [-3, 0, 4], [7, 11, 14], [0, 4, 7, 12]],
    tune: [[0, 12, 0.75], [0.75, 12, 0.25], [1, 19, 2], [3, 17, 0.5], [3.5, 16, 0.5], [4, 17, 2], [6, 16, 1], [7, 14, 1], [8, 19, 2]],
  },
  // City Windows: synthwave, a four-on-the-floor kick and a square lead, in A minor
  windows: {
    key: 57, bpm: 122, lead: "square", beat: "synth", bass: "pulse", pad: [0.11, 3600], room: 0.22,
    chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5], [0, 3, 7, 12]],
    tune: [[0, 12, 0.5], [0.75, 15, 0.5], [1.5, 19, 1], [3, 17, 0.5], [3.5, 15, 0.5], [4, 12, 1.5], [6, 15, 0.5], [6.5, 17, 0.5], [7, 19, 1], [8, 24, 2], [10, 22, 1]],
  },
  // Sky Lanterns: a breathy flute over plucked strings and a frame drum, pentatonic in G
  lanterns: {
    key: 67, bpm: 76, lead: "flute", beat: "frame", bass: "long", pad: [0.08, 1400], room: 0.48,
    chords: [[0, 7, 12], [-3, 4, 9], [-5, 2, 7], [-7, 0, 5], [0, 7, 12, 16]],
    tune: [[0, 7, 1.5], [1.5, 9, 0.5], [2, 12, 2], [4, 14, 1], [5, 12, 0.5], [5.5, 9, 0.5], [6, 7, 2]],
  },
  // Constellation: slow glass chimes drifting over a wide Lydian pad, in E
  stars: {
    key: 64, bpm: 68, lead: "glass", beat: "none", bass: "long", pad: [0.15, 2600], room: 0.6,
    chords: [[0, 4, 7, 11], [2, 6, 9], [-3, 0, 4, 7], [-5, -1, 2, 6], [0, 4, 7, 14]],
    tune: [[0, 19, 1], [0.5, 23, 1], [1, 26, 2], [2.5, 18, 1], [3, 21, 2], [4.5, 16, 1], [5, 19, 1], [5.5, 30, 2]],
  },
  // Firework Crown: a royal fanfare with snare rolls and timpani, in C
  crown: {
    key: 60, bpm: 100, lead: "brass", beat: "royal", bass: "pulse", pad: [0.13, 3000], room: 0.34,
    chords: [[0, 4, 7], [-7, -3, 0], [-5, -1, 2], [-3, 0, 4], [0, 4, 7, 12]],
    tune: [[0, 7, 0.33], [0.33, 7, 0.33], [0.66, 7, 0.34], [1, 12, 1.5], [2.5, 16, 0.5], [3, 19, 2], [5, 17, 0.5], [5.5, 16, 0.5], [6, 14, 1], [7, 19, 1], [8, 24, 2]],
  },
  // Calendar Flip: a bouncy marimba with hand claps, in D
  calendar: {
    key: 62, bpm: 124, lead: "marimba", beat: "clap", bass: "walk", pad: [0.05, 1600], room: 0.16,
    chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [2, 5, 9], [0, 4, 7, 12]],
    tune: [[0, 12, 0.5], [0.5, 16, 0.5], [1, 19, 0.5], [2, 16, 0.5], [2.5, 19, 0.5], [3, 24, 1], [4, 17, 0.5], [4.5, 21, 0.5], [5, 24, 1], [6, 23, 0.5], [6.5, 19, 0.5], [7, 16, 1], [8, 14, 0.5], [8.5, 17, 0.5], [9, 21, 1], [10, 24, 2]],
  },
  // Gift Unwrap: a toy piano with a shaker and pops, in E flat
  gift: {
    key: 63, bpm: 132, lead: "toy", beat: "pop", bass: "pulse", pad: [0.06, 2200], room: 0.22,
    chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2], [0, 4, 7, 12]],
    tune: [[0, 19, 0.5], [0.5, 16, 0.5], [1, 19, 0.5], [1.5, 24, 1], [3, 21, 0.5], [3.5, 16, 0.5], [4, 21, 1.5], [6, 17, 0.5], [6.5, 21, 0.5], [7, 24, 1], [8, 23, 0.5], [8.5, 19, 0.5], [9, 26, 1], [10, 24, 2]],
  },
  // Moon Arch: a slow harp lullaby over water, in D flat
  moon: {
    key: 61, bpm: 60, lead: "pluck", beat: "none", bass: "long", pad: [0.12, 1200], room: 0.55,
    chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2], [0, 4, 7, 11]],
    tune: [[0, 16, 1], [0.66, 12, 0.5], [1, 19, 1.5], [2.5, 16, 0.5], [3, 21, 1.5], [4.5, 17, 0.5], [5, 14, 1], [5.66, 11, 0.5]],
  },
};

/** An oscillator shaped by a rise and a fall: the start of most voices here. */
function tone(ctx: Ctx, out: AudioNode, t: number, f: number, gain: number, attack: number, dur: number, type: OscillatorType, detune = 0) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.detune.value = detune;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.02, dur));
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
  return o;
}

/** Filtered noise with a falling loudness; the filter may sweep. */
function hiss(ctx: Ctx, out: AudioNode, noise: AudioBuffer, t: number, dur: number, gain: number, type: BiquadFilterType, from: number, to = from, q = 1, attack = 0.004) {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(out);
  src.start(t, (t * 0.37) % 2);
  src.stop(t + dur + 0.02);
}

/** A low drum: a sine dropping in pitch. */
function drum(ctx: Ctx, out: AudioNode, t: number, from: number, to: number, gain: number, dur: number) {
  const o = tone(ctx, out, t, from, gain, 0.005, dur, "sine");
  o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.7);
}

function play(ctx: Ctx, out: AudioNode, noise: AudioBuffer, voice: Instrument, t: number, midi: number, dur: number, gain: number) {
  const f = hz(midi);
  switch (voice) {
    case "piano":
      tone(ctx, out, t, f, gain, 0.006, dur + 0.8, "triangle");
      tone(ctx, out, t, f * 2, gain * 0.25, 0.004, dur + 0.3, "sine");
      tone(ctx, out, t, f, gain * 0.3, 0.004, dur, "sine", 7);
      break;
    case "brass": {
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.Q.value = 1.2;
      lp.frequency.setValueAtTime(f, t);
      lp.frequency.linearRampToValueAtTime(f * 6, t + 0.09);
      lp.frequency.linearRampToValueAtTime(f * 3, t + dur);
      lp.connect(out);
      for (const cents of [-9, 0, 9]) tone(ctx, lp, t, f, gain * 0.42, 0.05, dur + 0.35, "sawtooth", cents);
      break;
    }
    case "square": {
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 2600;
      lp.connect(out);
      tone(ctx, lp, t, f, gain * 0.55, 0.008, dur + 0.25, "square", -6);
      tone(ctx, lp, t, f, gain * 0.4, 0.008, dur + 0.25, "sawtooth", 8);
      break;
    }
    case "flute": {
      const o = tone(ctx, out, t, f, gain * 1.2, 0.12, dur + 0.3, "sine");
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.2;
      const depth = ctx.createGain();
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(f * 0.012, t + 0.4);
      lfo.connect(depth).connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.35);
      hiss(ctx, out, noise, t, dur, gain * 0.25, "bandpass", f * 2, f * 2, 8, 0.1);
      break;
    }
    case "pluck":
      for (const [h, g] of [[1, 1], [2, 0.4], [3, 0.18]]) tone(ctx, out, t, f * h!, gain * g!, 0.003, (dur + 1.4) / h!, "sine");
      break;
    case "glass":
      bell(ctx, out, t, f, gain * 0.8, dur + 1.8, 3.01);
      break;
    case "marimba":
      tone(ctx, out, t, f, gain * 1.2, 0.002, 0.42, "sine");
      tone(ctx, out, t, f * 3.93, gain * 0.3, 0.002, 0.09, "sine");
      break;
    case "toy":
      tone(ctx, out, t, f, gain, 0.002, 0.7, "triangle");
      tone(ctx, out, t, f * 5.4, gain * 0.18, 0.001, 0.12, "sine");
      break;
    case "celesta":
      celesta(ctx, out, t, f, gain, dur + 1);
  }
}

/** One beat of the style's rhythm, `i` counting from midnight. */
function rhythm(ctx: Ctx, out: AudioNode, noise: AudioBuffer, kind: Beat, t: number, i: number, sec: number) {
  switch (kind) {
    case "brush": // ride on the beat and its swung off-beat, brush on two and four
      hiss(ctx, out, noise, t, 0.12, 0.035, "highpass", 7000);
      hiss(ctx, out, noise, t + sec * 0.66, 0.06, 0.02, "highpass", 8000);
      if (i % 2) hiss(ctx, out, noise, t, 0.2, 0.07, "bandpass", 2400, 1200, 0.8, 0.03);
      break;
    case "march":
      if (i % 4 === 0) drum(ctx, out, t, 92, 62, 0.3, 0.9);
      if (i % 4 === 2) drum(ctx, out, t, 70, 48, 0.2, 0.7);
      break;
    case "synth":
      drum(ctx, out, t, 130, 45, 0.34, 0.28);
      hiss(ctx, out, noise, t + sec / 2, 0.05, 0.05, "highpass", 8500);
      if (i % 2) hiss(ctx, out, noise, t, 0.18, 0.13, "bandpass", 1800, 1500, 0.9);
      break;
    case "frame":
      if (i % 2 === 0) drum(ctx, out, t, 120, 80, 0.13, 0.5);
      else hiss(ctx, out, noise, t + sec / 2, 0.09, 0.03, "bandpass", 900, 600, 2);
      break;
    case "royal":
      if (i % 4 === 0) drum(ctx, out, t, 110, 66, 0.3, 0.8);
      hiss(ctx, out, noise, t, 0.09, 0.07, "bandpass", 3200, 2600, 0.8);
      if (i % 4 === 3) for (let r = 1; r < 6; r++) hiss(ctx, out, noise, t + (r * sec) / 6, 0.06, 0.035, "bandpass", 3000, 2600, 0.8);
      break;
    case "clap":
      drum(ctx, out, t, 150, 80, i % 2 ? 0 : 0.2, 0.2);
      if (i % 2) for (const d of [0, 0.011, 0.023]) hiss(ctx, out, noise, t + d, 0.09, 0.09, "bandpass", 1500, 1300, 1.4);
      hiss(ctx, out, noise, t + sec / 2, 0.04, 0.03, "highpass", 6500);
      break;
    case "pop":
      for (let s = 0; s < 4; s++) hiss(ctx, out, noise, t + (s * sec) / 4, 0.045, s % 2 ? 0.018 : 0.032, "highpass", 6000);
      if (i % 2) drum(ctx, out, t, 320, 620, 0.12, 0.09);
      else drum(ctx, out, t, 140, 60, 0.2, 0.22);
      break;
    case "none":
  }
}

/** What the style sounds like before midnight, and the moment itself. */
function scenery(ctx: Ctx, out: AudioNode, noise: AudioBuffer, id: keyof typeof STYLE_SCORES, key: number) {
  const rand = mulberry32(2027 + key);
  const M = MIDNIGHT;
  switch (id) {
    case "toast": // glasses filling, then the cork, the clink and the fizz
      for (let t = 1; t < M - 0.3; t += 0.09 + rand() * 0.22) tone(ctx, out, t, 1500 + rand() * 2200, 0.014, 0.002, 0.05, "sine");
      drum(ctx, out, M - 0.02, 700, 160, 0.4, 0.12);
      bell(ctx, out, M + 0.12, 2637, 0.13, 2.2, 2.41);
      bell(ctx, out, M + 0.19, 3136, 0.1, 2, 2.41);
      hiss(ctx, out, noise, M + 0.05, 2.4, 0.07, "highpass", 5200, 9000, 1, 0.1);
      break;
    case "doors": // a deep rumble as they part, and a wash of light
      hiss(ctx, out, noise, 3.6, M - 3.2, 0.16, "lowpass", 90, 420, 1, 1.4);
      drum(ctx, out, M, 70, 34, 0.55, 1.8);
      hiss(ctx, out, noise, M, 2.2, 0.08, "bandpass", 500, 5200, 0.7, 0.9);
      break;
    case "windows": // the lights cut out, then everything comes on at once
      tone(ctx, out, M - 0.05, 440, 0.16, 0.01, 0.34, "sawtooth").frequency.exponentialRampToValueAtTime(40, M + 0.28);
      drum(ctx, out, M + 0.34, 160, 36, 0.6, 1);
      hiss(ctx, out, noise, M + 0.34, 1.4, 0.12, "highpass", 2500, 9000);
      break;
    case "lanterns": // night wind, then a gong as they are let go
      hiss(ctx, out, noise, 0.1, 9, 0.035, "bandpass", 380, 760, 1.6, 3);
      bell(ctx, out, M, 110, 0.3, 4.5, 1.48);
      for (let i = 0; i < 14; i++) celesta(ctx, out, M + 0.2 + i * 0.14, hz(key + 19 + [0, 2, 4, 7, 9][i % 5]!), 0.02, 0.9);
      break;
    case "stars": // a shooting star
      hiss(ctx, out, noise, M - 0.5, 1.2, 0.11, "bandpass", 8000, 700, 6, 0.4);
      for (let i = 0; i < 9; i++) bell(ctx, out, M + i * 0.07, hz(key + 36 - i * 2), 0.035, 1.6, 3.01);
      break;
    case "crown": // a snare roll up to a cymbal crash
      for (let t = 3.8, g = 0.01; t < M; t += 0.055, g += 0.0025) hiss(ctx, out, noise, t, 0.07, g, "bandpass", 2800, 2800, 0.8);
      hiss(ctx, out, noise, M, 2.6, 0.17, "highpass", 3200, 6000);
      drum(ctx, out, M, 100, 50, 0.5, 1.4);
      break;
    case "calendar": // pages riffling, the old one torn off
      for (let t = 0.8, gap = 0.55; t < M - 0.4; t += gap, gap = Math.max(0.09, gap * 0.86)) hiss(ctx, out, noise, t, 0.11, 0.07, "bandpass", 1400, 4200, 1.2, 0.02);
      hiss(ctx, out, noise, M, 0.42, 0.2, "bandpass", 900, 5200, 0.7, 0.02);
      drum(ctx, out, M + 0.4, 180, 90, 0.3, 0.2);
      break;
    case "gift": // the ribbon pulled, the lid popping off
      hiss(ctx, out, noise, M - 0.55, 0.5, 0.09, "bandpass", 1200, 5200, 3, 0.2);
      drum(ctx, out, M, 220, 700, 0.45, 0.14);
      for (let i = 0; i < 12; i++) play(ctx, out, noise, "toy", M + 0.06 + i * 0.045, key + 12 + [0, 4, 7][i % 3]! + 12 * Math.floor(i / 6), 0.3, 0.035);
      break;
    case "moon": // water lapping, and one soft deep bell
      for (let t = 0.2; t < DURATION - 1.5; t += 2.3) hiss(ctx, out, noise, t, 2.2, 0.045, "lowpass", 700, 250, 0.7, 1);
      bell(ctx, out, M, hz(key - 12), 0.18, 5, 2.0);
      break;
  }
}

/** The whole score on a context of its own. */
function compose(ctx: Ctx, id: keyof typeof STYLE_SCORES) {
  const s = STYLE_SCORES[id];
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, 0);
  master.gain.linearRampToValueAtTime(1.3, 0.5);
  master.gain.setValueAtTime(1.3, DURATION - 1.3);
  master.gain.linearRampToValueAtTime(0, DURATION);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 4;
  master.connect(comp).connect(ctx.destination);
  const reverb = ctx.createConvolver();
  reverb.buffer = makeImpulse(ctx, 3.2);
  const wet = ctx.createGain();
  wet.gain.value = s.room;
  reverb.connect(wet).connect(master);
  const bus = ctx.createGain();
  bus.connect(master);
  bus.connect(reverb);
  const noise = makeNoise(ctx, 3, 27);
  const beat = 60 / s.bpm;
  const [padGain, bright] = s.pad;
  const home = s.chords.at(-1)!.map((n) => s.key - 12 + n);

  // The opening: the home chord, held back, its notes picked out one by one.
  pad(ctx, bus, 0.1, MIDNIGHT - 0.2, home.slice(0, 3), padGain * 0.9, [bright * 0.3, bright * 0.7]);
  for (let i = 0; 0.5 + i * beat < MIDNIGHT - 1; i++) play(ctx, bus, noise, s.lead, 0.5 + i * beat, home[i % home.length]! + 12, beat * 0.6, 0.035);
  // the hours, more quietly than the mandala's clock
  hourTimes()
    .slice(6, 11)
    .forEach((t, i) => tick(ctx, bus, noise, t, 0.025 + i * 0.006));

  scenery(ctx, bus, noise, id, s.key);

  // After midnight: the chords, the bass, the rhythm and the tune, up to the sign-off.
  const start = MIDNIGHT + 0.4;
  const end = T.closing[0];
  const bar = (end - start) / (s.chords.length - 1);
  s.chords.forEach((chord, c) => {
    const at = c === s.chords.length - 1 ? end : start + c * bar;
    const dur = c === s.chords.length - 1 ? DURATION - end : bar;
    pad(ctx, bus, at, dur, chord.map((n) => s.key - 12 + n), padGain, [bright * 0.7, bright]);
    const root = s.key - 24 + chord[0]!;
    if (s.bass === "long") tone(ctx, bus, at, hz(root), 0.11, 0.08, dur + 0.3, "sine");
    else if (s.bass !== "none" && c < s.chords.length - 1) {
      for (let i = 0; i * beat < dur - 0.05; i++) {
        const step = s.bass === "walk" ? chord[i % chord.length]! - chord[0]! : i % 4 === 3 ? 12 : 0;
        const t = at + i * beat;
        tone(ctx, bus, t, hz(root + step), 0.13, 0.01, beat * 0.9, s.bass === "pulse" ? "triangle" : "sine");
        if (s.bass === "pulse") tone(ctx, bus, t + beat / 2, hz(root + step), 0.08, 0.01, beat * 0.45, "triangle");
      }
    }
  });
  for (let i = 0; start + i * beat < end - 0.1; i++) rhythm(ctx, bus, noise, s.beat, start + i * beat, i, beat);
  for (const [at, note, len] of s.tune) {
    const t = start + at * beat;
    if (t < end - 0.15) play(ctx, bus, noise, s.lead, t, s.key + note, len * beat, 0.085);
  }

  // The logo arrives, the name blooms: a run up the chord in the style's own voice.
  const land = FILM_STYLE_SCENES[id]!.reveal.land;
  const run = (t: number, gain: number) => [0, 4, 7, 12, 16].forEach((_, i) => play(ctx, bus, noise, s.lead, t + i * 0.055, home[i % home.length]! + 12 * (1 + Math.floor(i / home.length)), 0.5, gain));
  run(land - 0.3, 0.035);
  if (id === "calendar") drum(ctx, bus, land, 120, 50, 0.45, 0.35); // the seal
  run(T.name[0], 0.045);

  // Fireworks only where the film draws them (the crown).
  const from = fireworksFrom(id, true);
  filmBursts(1).forEach((b, i) => {
    if (from === null || b.at < from) return;
    firework(ctx, bus, noise, b.at, PHYSICS[b.kind].life, 0.12, b.kind === "crackle" ? 0.045 : 0.022, 900 + i * 37);
  });

  // The sign-off: the home chord, rung.
  home.forEach((n, i) => play(ctx, bus, noise, s.lead, end + i * 0.07, n + 12, 2, 0.06));
  bell(ctx, bus, end, hz(s.key + 12), 0.05, 2.8, 2.0);
}

const cached = new Map<string, Promise<AudioBuffer>>();

/** A style's score, composed once. */
export function renderStyleMusic(id: Exclude<FilmStyleId, "mandala">): Promise<AudioBuffer> {
  const known = cached.get(id);
  if (known) return known;
  const job = (async () => {
    const ctx = new OfflineAudioContext(2, Math.ceil(DURATION * MUSIC_SAMPLE_RATE), MUSIC_SAMPLE_RATE);
    compose(ctx, id);
    const sound = await ctx.startRendering();
    // The styles are levelled to one loudness, with headroom left for the loudest hit.
    let sum = 0;
    let peak = 0;
    for (let ch = 0; ch < sound.numberOfChannels; ch++) {
      for (const v of sound.getChannelData(ch)) {
        sum += v * v;
        peak = Math.max(peak, Math.abs(v));
      }
    }
    const rms = Math.sqrt(sum / (sound.length * sound.numberOfChannels));
    const scale = Math.min(0.08 / (rms || 1), 0.95 / (peak || 1));
    for (let ch = 0; ch < sound.numberOfChannels; ch++) {
      const d = sound.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] = d[i]! * scale;
    }
    return sound;
  })();
  cached.set(id, job);
  job.catch(() => cached.delete(id));
  return job;
}
