/**
 * The business studio's film styles: ten rooms (the user's approval of "Ten rooms, one
 * midnight", 15 Dec 2026), made for interior designers, architecture studios and
 * Interioring. Each is a room that is drawn or built, counts twelve hours, lights up at
 * midnight as 2026 turns to 2027, and hands its best spot to the studio's logo; the name,
 * the wish and the sign-off follow. Each style is a look on the site's own film ("sky:…"),
 * so the greeting page, the link and the MP4 draw it with the same renderer.
 *
 * Shared by the studio (the picker), the Worker (which keeps the chosen look on a
 * business's greeting) and the renderer (which draws it).
 */
export const FILM_STYLES = [
  {
    id: "drawing",
    name: "Drawing Set",
    line: "Every home starts as a line. Ours light up at midnight.",
    alt: "A living room draws itself on a drafting sheet and lights up at midnight, and your logo is plotted into its title block.",
  },
  {
    id: "threshold",
    name: "Travertine Threshold",
    line: "Step through. The new year is already warm inside.",
    alt: "Brass-framed doors pivot open onto a warm room at midnight, and your logo turns up on the nameplate above the arch.",
  },
  {
    id: "pendant",
    name: "Pendant Hour",
    line: "We hang the light last. Tonight it counts to twelve.",
    alt: "Twelve opal globes come on one by one round a brass ring, and the pane at its heart lights your logo.",
  },
  {
    id: "plaster",
    name: "Lime Plaster",
    line: "Hand-trowelled warmth, lit from above.",
    alt: "Plaster is trowelled onto a wall and lit from a cove, and your logo is pressed into it inside a brass inlay.",
  },
  {
    id: "inlay",
    name: "Brass Inlay",
    line: "Set in brass, one line at a time.",
    alt: "Brass draws a twelve-part floor in green terrazzo, and the stone at its centre turns over to your logo.",
  },
  {
    id: "courtyard",
    name: "Courtyard Light",
    line: "The year opens to the sky.",
    alt: "Lamps come on round a still pool in a courtyard at dusk, and your logo rises into the lit niche.",
  },
  {
    id: "board",
    name: "Material Board",
    line: "Stone, timber, brass: the year, composed.",
    alt: "Samples of stone, timber, brass and cane settle on a linen board, and the card at its centre turns over to your logo.",
  },
  {
    id: "table",
    name: "Candlelit Table",
    line: "The best room is the one people stay in.",
    alt: "Candles are struck one by one along a dining table, and the place card at its head turns to show your logo.",
  },
  {
    id: "fluted",
    name: "Fluted Reveal",
    line: "A glimpse through reeded glass, then the whole room.",
    alt: "Two reeded-glass panels slide apart on a lit room at midnight, and your logo stands in its light.",
  },
  {
    id: "stairs",
    name: "Twelve Steps",
    line: "One step an hour, up to a new landing.",
    alt: "A step lights for every hour, and at midnight your logo rises into the niche at the top of the stair.",
  },
] as const;

/**
 * The styles before the rooms (9 to 15 Dec 2026). The studio no longer offers them, but
 * greetings already shared keep playing them until their links expire. "mandala" is also
 * the site's own film, which every personal greeting plays.
 */
export const EARLIER_STYLES = [
  { id: "mandala", name: "Midnight Mandala", line: "The dial counts to midnight, then its petals fold shut over 2027 and bloom open with your logo at the heart." },
  { id: "toast", name: "Champagne Toast", line: "Two glasses clink at midnight, and a bubble rises out of the fizz with your logo floating inside it." },
  { id: "doors", name: "Golden Doors", line: "2026 turns to 2027 on an arched door, the doors swing open, and your logo stands in the light." },
  { id: "windows", name: "City Windows", line: "The city goes dark at midnight and lights up all at once, and your logo flickers on in a neon sign above it." },
  { id: "lanterns", name: "Sky Lanterns", line: "Every lantern is let go at midnight, and one great lantern rises with your logo glowing through its paper." },
  { id: "stars", name: "Constellation", line: "A shooting star crosses the sky at midnight, and the stars draw your logo, dot to dot." },
  { id: "crown", name: "Firework Crown", line: "A rocket bursts into a crown of light, its embers settle as jewels round your logo, and fireworks follow." },
  { id: "calendar", name: "Calendar Flip", line: "The page for 31 December 2026 tears away to 1 January 2027, and a wax seal presses your logo on." },
  { id: "gift", name: "Gift Unwrap", line: "The bow unties at midnight, the lid lifts, and your logo rises out of the box on a gift tag." },
  { id: "moon", name: "Moon Arch", line: "The clouds part in an arched window, and your logo rises there on the face of the moon." },
] as const;

export type RoomId = (typeof FILM_STYLES)[number]["id"];
export type EarlierStyleId = (typeof EARLIER_STYLES)[number]["id"];
export type FilmStyleId = RoomId | EarlierStyleId;

/** What the studio opens on. */
export const DEFAULT_FILM_STYLE: RoomId = "threshold";

/** The room that took each earlier style's place, for a greeting brought back to the studio. */
const ROOM_FOR: Record<EarlierStyleId, RoomId> = {
  mandala: "inlay",
  toast: "table",
  doors: "threshold",
  windows: "drawing",
  lanterns: "pendant",
  stars: "courtyard",
  crown: "plaster",
  calendar: "board",
  gift: "fluted",
  moon: "stairs",
};

const ROOMS = new Set<string>(FILM_STYLES.map((s) => s.id));
const EARLIER = new Set<string>(EARLIER_STYLES.map((s) => s.id));

export function isRoomId(id: unknown): id is RoomId {
  return typeof id === "string" && ROOMS.has(id);
}

export function isFilmStyleId(id: unknown): id is FilmStyleId {
  return isRoomId(id) || (typeof id === "string" && EARLIER.has(id));
}

export function roomFor(id: FilmStyleId): RoomId {
  return isRoomId(id) ? id : ROOM_FOR[id];
}

/** The look a style is stored as. The mandala is the site's own film, "sky:midnight". */
export function filmStyleLook(id: FilmStyleId): string {
  return id === "mandala" ? "sky:midnight" : `sky:${id}`;
}

/** The style a look draws: the mandala for "sky:midnight", "sky:faded" and anything it doesn't know. */
export function filmStyleOf(look: string | null | undefined): FilmStyleId {
  if (typeof look !== "string" || !look.startsWith("sky:")) return "mandala";
  const id = look.slice(4);
  return id !== "mandala" && isFilmStyleId(id) ? id : "mandala";
}

/** A style's film, described about one business (for a screen reader): "…the Apex Studio logo…". */
export function filmStyleLine(id: FilmStyleId, businessName: string): string {
  const room = FILM_STYLES.find((s) => s.id === id);
  const line = room?.alt ?? EARLIER_STYLES.find((s) => s.id === id)?.line ?? EARLIER_STYLES[0].line;
  return line.replace("your logo", `the ${businessName} logo`);
}

/** Whether a look is one of the business film styles (the mandala's "sky:midnight" included). */
export function isFilmStyleLook(look: unknown): look is string {
  return typeof look === "string" && look.startsWith("sky:") && filmStyleLook(filmStyleOf(look)) === look;
}
