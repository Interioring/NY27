// The pictures of the Handover Day room, rendered one light at a time and written here by the pack script: where each one goes, in frame units.
// `room` is the room at dusk with the hall light on and the linen on the wall; `l0` to `l10` are what each of the eleven lights adds to it, drawn
// in order with "lighter"; `year` lies over that once the linen is gone, `halo` is the light behind it ("lighter": the glow on the wood, and the
// little it lifts the whole room), `wall` the bare walnut; `wideDusk` and `wideLit` are the whole room far wider and softer, for the sides of a wide screen.
import room from "./handover/room.webp";
import l0 from "./handover/l0.webp";
import l1 from "./handover/l1.webp";
import l2 from "./handover/l2.webp";
import l3 from "./handover/l3.webp";
import l4 from "./handover/l4.webp";
import l5 from "./handover/l5.webp";
import l6 from "./handover/l6.webp";
import l7 from "./handover/l7.webp";
import l8 from "./handover/l8.webp";
import l9 from "./handover/l9.webp";
import l10 from "./handover/l10.webp";
import year from "./handover/year.webp";
import halo from "./handover/halo.webp";
import wall from "./handover/wall.webp";
import wideDusk from "./handover/wideDusk.webp";
import wideLit from "./handover/wideLit.webp";

/** A picture and its place in the frame. */
export interface Plate { readonly url: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number }

const at = (url: string, x: number, y: number, w: number, h: number): Plate => ({ url, x, y, w, h });

export const PLATES = {
  room: at(room, -90, -280, 1260, 1460),
  l0: at(l0, -90, -280, 1260, 1370),
  l1: at(l1, 660, 110, 510, 930),
  l2: at(l2, 520, 270, 650, 800),
  l3: at(l3, 760, 380, 410, 660),
  l4: at(l4, -80, 20, 1250, 1080),
  l5: at(l5, -90, -280, 1260, 1300),
  l6: at(l6, -40, -280, 1200, 1350),
  l7: at(l7, -90, 10, 1260, 1100),
  l8: at(l8, -80, 100, 680, 950),
  l9: at(l9, -90, 20, 1260, 1020),
  l10: at(l10, -90, -280, 1260, 1360),
  year: at(year, 130, 160, 820, 560),
  halo: at(halo, -90, -280, 1260, 1350),
  wall: at(wall, 130, 160, 820, 560),
  wideDusk: at(wideDusk, -1000, -60, 3080, 1240),
  wideLit: at(wideLit, -1000, -60, 3080, 1240),
} as const satisfies Readonly<Record<string, Plate>>;
