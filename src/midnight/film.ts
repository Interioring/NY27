import type { Film } from "../greeting/film.ts";
import type { SceneData } from "../greeting/frame.ts";
import { DURATION, MidnightRenderer, STAGE_SETTLE, STILL_FRAME } from "./renderer.ts";
import { renderMidnightMusic } from "./score.ts";
import { renderStyleMusic } from "./styleScores.ts";
import { loadLogo } from "../greeting/logo.ts";
import { fireworksFrom } from "./styles.ts";
import { awaitsPictures, loadRoom, roomNow } from "./roomLoader.ts";
import { filmStyleOf } from "../../shared/filmStyles.ts";

/** Faces wait at most this long; past it the film draws in whatever has arrived. */
const FONT_WAIT_MS = 3000;

/** A film whose pictures failed to come once has them asked for again, but waits no longer than this for them. */
const RETRY_WAIT_MS = 1500;

const within = (ms: number, work: Promise<unknown>) => Promise.race([work, new Promise((resolve) => setTimeout(resolve, ms))]);

/** What the film's room needs: a chunk of its own (and the sketch's hand with it), and the pictures of a film made of them. */
async function roomFor(data: SceneData, use?: "stage" | "video"): Promise<void> {
  const style = filmStyleOf(data.look);
  if (use === "video") return loadRoom(style);
  // the stage draws its sky until they come, and asks for them itself
  if (use === "stage" && awaitsPictures(style)) return;
  const room = loadRoom(style).catch(() => undefined);
  await (roomNow(style) ? within(RETRY_WAIT_MS, room) : room);
}

/** The Midnight film, in the shape the shared player and exporter take. */
export const midnightFilm: Film = {
  id: "midnight",
  duration: DURATION,
  stageSettle: STAGE_SETTLE,
  stillFrame: STILL_FRAME,
  create: (canvas, mode) => new MidnightRenderer(canvas, mode),
  async loadFonts(data, use) {
    // the room first, so no frame is drawn without it; the faces are asked for at the same time, and given their few seconds after it
    const room = roomFor(data, use);
    if (typeof document === "undefined" || !("fonts" in document)) return room;
    const brand = data.branding;
    const words = `Happy New Year 2027 With love Warm wishes from Created with 31 DECEMBER 1 JANUARY ${data.recipientName} ${data.senderName ?? ""} ${data.message} ${brand?.businessName ?? ""} ${brand?.businessEmail ?? ""}`;
    const faces = Promise.all([
      document.fonts.load('600 84px "Bodoni Moda"', "2026 2027 Happy New Year"),
      document.fonts.load('700 120px "Bodoni Moda"', data.recipientName || "A"),
      // Bodoni Moda is Latin only: a name in Devanagari is set in Eczar.
      document.fonts.load('700 120px "Eczar"', data.recipientName || "A"),
      document.fonts.load('420 48px "Anek Latin"', words),
      document.fonts.load('650 48px "Anek Latin"', words),
      document.fonts.load('760 48px "Anek Latin"', "Interioring"),
      // the business's logo, so the first frame that shows it already has it
      brand?.logoUrl ? loadLogo(brand.logoUrl) : null,
    ]).catch(() => undefined); // draw with whatever loaded
    await room;
    await within(FONT_WAIT_MS, faces);
  },
  prepare: (data) => roomNow(filmStyleOf(data.look))?.prepare?.() ?? false,
  // the mandala keeps the site's score; every other style has its own
  renderMusic: (data) => {
    const style = filmStyleOf(data?.look);
    if (style !== "mandala") return renderStyleMusic(style);
    return renderMidnightMusic(data ? fireworksFrom(style, Boolean(data.branding)) : 0);
  },
};
