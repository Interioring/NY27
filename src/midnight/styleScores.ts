/**
 * Each business film style's own music (the user's request, 14 Dec 2026: "each style its
 * own"): the rooms (the project films of 21 Dec 2026 and Interioring's own three among them), and the earlier
 * styles for greetings already made in them. The Midnight Mandala keeps the site's score
 * (score.ts). Like it, these are original, synthesised in the browser, seeded, and keyed to
 * the film's timeline, so the page and the exported MP4 carry the same sound.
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
import { PASSES, PEEL, SWINGS } from "./project/trendTimes.ts";
import { bell, celesta, firework, hz, makeImpulse, makeNoise, pad, tick, type Ctx } from "./score.ts";

export type Instrument = "piano" | "brass" | "square" | "flute" | "pluck" | "glass" | "marimba" | "toy" | "celesta" | "vibe" | "epiano";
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
  /** When the opening's notes stop, for a film that holds its breath before the first hour; without, they run on into the hours. */
  hush?: number;
  /** The twelve hours as they light, each with its own sound and note (semitones above the key); without, five quiet ticks. */
  hours?: { voice: Instrument | "tick" | "water" | "match" | "taps" | "pencil" | "fit" | "lamp"; notes: number[] };
}

export const STYLE_SCORES: Record<Exclude<FilmStyleId, "mandala">, StyleScore> = {
  // ——— The studio's ten rooms ———
  // Drawing Set: a clear piano over a ticking drafting clock, in F
  drawing: {
    key: 65, bpm: 72, lead: "piano", beat: "none", bass: "long", pad: [0.1, 1500], room: 0.3, hours: { voice: "tick", notes: [] },
    chords: [[0, 4, 7, 11], [4, 7, 11, 14], [-3, 0, 4, 7], [-7, -3, 0, 4], [0, 4, 7, 11]],
    tune: [[0, 12, 1], [1, 16, 0.5], [1.5, 19, 1.5], [3, 23, 1], [4, 21, 0.5], [4.5, 19, 1], [5.5, 16, 1]],
  },
  // Travertine Threshold: warm plucked strings in D, one note up the scale for each hour
  threshold: {
    key: 62, bpm: 70, lead: "pluck", beat: "none", bass: "long", pad: [0.14, 1600], room: 0.45, hours: { voice: "pluck", notes: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26] },
    chords: [[0, 4, 7, 12], [-3, 0, 4, 9], [-7, -3, 0, 5], [-5, -1, 2, 7], [0, 4, 7, 12]],
    tune: [[0, 16, 1], [1, 19, 0.5], [1.5, 24, 1.5], [3, 21, 1], [4, 19, 1], [5, 14, 0.5], [5.5, 16, 1]],
  },
  // Pendant Hour: a vibraphone, each globe's light a note, in E
  pendant: {
    key: 64, bpm: 66, lead: "vibe", beat: "none", bass: "long", pad: [0.11, 2400], room: 0.5, hours: { voice: "vibe", notes: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26] },
    chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 7], [0, 4, 7, 11]],
    tune: [[0, 19, 1], [1, 23, 1], [2, 16, 0.5], [2.5, 19, 1], [3.5, 14, 0.5], [4, 12, 1], [5, 16, 1]],
  },
  // Lime Plaster: a marimba over a soft frame drum, in C minor turning home
  plaster: {
    key: 60, bpm: 80, lead: "marimba", beat: "frame", bass: "long", pad: [0.14, 900], room: 0.35, hours: { voice: "marimba", notes: [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27] },
    chords: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 8], [0, 3, 7, 10]],
    tune: [[0, 12, 0.5], [0.5, 15, 0.5], [1, 19, 1], [2, 22, 0.5], [2.5, 19, 0.5], [3, 17, 1], [4, 15, 0.5], [4.5, 14, 0.5], [5, 12, 1], [6, 19, 1]],
  },
  // Brass Inlay: celesta and glass over a singing bowl, in G
  inlay: {
    key: 67, bpm: 64, lead: "celesta", beat: "none", bass: "long", pad: [0.13, 2200], room: 0.55, hours: { voice: "glass", notes: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26] },
    chords: [[-12, -5, 0, 4], [-15, -8, -3, 0], [-7, -3, 0, 7], [-5, -1, 2, 7], [0, 4, 7, 12]],
    tune: [[0, 12, 1], [0.75, 16, 0.5], [1.5, 19, 1.5], [3, 21, 1], [4, 19, 0.5], [4.5, 16, 1]],
  },
  // Courtyard Light: a flute over water drops, in A minor
  courtyard: {
    key: 57, bpm: 66, lead: "flute", beat: "none", bass: "long", pad: [0.1, 1800], room: 0.5, hours: { voice: "water", notes: [12, 14, 15, 17, 19, 21, 22, 24, 26, 27, 29, 31] },
    chords: [[0, 3, 7, 10], [5, 9, 12, 15], [-2, 2, 5, 9], [0, 3, 7, 12]],
    tune: [[0, 19, 1.5], [1.5, 22, 0.5], [2, 24, 1.5], [3.5, 21, 0.5], [4, 19, 1], [5, 15, 1.2]],
  },
  // Material Board: a brisk muted marimba, the samples tapping down, in B flat
  board: {
    key: 58, bpm: 96, lead: "marimba", beat: "brush", bass: "walk", pad: [0.08, 1400], room: 0.25, hours: { voice: "taps", notes: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26] },
    chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [5, 9, 12, 16], [7, 11, 14, 17], [0, 4, 7, 11]],
    tune: [[0, 12, 0.5], [0.5, 16, 0.5], [1.5, 19, 0.5], [2, 23, 1], [3, 21, 0.5], [3.5, 19, 0.5], [4.5, 17, 0.5], [5, 21, 1], [6, 23, 0.5], [6.5, 19, 0.5], [7, 16, 1], [8, 12, 1]],
  },
  // Candlelit Table: a low plucked serenade in E, a match struck for each hour
  table: {
    key: 64, bpm: 84, lead: "pluck", beat: "frame", bass: "long", pad: [0.1, 1300], room: 0.3, hours: { voice: "match", notes: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26] },
    chords: [[-12, -5, 0, 3], [-4, 0, 3, 7], [-9, -5, -2, 3], [-2, 2, 5, 10], [0, 3, 7, 12]],
    tune: [[0, 12, 0.66], [0.66, 15, 0.34], [1, 19, 1], [2, 17, 0.66], [2.66, 15, 0.34], [3, 14, 1], [4, 15, 0.66], [4.66, 19, 0.34], [5, 24, 1.5], [7, 19, 1]],
  },
  // Fluted Reveal: an electric piano in D flat, and the panels' long sweep
  fluted: {
    key: 61, bpm: 72, lead: "epiano", beat: "brush", bass: "walk", pad: [0.13, 2000], room: 0.45, hours: { voice: "epiano", notes: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26] },
    chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 9], [0, 4, 7, 11]],
    tune: [[0, 16, 1], [1.5, 14, 0.5], [2, 19, 1], [3, 23, 0.5], [3.5, 21, 1], [4.5, 19, 0.5], [5, 16, 1.2]],
  },
  // Twelve Steps: a piano that climbs a step for every hour, in C
  stairs: {
    key: 60, bpm: 76, lead: "piano", beat: "none", bass: "long", pad: [0.11, 1700], room: 0.38, hours: { voice: "piano", notes: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19] },
    chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 7], [0, 4, 7, 11]],
    tune: [[0, 12, 0.5], [0.5, 14, 0.5], [1, 16, 0.5], [1.5, 19, 1.5], [3, 21, 0.5], [3.5, 23, 0.5], [4, 24, 2], [6, 19, 1]],
  },
  // ——— The six project films (21 Dec 2026) ———
  // Concept Sketch: a toy piano over brushed shading, a marker dab tapped for each hour, in G
  sketch: {
    key: 67, bpm: 88, lead: "toy", beat: "brush", bass: "walk", pad: [0.08, 1600], room: 0.28, hours: { voice: "taps", notes: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26] },
    chords: [[0, 4, 7, 12], [-3, 0, 4, 9], [-7, -3, 0, 5], [-5, -1, 2, 7], [0, 4, 7, 12]],
    tune: [[0, 12, 0.5], [0.5, 14, 0.5], [1, 16, 1], [2, 19, 0.5], [2.5, 16, 0.5], [3, 14, 1], [4, 12, 0.5], [4.5, 16, 0.5], [5, 19, 1], [6, 24, 1.5]],
  },
  // Floor Plan: a celesta over a soft pulse, each ceiling light a glass note, in A
  plan: {
    key: 69, bpm: 78, lead: "celesta", beat: "none", bass: "pulse", pad: [0.12, 2000], room: 0.45, hours: { voice: "glass", notes: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26] },
    chords: [[0, 4, 7, 11], [2, 5, 9, 12], [-3, 0, 4, 7], [-5, -1, 2, 7], [0, 4, 7, 11]],
    tune: [[0, 16, 1], [1, 19, 0.5], [1.5, 21, 1], [2.5, 23, 0.5], [3, 24, 1.5], [4.5, 21, 0.5], [5, 19, 1], [6, 16, 1]],
  },
  // Colour of the Year: a bright marimba, a note up the scale for each shade, in D
  fandeck: {
    key: 62, bpm: 100, lead: "marimba", beat: "pop", bass: "walk", pad: [0.08, 1800], room: 0.25, hours: { voice: "marimba", notes: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19] },
    chords: [[0, 4, 7, 11], [5, 9, 12, 16], [-3, 0, 4, 7], [7, 11, 14, 17], [0, 4, 7, 12]],
    tune: [[0, 12, 0.5], [0.5, 16, 0.5], [1, 19, 0.5], [1.5, 21, 1], [2.5, 19, 0.5], [3, 16, 0.5], [3.5, 14, 0.5], [4, 16, 1], [5, 19, 0.5], [5.5, 23, 0.5], [6, 24, 1], [7, 19, 0.5], [7.5, 21, 1], [8.5, 24, 0.5]],
  },
  // The Model: glass over a wide pad, each piece set down with a pluck, in E flat
  model: {
    key: 63, bpm: 70, lead: "glass", beat: "none", bass: "long", pad: [0.13, 2200], room: 0.5, hours: { voice: "pluck", notes: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26] },
    chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [5, 9, 12, 16], [-5, -1, 2, 7], [0, 4, 7, 14]],
    tune: [[0, 19, 1], [1, 16, 0.5], [1.5, 19, 0.5], [2, 24, 1.5], [3.5, 23, 0.5], [4, 21, 1], [5, 19, 1], [6, 16, 1]],
  },
  // Lit Shelf: an electric piano with brushes, a vibraphone note as each niche lights, in F
  shelf: {
    key: 65, bpm: 74, lead: "epiano", beat: "brush", bass: "walk", pad: [0.12, 1800], room: 0.4, hours: { voice: "vibe", notes: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26] },
    chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [2, 5, 9, 12], [-5, -1, 2, 7], [0, 4, 7, 11]],
    tune: [[0, 16, 1.5], [1.5, 14, 0.5], [2, 12, 1], [3, 16, 0.5], [3.5, 19, 1], [4.5, 21, 0.5], [5, 19, 1], [6, 16, 0.75]],
  },
  // Before & After: a bright piano over a light beat, a celesta glint at every swipe, in E
  reveal: {
    key: 64, bpm: 96, lead: "piano", beat: "pop", bass: "pulse", pad: [0.1, 2600], room: 0.3, hours: { voice: "celesta", notes: [0, 2, 4, 7, 9, 11, 12, 14, 16, 19, 21, 23] },
    chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 7], [0, 4, 7, 12]],
    tune: [[0, 12, 0.5], [0.5, 16, 0.5], [1, 19, 1], [2, 21, 0.5], [2.5, 19, 0.5], [3, 16, 1], [4, 14, 0.5], [4.5, 16, 0.5], [5, 19, 1], [6, 23, 1], [7, 24, 1.5]],
  },
  // ——— Interioring's own three (23 Dec 2026) ———
  // 2027 mm: a marimba with a carpenter's snap to it, a pencil tick and a note up the scale for each hour, in D
  measure: {
    key: 62, bpm: 100, lead: "marimba", beat: "brush", bass: "walk", pad: [0.1, 1900], room: 0.28, hours: { voice: "pencil", notes: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19] },
    chords: [[0, 4, 7, 9], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 5], [0, 4, 7, 9]],
    tune: [[0, 12, 0.5], [0.5, 16, 0.5], [1, 19, 0.75], [1.75, 21, 0.25], [2, 19, 0.5], [2.5, 16, 0.5], [3, 14, 1], [4, 12, 0.5], [4.5, 14, 0.5], [5, 16, 0.5], [5.5, 21, 1], [6.5, 19, 0.5], [7, 24, 1]],
  },
  // Modular Kitchen: a warm vibraphone over a light, clapping beat, a cabinet knocked home with each hour, in B flat
  kitchen: {
    key: 58, bpm: 96, lead: "vibe", beat: "clap", bass: "walk", pad: [0.12, 2100], room: 0.34, hours: { voice: "fit", notes: [0, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28] },
    chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [2, 5, 9, 12], [-5, -1, 2, 5], [0, 4, 7, 11]],
    tune: [[0, 19, 0.75], [0.75, 21, 0.25], [1, 23, 1], [2, 19, 0.5], [2.5, 16, 0.5], [3, 14, 1], [4, 16, 0.5], [4.5, 19, 1], [5.5, 21, 0.5], [6, 24, 1], [7, 23, 1]],
  },
  // Handover Day: a quiet piano, a hush, then a switch and a warm note for each light, climbing to a bell as 2027 is lit, in E flat
  // (at this tempo a chord lasts two beats, so the tune turns with the harmony)
  handover: {
    key: 63, bpm: 84.2, lead: "piano", beat: "none", bass: "long", pad: [0.13, 2100], room: 0.5, hush: 2.7, hours: { voice: "lamp", notes: [0, 4, 7, 11, 9, 7, 9, 14, 16, 19, 23, 24] },
    chords: [[0, 4, 7, 14], [-3, 0, 4, 11], [-7, -3, 0, 7], [-5, 0, 2, 7], [0, 4, 7, 14]],
    tune: [[0, 16, 1], [1, 14, 0.5], [1.5, 19, 1.5], [3, 23, 0.5], [3.5, 21, 0.5], [4, 19, 1.5], [5.5, 14, 0.5], [6, 16, 1], [7, 14, 1]],
  },
  // Six, Seven: a bouncing electric piano over claps, two notes seesawing with the lamps, in F minor
  sixseven: {
    key: 65, bpm: 104, lead: "epiano", beat: "clap", bass: "walk", pad: [0.09, 1900], room: 0.26, hours: { voice: "marimba", notes: [7, 0, 7, 0, 10, 3, 10, 3, 12, 5, 15, 19] },
    chords: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 8], [0, 3, 7, 12]],
    tune: [[0, 12, 0.5], [0.75, 15, 0.5], [1.5, 12, 0.5], [2, 19, 0.75], [3, 17, 0.5], [3.5, 15, 0.5], [4, 12, 0.5], [4.75, 15, 0.5], [5.5, 19, 0.5], [6, 22, 1], [7, 24, 1]],
  },
  // A Year in Rooms: a wistful piano, a shutter for every room, in A flat
  yearrooms: {
    key: 56, bpm: 82, lead: "piano", beat: "brush", bass: "long", pad: [0.13, 1900], room: 0.44, hush: 5.5,
    chords: [[0, 4, 7, 11], [4, 7, 11, 14], [-3, 0, 4, 7], [-7, -3, 0, 4], [0, 4, 7, 14]],
    tune: [[0, 24, 1], [1, 23, 0.5], [1.5, 19, 1], [2.5, 16, 0.5], [3, 19, 1], [4, 21, 0.75], [4.75, 19, 0.75], [5.5, 16, 0.5], [6, 14, 1], [7, 12, 1]],
  },
  // Colour Drench: a plucked, easy groove, a wet roller for each hour, in E
  drench: {
    key: 64, bpm: 98, lead: "pluck", beat: "pop", bass: "walk", pad: [0.1, 2200], room: 0.3, hours: { voice: "pluck", notes: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26] },
    chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [2, 5, 9, 12], [-5, -1, 2, 7], [0, 4, 7, 11]],
    tune: [[0, 12, 0.5], [0.5, 16, 0.5], [1, 19, 0.75], [2, 16, 0.5], [2.5, 14, 0.5], [3, 12, 1], [4, 14, 0.5], [4.5, 16, 0.5], [5, 21, 0.75], [6, 19, 0.5], [6.5, 23, 0.5], [7, 24, 1]],
  },
  // Mix & Match: a toy-box marimba, each strip knocked home, in C
  mixmatch: {
    key: 60, bpm: 108, lead: "marimba", beat: "clap", bass: "walk", pad: [0.08, 2000], room: 0.24, hours: { voice: "taps", notes: [0, 4, 7, 2, 5, 9, 4, 7, 11, 7, 12, 16] },
    chords: [[0, 4, 7, 9], [-3, 0, 4, 7], [5, 9, 12, 16], [7, 11, 14, 17], [0, 4, 7, 12]],
    tune: [[0, 12, 0.5], [0.5, 12, 0.25], [1, 16, 0.5], [1.5, 19, 0.5], [2, 21, 0.5], [2.5, 19, 0.5], [3, 16, 0.75], [4, 17, 0.5], [4.5, 21, 0.5], [5, 24, 0.75], [6, 23, 0.5], [6.5, 19, 0.5], [7, 24, 1]],
  },
  // The Full House: an electric piano over a soft frame drum, a celesta note as each roof light comes on, in G
  milestones: {
    key: 67, bpm: 92, lead: "epiano", beat: "frame", bass: "long", pad: [0.13, 2000], room: 0.4, hours: { voice: "celesta", notes: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26] },
    chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [5, 9, 12, 16], [-5, -1, 2, 7], [0, 4, 7, 12]],
    tune: [[0, 12, 0.5], [0.5, 16, 0.5], [1, 19, 1], [2, 21, 0.5], [2.5, 19, 1], [3.5, 16, 0.5], [4, 14, 0.5], [4.5, 16, 0.5], [5, 19, 1], [6, 23, 1], [7, 24, 1]],
  },
  // ——— The earlier styles, for greetings already made in them ———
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
  // silent until its moment: the default of 1 let a single full-volume sample of noise through (a click)
  g.gain.value = 0;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(out);
  src.start(t, (t * 0.37) % 2);
  src.stop(t + dur + 0.02);
}

