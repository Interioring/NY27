import type { Film } from "../greeting/film.ts";
import { DURATION, MidnightRenderer, STAGE_SETTLE, STILL_FRAME } from "./renderer.ts";
import { renderMidnightMusic } from "./score.ts";
import { renderStyleMusic } from "./styleScores.ts";
import { loadLogo } from "../greeting/logo.ts";
import { fireworksFrom } from "./styles.ts";
import { loadRooms } from "./roomLoader.ts";
import { filmStyleOf, isRoomId } from "../../shared/filmStyles.ts";

/** Faces wait at most this long; past it the film draws in whatever has arrived. */
const FONT_WAIT_MS = 3000;

/** The Midnight film, in the shape the shared player and exporter take. */
export const midnightFilm: Film = {
  id: "midnight",
  duration: DURATION,
  stageSettle: STAGE_SETTLE,
  stillFrame: STILL_FRAME,
  create: (canvas, mode) => new MidnightRenderer(canvas, mode),
  async loadFonts(data) {
    // a studio's room is a chunk of its own: wait for it, so no frame is drawn without it
    if (isRoomId(filmStyleOf(data.look))) await loadRooms().catch(() => undefined);
    if (typeof document === "undefined" || !("fonts" in document)) return;
    const brand = data.branding;
    const words = `Happy New Year 2027 With love Warm wishes from Created with 31 DECEMBER 1 JANUARY ${data.recipientName} ${data.senderName ?? ""} ${data.message} ${brand?.businessName ?? ""} ${brand?.businessEmail ?? ""}`;
    try {
      await Promise.race([
        Promise.all([
          document.fonts.load('600 84px "Bodoni Moda"', "2026 2027 Happy New Year"),
          document.fonts.load('700 120px "Bodoni Moda"', data.recipientName || "A"),
          // Bodoni Moda is Latin only: a name in Devanagari is set in Eczar.
          document.fonts.load('700 120px "Eczar"', data.recipientName || "A"),
          document.fonts.load('420 48px "Anek Latin"', words),
          document.fonts.load('650 48px "Anek Latin"', words),
          document.fonts.load('760 48px "Anek Latin"', "Interioring"),
          // the business's logo, so the first frame that shows it already has it
          brand?.logoUrl ? loadLogo(brand.logoUrl) : null,
        ]),
        new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS)),
      ]);
    } catch {
      // draw with whatever loaded
    }
  },
  // the mandala keeps the site's score; every other style has its own
  renderMusic: (data) => {
    const style = filmStyleOf(data?.look);
    if (style !== "mandala") return renderStyleMusic(style);
    return renderMidnightMusic(data ? fireworksFrom(style, Boolean(data.branding)) : 0);
  },
};
