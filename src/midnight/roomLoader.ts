/**
 * Fetches a film's room the first time it is needed: the ten rooms are one chunk
 * (./rooms/index.ts), and each of the project films and the Full House (./project/) is a chunk of its own,
 * so a greeting downloads only its own film. The film's loadFonts waits for it, so no frame
 * of a greeting or a video is drawn without its room; the maker's stage asks for it when the
 * deck lands on it (or warms it beside the one on show) and draws it from the frame it arrives.
 * A film made of pictures waits for those as well (`PICTURES`).
 */
import { isRoomId, type FilmStyleId, type RoomId } from "../../shared/filmStyles.ts";
import type { Room } from "./rooms/kit.ts";

/** Faces wait at most this long; past it the film draws in whatever has arrived. */
const FONT_WAIT_MS = 3000;

/** The designer's hand (the sketch's notes, the before photo's chalk, the pencil on the measured wall, the fitter's codes): its cached textures are painted with it. */
function handFont(): Promise<unknown> {
  if (typeof document === "undefined" || !("fonts" in document)) return Promise.resolve();
  return Promise.race([
    document.fonts.load('400 40px "Architects Daughter"', "2026 Sheet 03 brass arc lamp").catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS)),
  ]);
}

/** The project films, each fetched with what its textures are painted with. */
const PROJECT: Partial<Record<RoomId, () => Promise<Room>>> = {
  sketch: () => Promise.all([import("./project/sketch.ts"), handFont()]).then(([m]) => m.sketch),
  plan: () => import("./project/plan.ts").then((m) => m.plan),
  fandeck: () => import("./project/fandeck.ts").then((m) => m.fandeck),
  model: () => import("./project/model.ts").then((m) => m.model),
  shelf: () => import("./project/shelf.ts").then((m) => m.shelf),
  reveal: () => Promise.all([import("./project/reveal.ts"), handFont()]).then(([m]) => m.reveal),
  measure: () => Promise.all([import("./project/measure.ts"), handFont()]).then(([m]) => m.measure),
  kitchen: () => Promise.all([import("./project/kitchen.ts"), handFont()]).then(([m]) => m.kitchen),
  handover: () => import("./project/handover.ts").then((m) => m.handover),
  sixseven: () => import("./project/sixseven.ts").then((m) => m.sixseven),
  yearrooms: () => import("./project/yearrooms.ts").then((m) => m.yearrooms),
  drench: () => import("./project/drench.ts").then((m) => m.drench),
  mixmatch: () => import("./project/mixmatch.ts").then((m) => m.mixmatch),
  milestones: () => import("./project/milestones.ts").then((m) => m.milestones),
};

/**
 * The films made of pictures (./project/pictures.ts), about 1 MB each, and what fetches them once the
 * film's own chunk is here. The next such film goes into PROJECT like any other, and in here, which gives it:
 * - its pictures waited for wherever it is shown (`loadRoom`): the maker's deck and the studio's preview keep
 *   the film's still in its place meanwhile, a greeting its dusk, and no MP4 is made without them;
 * - nothing fetched ahead for a visitor who hasn't stepped along the films, or on a phone that is saving data (`mayWarm`);
 * - if they can't be had, the film played plain, and another try the next time it is asked for.
 */
const PICTURES: Partial<Record<RoomId, () => Promise<unknown>>> = {
  handover: () => import("./project/handover.ts").then((m) => m.load()),
};

/** What couldn't be fetched is asked for again no sooner than this: the maker's stage asks on every frame it draws. */
const AGAIN_MS = 4000;

let rooms: Partial<Record<RoomId, Room>> | null = null;
let loading: Promise<void> | null = null;
const project = new Map<RoomId, Room>();
const projectLoading = new Map<RoomId, Promise<void>>();
/** The films made of pictures that have them all. */
const pictured = new Set<RoomId>();

/** The ten rooms' chunk. */
export function loadRooms(): Promise<void> {
  loading ??= import("./rooms/index.ts").then(
    (module) => {
      rooms = module.ROOMS;
    },
    (error: unknown) => {
      setTimeout(() => (loading = null), AGAIN_MS); // a dropped connection shouldn't end the chance of a later try
      throw error;
    },
  );
  return loading;
}

/**
 * What this film's room needs (nothing for a film without one): its chunk, and the pictures if it is made of them.
 * Rejects when some of it can't be had; a room without its pictures is there all the same (`roomNow`), and plays plain.
 */
export function loadRoom(style: FilmStyleId): Promise<void> {
  if (!isRoomId(style)) return Promise.resolve();
  const fetch = PROJECT[style];
  if (!fetch) return loadRooms();
  let known = projectLoading.get(style);
  if (!known) {
    known = fetch()
      .then(async (room) => {
        try {
          await PICTURES[style]?.();
          pictured.add(style);
        } finally {
          project.set(style, room);
        }
      })
      .catch((error: unknown) => {
        setTimeout(() => projectLoading.delete(style), AGAIN_MS); // try again when it is next asked for
        throw error;
      });
    projectLoading.set(style, known);
  }
  return known;
}

/** Whether this film is made of pictures that aren't all here yet: a wait to dress, not a blink. */
export function awaitsPictures(style: FilmStyleId): boolean {
  return isRoomId(style) && Boolean(PICTURES[style]) && !pictured.has(style);
}

/** Whether the film can be drawn as it is meant to be, now. */
export function isWhole(style: FilmStyleId): boolean {
  return !isRoomId(style) || (roomNow(style) !== null && !awaitsPictures(style));
}

/** Resolves once the film can be drawn whole. What fails is asked for again, for as long as `wanted` says the page still shows it. */
export async function whenWhole(style: FilmStyleId, wanted: () => boolean): Promise<void> {
  while (!isWhole(style) && wanted()) await loadRoom(style).catch(() => new Promise((again) => setTimeout(again, AGAIN_MS + 100)));
}

/**
 * Whether a film may be fetched before it is asked for (the deck's neighbours, in idle time). One made of pictures
 * only for a visitor who is stepping along the films, since most never step and it is a megabyte; and never on a phone that is saving data.
 */
export function mayWarm(style: FilmStyleId, stepping: boolean): boolean {
  if (!awaitsPictures(style)) return true;
  return stepping && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
}

/** Every room: the ten, the six and the Full House (for the tests and the stills). */
export async function loadAllRooms(): Promise<void> {
  await Promise.all([loadRooms(), ...(Object.keys(PROJECT) as RoomId[]).map((id) => loadRoom(id))]);
}

/** The style's room, if it has one and it has arrived (one made of pictures: with them, or plain once they have failed to come). */
export function roomNow(style: FilmStyleId): Room | null {
  if (!isRoomId(style)) return null;
  return project.get(style) ?? rooms?.[style] ?? null;
}
