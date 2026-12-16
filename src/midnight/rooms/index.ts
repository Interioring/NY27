/**
 * The ten rooms a studio can set its New Year film in (shared/filmStyles.ts lists them).
 * This module is a chunk of its own, loaded through ../roomLoader.ts, so a personal
 * greeting never downloads it.
 */
import type { RoomId } from "../../../shared/filmStyles.ts";
import { board } from "./board.ts";
import { courtyard } from "./courtyard.ts";
import { drawing } from "./drawing.ts";
import { fluted } from "./fluted.ts";
import { inlay } from "./inlay.ts";
import type { Room } from "./kit.ts";
import { pendant } from "./pendant.ts";
import { plaster } from "./plaster.ts";
import { stairs } from "./stairs.ts";
import { table } from "./table.ts";
import { threshold } from "./threshold.ts";

export type { Room, RoomEnv } from "./kit.ts";

export const ROOMS: Record<RoomId, Room> = { drawing, threshold, pendant, plaster, inlay, courtyard, board, table, fluted, stairs };
