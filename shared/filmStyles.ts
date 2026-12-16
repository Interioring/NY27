/**
 * The site's films, twenty of them, each a look on the one New Year film ("sky:…"), so the
 * greeting page, the link and the MP4 draw it with the same renderer. Every film turns
 * 2026 into 2027 at midnight, then brings in the name, the wish and the sign-off; a
 * business's film hands its best spot to the studio's logo.
 *
 * - **Rooms** (the user's approval of "Ten rooms, one midnight", 15 Dec 2026): made for
 *   interior designers, architecture studios and Interioring. Each is a room that is drawn or
 *   built, counts twelve hours and lights up at midnight.
 * - **Celebrations** (9 to 15 Dec 2026, and the midnight mandala, the site's first film): the
 *   earlier styles. The user asked for every film in the repo to be in the final app
 *   (15 Dec 2026), so both makers offer them again beside the rooms.
 *
 * Shared by the makers (the pickers), the Worker (which keeps the chosen look on a greeting)
 * and the renderer (which draws it). The Drawing Set is the film the maker at `/` opens on
 * (`PERSONAL_LOOK`).
 */

/**
 * `line` is the picker's caption; `alt` describes the film for a screen reader (its logo is
 * "your logo", turned into the business's name by `filmStyleLine`); `scene` is a clause
 * about the film that needs neither ("a step lights for every hour…"), for link previews
 * and for a personal greeting's description.
 */
export const FILM_STYLES = [
  {
    id: "drawing",
    name: "Drawing Set",
    line: "Every home starts as a line. Ours light up at midnight.",
    alt: "A living room draws itself on a drafting sheet and lights up at midnight, and your logo is plotted into its title block.",
    scene: "a living room draws itself on a drafting sheet and lights up at midnight as 2026 turns to 2027",
  },
  {
    id: "threshold",
    name: "Travertine Threshold",
    line: "Step through. The new year is already warm inside.",
    alt: "Brass-framed doors pivot open onto a warm room at midnight, and your logo turns up on the nameplate above the arch.",
    scene: "brass-framed doors pivot open onto a warm room at midnight",
  },
  {
    id: "pendant",
    name: "Pendant Hour",
    line: "We hang the light last. Tonight it counts to twelve.",
    alt: "Twelve opal globes come on one by one round a brass ring, and the pane at its heart lights your logo.",
    scene: "twelve opal globes come on one by one round a brass ring",
  },
  {
    id: "plaster",
    name: "Lime Plaster",
    line: "Hand-trowelled warmth, lit from above.",
    alt: "Plaster is trowelled onto a wall and lit from a cove, and your logo is pressed into it inside a brass inlay.",
    scene: "plaster is trowelled onto a wall and lit from a cove",
  },
  {
    id: "inlay",
    name: "Brass Inlay",
    line: "Set in brass, one line at a time.",
    alt: "Brass draws a twelve-part floor in green terrazzo, and the stone at its centre turns over to your logo.",
    scene: "brass draws a twelve-part floor in green terrazzo",
  },
  {
    id: "courtyard",
    name: "Courtyard Light",
    line: "The year opens to the sky.",
    alt: "Lamps come on round a still pool in a courtyard at dusk, and your logo rises into the lit niche.",
    scene: "lamps come on round a still pool in a courtyard at dusk",
  },
  {
    id: "board",
    name: "Material Board",
    line: "Stone, timber, brass: the year, composed.",
    alt: "Samples of stone, timber, brass and cane settle on a linen board, and the card at its centre turns over to your logo.",
    scene: "samples of stone, timber, brass and cane settle on a linen board",
  },
  {
    id: "table",
    name: "Candlelit Table",
    line: "The best room is the one people stay in.",
    alt: "Candles are struck one by one along a dining table, and the place card at its head turns to show your logo.",
    scene: "candles are struck one by one along a dining table",
  },
  {
    id: "fluted",
    name: "Fluted Reveal",
    line: "A glimpse through reeded glass, then the whole room.",
    alt: "Two reeded-glass panels slide apart on a lit room at midnight, and your logo stands in its light.",
    scene: "two reeded-glass panels slide apart on a lit room at midnight",
  },
  {
    id: "stairs",
    name: "Twelve Steps",
    line: "One step an hour, up to a new landing.",
    alt: "A step lights for every hour, and at midnight your logo rises into the niche at the top of the stair.",
    scene: "a step lights for every hour up a stair, to a new landing at midnight",
  },
] as const;

/**
 * The celebrations: the styles that came before the rooms, and the midnight mandala. The
 * studio and the maker offer them again after the rooms (15 Dec 2026), and greetings made
 * in them keep playing them. The mandala is also the site's first film, which personal
 * greetings played until 15 Dec 2026 and the bulk sender still makes.
 */
