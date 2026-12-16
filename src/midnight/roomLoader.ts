/**
 * Fetches the rooms (./rooms/index.ts) the first time a business's film needs one. The
 * film's loadFonts waits for it, so no frame is drawn without its room.
 */
import { isRoomId, type FilmStyleId } from "../../shared/filmStyles.ts";
import type { Room } from "./rooms/index.ts";

let rooms: Record<string, Room> | null = null;
let loading: Promise<void> | null = null;

export function loadRooms(): Promise<void> {
  loading ??= import("./rooms/index.ts").then(
    (module) => {
      rooms = module.ROOMS;
    },
    (error: unknown) => {
      loading = null; // a dropped connection shouldn't end the chance of a later try
      throw error;
    },
  );
  return loading;
}

/** The style's room, if it has one and the rooms have arrived. */
export function roomNow(style: FilmStyleId): Room | null {
  return isRoomId(style) ? (rooms?.[style] ?? null) : null;
}