/**
 * Linen on the move: the air it pushes and the rustle of its folds (`rustle`, how much of it), as loud and as
 * bright as it is fast (`speed`, 0 to 1 over its way), crossing the room from one side to the other (`pan`).
 */
function linen(ctx: Ctx, out: AudioNode, noise: AudioBuffer, t: number, dur: number, gain: number, rustle: number, speed: (k: number) => number, pan: readonly [number, number]) {
  const side = ctx.createStereoPanner();
  side.pan.setValueAtTime(pan[0], t);
  side.pan.linearRampToValueAtTime(pan[1], t + dur);
  side.connect(out);
  const folds = mulberry32(Math.round(t * 100));
  const steps = Math.round(dur * 28);
  for (const [low, high, share, ruffle] of [[300, 1200, 1, 0.25], [1900, 5200, rustle, 0.85]] as const) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 0.7;
    band.frequency.setValueAtTime(low, t);
    const g = ctx.createGain();
    g.gain.value = 0; // silent until it moves, as in `hiss`
    g.gain.setValueAtTime(0, t);
    for (let i = 1; i <= steps; i++) {
      const v = i < steps ? speed(i / steps) : 0;
      const at = t + (dur * i) / steps;
      band.frequency.linearRampToValueAtTime(low + (high - low) * v, at);
      g.gain.linearRampToValueAtTime(gain * share * v * (1 - ruffle / 2 + ruffle * folds()), at);
    }
    src.connect(band).connect(g).connect(side);
    src.start(t, (t * 0.37 + low / 1000) % 2);
    src.stop(t + dur + 0.02);
  }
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
      break;
    case "vibe": // two bars a hair apart, beating like a vibraphone's motor
      tone(ctx, out, t, f, gain * 0.9, 0.004, dur + 1.6, "sine");
      tone(ctx, out, t, f, gain * 0.4, 0.004, dur + 1.3, "sine", 9);
      tone(ctx, out, t, f * 4, gain * 0.14, 0.002, 0.24, "sine");
      break;
    case "epiano": // a soft body and its tine
      tone(ctx, out, t, f, gain, 0.006, dur + 1.1, "sine");
      tone(ctx, out, t, f * 2, gain * 0.22, 0.004, dur + 0.4, "triangle", 4);
      tone(ctx, out, t, f * 7, gain * 0.07, 0.001, 0.08, "sine");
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
  // a high spread of small bells
  const shimmer = (t: number) => [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => bell(ctx, out, t + i * 0.07, hz(key + 24 + n), 0.016, 1.8, 3.01));
  switch (id) {
    case "drawing": // pencil strokes, then the stamp of the title block
      for (let t = 0.6; t < 3.4; t += 0.34 + rand() * 0.3) hiss(ctx, out, noise, t, 0.16 + rand() * 0.14, 0.03, "bandpass", 2600, 3800 + rand() * 1600, 1.6, 0.05);
      drum(ctx, out, M, 240, 80, 0.36, 0.14);
      bell(ctx, out, M, hz(key + 24), 0.09, 2.6, 2.0);
      break;
    case "threshold": // the stone doors turning on their pivots, then light
      hiss(ctx, out, noise, M - 0.4, 2.2, 0.09, "bandpass", 260, 2800, 0.8, 0.8);
      drum(ctx, out, M, 88, 40, 0.34, 1.4);
      bell(ctx, out, M, hz(key + 12), 0.13, 3.4, 2.0);
      break;
    case "pendant": // every globe brightening at once
      shimmer(M);
      bell(ctx, out, M, hz(key), 0.14, 3.6, 2.0);
      break;
    case "plaster": // the trowel over the wall, then one deep knock
      for (let t = 0.6; t < 3.4; t += 0.9) hiss(ctx, out, noise, t, 0.55, 0.05, "bandpass", 500, 1300, 0.9, 0.18);
      drum(ctx, out, M, 92, 40, 0.46, 0.9);
      bell(ctx, out, M, hz(key + 12), 0.08, 2.6, 2.41);
      break;
    case "inlay": // a singing bowl
      for (const cents of [0, 5]) tone(ctx, out, M, hz(key - 12), 0.12, 0.05, 5.2, "sine", cents);
      bell(ctx, out, M, hz(key), 0.09, 4.5, 2.76);
      shimmer(M + 0.3);
      break;
    case "courtyard": // water running in the channel
      hiss(ctx, out, noise, 0.1, DURATION - 0.6, 0.012, "highpass", 3800, 4600, 0.7, 2);
      shimmer(M);
      break;
    case "board": // each sample set down on the board
      for (const t of [0.5, 0.95, 1.4, 1.85, 2.3, 2.75, 3.2, 3.75, 4.3, 4.85]) drum(ctx, out, t, 210, 90, 0.11, 0.1);
      bell(ctx, out, M, hz(key + 24), 0.09, 2.4, 2.0);
      shimmer(M + 0.1);
      break;
    case "table": // two glasses touching
      bell(ctx, out, M, hz(key + 24), 0.11, 2.4, 3.01);
      bell(ctx, out, M + 0.09, hz(key + 28), 0.08, 2.2, 3.01);
      break;
    case "fluted": // one bell, then the panels sliding into the wall
      bell(ctx, out, M, hz(key + 12), 0.14, 3.2, 2.0);
      hiss(ctx, out, noise, 6.6, 1.3, 0.08, "bandpass", 420, 2400, 1.1, 0.5);
      break;
    case "stairs": // the top step: a bell and its light
      bell(ctx, out, M, hz(key + 12), 0.15, 3.4, 2.0);
      shimmer(M + 0.12);
      break;
    case "measure": // the blade run out of its case and brought up short, the laser, the blade let go, the console sliding home
      hiss(ctx, out, noise, 0.3, 1.67, 0.05, "bandpass", 1500, 4300, 2.6, 0.25);
      for (let i = 0; i < 18; i++) hiss(ctx, out, noise, 0.36 + i * 0.09, 0.02, 0.018, "bandpass", 4200, 3600, 3, 0.001);
      drum(ctx, out, 1.97, 420, 160, 0.12, 0.08);
      // the steel rings as it stops
      for (let i = 0; i < 4; i++) tone(ctx, out, 1.99 + i * 0.13, 640 - i * 30, 0.012 / (i + 1), 0.004, 0.12, "triangle");
      hiss(ctx, out, noise, 5.5, 0.03, 0.09, "bandpass", 3200, 2600, 3, 0.001);
      bell(ctx, out, M, hz(key + 12), 0.12, 3.2, 2.0);
      shimmer(M + 0.06);
      hiss(ctx, out, noise, 5.78, 0.2, 0.09, "bandpass", 1800, 6200, 2.2, 0.03);
      drum(ctx, out, 5.98, 520, 180, 0.2, 0.09);
      drum(ctx, out, 6.44, 120, 58, 0.13, 0.3);
      drum(ctx, out, 6.56, 300, 150, 0.07, 0.07); // the tape set down
      hiss(ctx, out, noise, 6.84, 0.022, 0.08, "bandpass", 3600, 2800, 2, 0.001); // the lamp's switch
      break;
    case "kitchen": // the fitter's driver now and then, the tile turning over, the strip light running along
      for (const [t, d] of [[0.7, 0.32], [1.5, 0.24], [2.3, 0.38], [3.05, 0.22]] as const) tone(ctx, out, t, 180, 0.016, 0.03, d, "sawtooth").frequency.linearRampToValueAtTime(310, t + d);
      drum(ctx, out, 2.5, 150, 70, 0.14, 0.16); // the first unit seats
      hiss(ctx, out, noise, 5.34, 0.28, 0.06, "bandpass", 700, 1900, 1.2, 0.08);
      hiss(ctx, out, noise, M, 0.025, 0.1, "bandpass", 3400, 2600, 2, 0.001);
      hiss(ctx, out, noise, M, 0.44, 0.035, "bandpass", 1400, 5200, 1.2, 0.2); // the strip light runs along
      for (const [t, g] of [[6.15, 0.05], [6.32, 0.035]] as const) hiss(ctx, out, noise, t, 0.02, g, "bandpass", 3600, 2800, 2, 0.001); // the cabinet's light, then the kickboard's
      bell(ctx, out, M, hz(key + 24), 0.1, 2.8, 2.0);
      [0, 7, 11, 14, 19, 23].forEach((n, i) => play(ctx, out, noise, "vibe", M + 0.06 + i * 0.1, key + 12 + n, 0.7, 0.026));
      break;
    case "handover": // the key and the front door, the linen drawn off the sofa; at midnight the linen let go from the wall, the light coming up behind 2027, and the keys
      hiss(ctx, out, noise, 0.34, 0.03, 0.06, "bandpass", 4200, 3000, 3, 0.001); // the key goes in
      hiss(ctx, out, noise, 0.42, 0.035, 0.1, "bandpass", 2600, 1900, 2.5, 0.001); // and turns, and the bolt draws back
      drum(ctx, out, 0.42, 420, 170, 0.09, 0.06);
      drum(ctx, out, 0.5, 200, 92, 0.15, 0.13);
      hiss(ctx, out, noise, 0.5, 1.6, 0.05, "bandpass", 300, 950, 0.7, 0.5); // the hall's air
      linen(ctx, out, noise, 1.45, 1.2, 0.165, 0.55, (k) => Math.pow(k, 0.9) * (1 - Math.pow(k, 7)), [0.1, 0.7]); // slow over the arm, then quick
      hiss(ctx, out, noise, 2.54, 0.1, 0.08, "bandpass", 1700, 5200, 1.1, 0.02); // its end flicks free
      drum(ctx, out, 2.57, 170, 78, 0.05, 0.1);
      hiss(ctx, out, noise, M, 0.06, 0.05, "bandpass", 1500, 2700, 1.4, 0.006);
      linen(ctx, out, noise, M, 0.67, 0.13, 0.22, (k) => Math.pow(k, 1.2), [0, 0]);
      drum(ctx, out, 6.27, 92, 44, 0.2, 0.5); // and lands behind the sofa
      hiss(ctx, out, noise, 6.25, 0.36, 0.09, "lowpass", 900, 170, 0.7, 0.03);
      pad(ctx, out, 5.66, 1.475, [key - 12, key - 5, key, key + 4], 0.18, [260, 1900]); // the light behind 2027
      tone(ctx, out, 5.66, hz(key - 17), 0.07, 0.59, 2.6, "sine");
      bell(ctx, out, M, hz(key + 12), 0.13, 3.8, 2.0);
      shimmer(M + 0.12);
      for (const [t, f, g] of [[6.35, 4978, 0.03], [6.41, 6272, 0.021], [6.5, 5588, 0.015]] as const) for (const h of [1, 1.51]) tone(ctx, out, t, f * h, g / h, 0.001, 0.5, "sine"); // the keys, ringing once
      break;
    case "sixseven": // the pulley's ratchet with each trade, then the 7 dropping home and the lamps coming on
      for (const t of [...SWINGS, M]) {
        for (let i = 0; i < 4; i++) hiss(ctx, out, noise, t + i * 0.035, 0.018, 0.04, "bandpass", 2600 + i * 300, 2200, 3, 0.001);
        drum(ctx, out, t, 190, 110, 0.07, 0.08);
      }
      drum(ctx, out, M + 0.12, 130, 52, 0.4, 0.3);
      hiss(ctx, out, noise, M + 0.12, 0.022, 0.09, "bandpass", 3600, 2800, 2, 0.001);
      bell(ctx, out, M + 0.12, hz(key + 24), 0.1, 2.8, 2.0);
      shimmer(M + 0.2);
      break;
    case "yearrooms": // a shutter and a rush of air for every room, then the picture lights
      for (const [i, t] of PASSES.entries()) {
        hiss(ctx, out, noise, Math.max(0.05, t - 0.16), 0.2, 0.05, "bandpass", 500, 2600, 0.9, 0.12);
        hiss(ctx, out, noise, t, 0.016, 0.1, "bandpass", 3800, 3000, 2, 0.001);
        hiss(ctx, out, noise, t + 0.045, 0.02, 0.07, "bandpass", 2600, 2000, 2, 0.001);
        play(ctx, out, noise, "celesta", t, key + 12 + [0, 4, 7, 11, 12, 11, 7, 12, 14, 16, 19, 23][i]!, 0.5, 0.05);
      }
      bell(ctx, out, M, hz(key + 24), 0.11, 3.4, 2.0);
      for (let i = 0; i < 12; i++) hiss(ctx, out, noise, M + 0.1 + i * 0.06, 0.012, 0.03, "bandpass", 3600, 3000, 3, 0.001);
      shimmer(M + 0.1);
      break;
    case "drench": // tape torn and pressed on; a wet roller each hour; then the long, clean peel
      for (let t = 0.7; t < 3.3; t += 0.155) hiss(ctx, out, noise, t, 0.075, 0.05, "bandpass", 2400, 5200, 1.8, 0.012);
      for (const t of hourTimes()) hiss(ctx, out, noise, Math.max(0, t - 0.24), 0.3, 0.075, "bandpass", 520, 1500, 0.9, 0.05);
      bell(ctx, out, M, hz(key + 12), 0.12, 3.2, 2.0);
      for (let i = 0; i < 5; i++) hiss(ctx, out, noise, PEEL[0] + i * 0.17, 0.32, 0.085, "bandpass", 1700 + i * 260, 6400, 1.5, 0.06);
      hiss(ctx, out, noise, 6.7, 0.022, 0.08, "bandpass", 3600, 2800, 2, 0.001);
      shimmer(6.7);
      break;
    case "mixmatch": // each strip whirring past and knocking into its stop; at midnight all three, and a bell
      for (const [i, t] of hourTimes().entries()) {
        hiss(ctx, out, noise, Math.max(0, t - 0.12), 0.13, 0.045, "bandpass", 900 + (i % 3) * 420, 2600, 1.6, 0.03);
        drum(ctx, out, t, 230 - (i % 3) * 45, 90, 0.16, 0.09);
      }
      for (const [i, t] of [1.0, 1.7, 2.4].entries()) hiss(ctx, out, noise, t, 0.3, 0.04, "bandpass", 800 + i * 400, 2200, 1.4, 0.08), drum(ctx, out, t + 0.32, 220 - i * 45, 90, 0.12, 0.09);
      for (const n of [0, 4, 7]) bell(ctx, out, M, hz(key + 24 + n), 0.07, 2.6, 2.0);
      shimmer(M + 0.12);
      break;
    case "milestones": // a soft count ticking up through the rooms, then the main switch thrown
      for (let i = 0; 0.35 + i * 0.125 < 4.3; i++) hiss(ctx, out, noise, 0.35 + i * 0.125, 0.03, 0.016 + 0.012 * (i % 3 === 0 ? 1 : 0), "bandpass", 3400 + (i % 4) * 260, 2600, 2.4, 0.002);
      drum(ctx, out, M - 0.03, 260, 70, 0.4, 0.12);
      bell(ctx, out, M, hz(key + 12), 0.12, 3.2, 2.0);
      shimmer(M + 0.08);
      break;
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

/**
 * Handover Day's lights in the order they come on: where each stands across the room (-1 to 1), how high
 * its switch clicks (0 for none), what sounds its note and how strongly. They grow towards midnight, whose
 * own light, the twelfth, is the one behind 2027.
 */
const LAMPS: ReadonlyArray<readonly [across: number, click: number, voice: Instrument | "swell", strength: number]> = [
  [-0.55, 2200, "piano", 1.35], // the floor lamp
  [0.5, 4600, "vibe", 1.1], // the shelves
  [0.5, 4200, "vibe", 1.15],
  [0.5, 3800, "vibe", 1.2],
  [0.6, 2800, "pluck", 1.3], // the uplighter behind the plant
  [-0.45, 0, "swell", 1.2], // the ceiling's two coves have no switch: they swell
  [0.45, 0, "swell", 1.25],
  [0.1, 3600, "glass", 1.25], // the spot over the table
  [-0.35, 3000, "piano", 1.4], // the three that rake down the linen
  [0, 3000, "piano", 1.5],
  [0.35, 3000, "piano", 1.65],
  [0, 0, "piano", 1.6],
];

/** The twelve hours as they light: each with a note of the style's own, or five quiet ticks. */
function hourly(ctx: Ctx, out: AudioNode, noise: AudioBuffer, s: StyleScore) {
  const times = hourTimes();
  const { hours } = s;
  if (!hours) {
    // more quietly than the mandala's clock
    times.slice(6, 11).forEach((t, i) => tick(ctx, out, noise, t, 0.025 + i * 0.006));
    return;
  }
  times.forEach((t, i) => {
    const f = hz(s.key + (hours.notes[i] ?? 0));
    const gain = 0.028 + i * 0.002;
    switch (hours.voice) {
      case "tick":
        tick(ctx, out, noise, t, 0.022 + i * 0.004);
        break;
      case "water": // a drop: the note rising as it lands
        tone(ctx, out, t, f, gain * 1.4, 0.002, 0.26, "sine").frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.07);
        break;
      case "match": // the strike, then the note
        hiss(ctx, out, noise, t, 0.2, 0.045, "bandpass", 2800, 6400, 1.2, 0.01);
        play(ctx, out, noise, "pluck", t + 0.05, s.key + (hours.notes[i] ?? 0), 0.3, gain * 0.7);
        break;
      case "pencil": // two quick strokes of a carpenter's pencil, and the note
        for (const d of [0, 0.045]) hiss(ctx, out, noise, t + d, 0.035, 0.05, "bandpass", 3000, 4400, 1.8, 0.004);
        play(ctx, out, noise, "marimba", t, s.key + (hours.notes[i] ?? 0), 0.25, gain);
        break;
      case "fit": // a cabinet seated against the wall: a wooden knock, its catch, and the note
        drum(ctx, out, t, 230, 96, 0.17, 0.13);
        hiss(ctx, out, noise, t + 0.03, 0.02, 0.05, "bandpass", 2600, 2000, 2, 0.001);
        play(ctx, out, noise, "vibe", t + 0.01, s.key + (hours.notes[i] ?? 0), 0.3, gain * 0.9);
        break;
      case "lamp": { // the light's own switch and a warm note, from where it stands
        const [across, click, voice, strength] = LAMPS[i]!;
        const note = s.key + (hours.notes[i] ?? 0);
        const side = ctx.createStereoPanner();
        side.pan.value = across;
        side.connect(out);
        if (click) {
          hiss(ctx, side, noise, t, 0.022, 0.09 + i * 0.004, "bandpass", click, click * 0.78, 2, 0.001);
          drum(ctx, side, t, 330, 170, 0.045, 0.04);
        }
        if (voice === "swell") for (const n of [note, note + 7]) tone(ctx, side, t, hz(n), gain * strength, 0.26, 1.5, "triangle");
        else play(ctx, side, noise, voice, t, note, 0.5, gain * strength);
        // the first is the one a room is lived by, the last ones fill the wall: an octave under each
        if (voice === "piano") play(ctx, side, noise, voice, t, note - 12, 0.6, gain * strength * 0.55);
        break;
      }
      case "taps":
        if (i % 2) hiss(ctx, out, noise, t, 0.07, 0.09, "bandpass", 1100, 700, 1.6);
        else play(ctx, out, noise, "marimba", t, s.key + (hours.notes[i] ?? 0), 0.3, gain);
        break;
      default:
        play(ctx, out, noise, hours.voice, t, s.key + (hours.notes[i] ?? 0), 0.3, gain);
    }
  });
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
  for (let i = 0; 0.5 + i * beat < (s.hush ?? MIDNIGHT - 1); i++) play(ctx, bus, noise, s.lead, 0.5 + i * beat, home[i % home.length]! + 12, beat * 0.6, 0.035);
  hourly(ctx, bus, noise, s);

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
  // a room's logo is in its place a little after seven seconds
  const land = FILM_STYLE_SCENES[id]?.reveal.land ?? 7.2;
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