export const EARLIER_STYLES = [
  {
    id: "mandala",
    name: "Midnight Mandala",
    line: "The hours close like petals, and the year opens.",
    alt: "The dial counts to midnight, then its petals fold shut over 2027 and bloom open with your logo at the heart.",
    scene: "a clockwork mandala of starlight strikes midnight and the sky fills with fireworks",
  },
  {
    id: "toast",
    name: "Champagne Toast",
    line: "Raise a glass. The year begins with a clink.",
    alt: "Two glasses clink at midnight, and a bubble rises out of the fizz with your logo floating inside it.",
    scene: "two glasses clink at midnight and a bubble rises out of the fizz",
  },
  {
    id: "doors",
    name: "Golden Doors",
    line: "One last hour, then the doors swing open.",
    alt: "2026 turns to 2027 on an arched door, the doors swing open, and your logo stands in the light.",
    scene: "2026 turns to 2027 on an arched door, and golden doors swing open on the light",
  },
  {
    id: "windows",
    name: "City Windows",
    line: "The city goes quiet, then every window lights.",
    alt: "The city goes dark at midnight and lights up all at once, and your logo flickers on in a neon sign above it.",
    scene: "the city goes dark at midnight and lights up all at once",
  },
  {
    id: "lanterns",
    name: "Sky Lanterns",
    line: "Let the old year go. One lantern rises highest.",
    alt: "Every lantern is let go at midnight, and one great lantern rises with your logo glowing through its paper.",
    scene: "lanterns are let go at midnight and one great lantern rises",
  },
  {
    id: "stars",
    name: "Constellation",
    line: "One star crosses the sky, and the rest follow.",
    alt: "A shooting star crosses the sky at midnight, and the stars draw your logo, dot to dot.",
    scene: "a shooting star crosses the sky at midnight and the stars draw a new year",
  },
  {
    id: "crown",
    name: "Firework Crown",
    line: "One rocket, one crown of light, then the sky.",
    alt: "A rocket bursts into a crown of light, its embers settle as jewels round your logo, and fireworks follow.",
    scene: "a rocket bursts into a crown of light at midnight, and fireworks follow",
  },
  {
    id: "calendar",
    name: "Calendar Flip",
    line: "One page tears away. The next one is new.",
    alt: "The page for 31 December 2026 tears away to 1 January 2027, and a wax seal presses your logo on.",
    scene: "the page for 31 December 2026 tears away to 1 January 2027",
  },
  {
    id: "gift",
    name: "Gift Unwrap",
    line: "The bow comes undone. The year is the gift.",
    alt: "The bow unties at midnight, the lid lifts, and your logo rises out of the box on a gift tag.",
    scene: "the bow unties at midnight and the lid lifts on the new year",
  },
  {
    id: "moon",
    name: "Moon Arch",
    line: "The clouds part, and the moon rises.",
    alt: "The clouds part in an arched window, and your logo rises there on the face of the moon.",
    scene: "the clouds part in an arched window and the moon rises at midnight",
  },
] as const;

export type RoomId = (typeof FILM_STYLES)[number]["id"];
export type EarlierStyleId = (typeof EARLIER_STYLES)[number]["id"];
export type FilmStyleId = RoomId | EarlierStyleId;

/** Which of the two sets a film belongs to: the pickers name it beside the film's number. */
export type FilmGroup = "rooms" | "celebrations";
export const FILM_GROUP_NAMES: Record<FilmGroup, string> = { rooms: "Rooms", celebrations: "Celebrations" };

export interface FilmEntry {
  id: FilmStyleId;
  name: string;
  line: string;
  alt: string;
  scene: string;
  group: FilmGroup;
}

/** Every film, in the order the pickers step through them: the ten rooms, then the ten celebrations. */
export const FILMS: readonly FilmEntry[] = [
  ...FILM_STYLES.map((s): FilmEntry => ({ ...s, group: "rooms" })),
  ...EARLIER_STYLES.map((s): FilmEntry => ({ ...s, group: "celebrations" })),
];

/** What the business studio opens on. */
export const DEFAULT_FILM_STYLE: RoomId = "threshold";

const ROOMS = new Set<string>(FILM_STYLES.map((s) => s.id));
const EARLIER = new Set<string>(EARLIER_STYLES.map((s) => s.id));

export function isRoomId(id: unknown): id is RoomId {
  return typeof id === "string" && ROOMS.has(id);
}

export function isFilmStyleId(id: unknown): id is FilmStyleId {
  return isRoomId(id) || (typeof id === "string" && EARLIER.has(id));
}

const BY_ID = new Map<string, FilmEntry>(FILMS.map((f) => [f.id, f]));

/** A film's entry; the mandala for an id it doesn't know. */
export function filmEntry(id: FilmStyleId): FilmEntry {
  return BY_ID.get(id) ?? (BY_ID.get("mandala") as FilmEntry);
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

/**
 * The film the maker at `/` opens on (the user's request, 15 Dec 2026: use the Drawing Set
 * "at starting, for the basic ones, not the business card"). The maker's picker can choose
 * any other; the mandala, "sky:midnight", stays what the bulk sender makes.
 */
export const PERSONAL_STYLE: RoomId = "drawing";
export const PERSONAL_LOOK = filmStyleLook(PERSONAL_STYLE);

/** A film described about one business (for a screen reader): "…the Apex Studio logo…". */
export function filmStyleLine(id: FilmStyleId, businessName: string): string {
  return filmEntry(id).alt.replace("your logo", `the ${businessName} logo`);
}

/** What a film shows, without a logo: for a link preview and for a personal greeting's description. */
export function filmScene(id: FilmStyleId): string {
  return filmEntry(id).scene;
}

/** Whether a look is one of the films (the mandala's "sky:midnight" included). */
export function isFilmStyleLook(look: unknown): look is string {
  return typeof look === "string" && look.startsWith("sky:") && filmStyleLook(filmStyleOf(look)) === look;
}

/**
 * The look a greeting keeps when it is saved or read back: any of the films, for a business's
 * greeting and a personal one alike. Anything else, or nothing, is the mandala ("sky:midnight").
 */
export function keptLook(look: unknown): string {
  return isFilmStyleLook(look) ? look : filmStyleLook("mandala");
}
