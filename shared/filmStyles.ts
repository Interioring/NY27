/**
 * The site's films, each a look on the one New Year film ("sky:…"), so the greeting page, the
 * link and the MP4 draw it with the same renderer. Every film turns 2026 into 2027 at
 * midnight, then brings in the name, the wish and the sign-off; a business's film hands its
 * best spot to the studio's logo.
 *
 * - **Rooms** (the user's approval of "Ten rooms, one midnight", 15 Dec 2026): made for
 *   interior designers, architecture studios and Interioring. Each is a room that is drawn or
 *   built, counts twelve hours and lights up at midnight. Six project films joined them on
 *   21 Dec 2026 (a design project stage by stage: the sketch, the plan, the palette, the
 *   model, the styling and the reveal).
 * - **Celebrations** (9 to 15 Dec 2026, and the midnight mandala, the site's first film): the
 *   earlier styles.
 *
 * The pickers offer twenty-seven (`FILMS`). The six project films took the places of Brass Inlay,
 * Candlelit Table, the Midnight Mandala, Constellation, Gift Unwrap and Moon Arch (the user's
 * choice, 21 Dec 2026). Those six are no longer offered but stay films: a greeting made in one
 * keeps playing it, and the mandala's "sky:midnight" is still every unknown look's film.
 *
 * Three films of Interioring's own came after the twenty (the user's request, 23 Dec 2026), each a day
 * of a designer's real work: the site visit (2027 mm), the fitting (Modular Kitchen) and the handover
 * (Handover Day, its room rendered with real light).
 *
 * Four trend films came after those (the user's request, 29 Dec 2026): the 6‑7 meme (Six, Seven), the
 * picture inside a picture (A Year in Rooms), one colour over a whole room (Colour Drench) and a style
 * spinner (Mix & Match).
 *
 * One more film is offered apart from these, and only to a business (22 Dec 2026): the Full
 * House (`NUMBERS_STYLE`), which shows the studio's own numbers (shared/milestones.ts).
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
  // ——— The project films (the user's choice, 21 Dec 2026): a design project, stage by stage ———
  {
    id: "sketch",
    name: "Concept Sketch",
    line: "Pen first, then marker. Revised at midnight.",
    alt: "A living room is sketched in pen and coloured in marker on a sketchbook page, the 6 is revised to a 7 at midnight, and your logo is taped on as a printed card.",
    scene: "a living room is sketched in pen and coloured in marker, and the 6 is revised to a 7 at midnight",
  },
  {
    id: "plan",
    name: "Floor Plan",
    line: "Seen from above, every room lights up at midnight.",
    alt: "A home's floor plan draws itself, a ceiling light comes on every hour, every room glows at midnight, and your logo is stamped in the living room.",
    scene: "a home's floor plan draws itself and every room lights up at midnight",
  },
  {
    id: "fandeck",
    name: "Colour of the Year",
    line: "Twelve shades fan out. 2027 gets its colour.",
    alt: "A paint fan deck opens one shade an hour, a brass strip lifts out as the colour of the year at midnight, and your logo rises on a paint-chip card.",
    scene: "a paint fan deck opens one shade an hour, and the colour of the year lifts out at midnight",
  },
  {
    id: "model",
    name: "The Model",
    line: "Twelve pieces placed, one an hour. Then the lights.",
    alt: "A cutaway model of a living room is furnished one piece an hour, its lamps come on at midnight, and your logo is hung as the framed print on its wall.",
    scene: "a cutaway model of a living room is furnished one piece an hour, and its lamps come on at midnight",
  },
  {
    id: "shelf",
    name: "Lit Shelf",
    line: "Twelve niches, styled and lit one by one.",
    alt: "The niches of an oak shelf light one an hour, the candles are lit at midnight, and your logo glows on a plate in the middle niche.",
    scene: "the niches of an oak shelf light one an hour and the candles are lit at midnight",
  },
  {
    id: "reveal",
    name: "Before & After",
    line: "From bare site to finished room, one swipe an hour.",
    alt: "A slider wipes a bare site into a finished room, one stop an hour, the lamps come on at midnight, and your logo is mounted on the wall.",
    scene: "a slider wipes a bare site into a finished room one stop an hour, and the lamps come on at midnight",
  },
  // ——— Three of Interioring's own (the user's choice, 23 Dec 2026): a project's first visit, its fitting and its last day ———
  {
    id: "measure",
    name: "2027 mm",
    line: "Measure twice. At midnight it reads 2027.",
    alt: "A tape measure runs across a bare niche, a mark for every hour, until it reads 2026 millimetres; at midnight it clicks to 2027, a console made to that size slides in, and your logo is mounted above it.",
    scene: "a tape measure runs across a bare wall to 2026 millimetres, and at midnight it clicks to 2027 as a console made to measure slides in",
  },
  {
    id: "kitchen",
    name: "Modular Kitchen",
    line: "Twelve units, fitted by the hour. Then the light.",
    alt: "A modular kitchen is fitted unit by unit, one an hour, its oven clock turns to 00:00 and the light under the cabinets comes on at midnight, and your logo is mounted on the splashback.",
    scene: "a modular kitchen is fitted unit by unit, one an hour, and its lights come on at midnight as 2026 turns to 2027",
  },
  {
    id: "handover",
    name: "Handover Day",
    line: "The last light comes on. The keys are yours.",
    alt: "The door opens on a finished living room at dusk, a light comes on every hour, the linen falls from 2027 on its walnut wall at midnight, and your logo is mounted there, lit from behind.",
    scene: "the keys are on the table of a finished living room, a light comes on every hour, and at midnight the linen falls from 2027 on its wall",
  },
  // ——— Four on what is going round this New Year (29 Dec 2026): drawn, waiting for the user's yes, so no picker offers them yet ———
  {
    id: "sixseven",
    name: "Six, Seven",
    line: "Six goes up. Seven comes down. You know the move.",
    alt: "The 6 and the 7 hang as lamps on one pulley over a dining table and trade places, up and down, until midnight, when the 7 comes down into 2027 and lights up; your logo is lowered over the table as a lit sign.",
    scene: "a 6 and a 7 hang as lamps on one pulley over a dining table, trading places until the 7 comes down into 2027 at midnight",
  },
  {
    id: "yearrooms",
    name: "A Year in Rooms",
    line: "A picture in a picture, twelve months deep.",
    alt: "The camera dives through a picture on the wall into the next room, twelve rooms for twelve months, and comes out at midnight in front of all of them, framed round a brass 2027, where your logo is hung.",
    scene: "the camera dives from room to room through the pictures on their walls, one for every month, to a wall where all twelve hang round 2027",
  },
  {
    id: "drench",
    name: "Colour Drench",
    line: "One colour, over everything. Then the tape comes off.",
    alt: "2026 is masked out in tape on a bare wall, a roller drenches the whole room in one blue, a stroke an hour, and at midnight the tape peels away to a crisp 2027; your logo is hung in its place.",
    scene: "a roller drenches a whole room in one blue, a stroke an hour, and at midnight the tape peels away to a crisp 2027",
  },
  {
    id: "mixmatch",
    name: "Mix & Match",
    line: "Spin the lamp, the wall, the sofa. At midnight, it clicks.",
    alt: "A living room is cut into three strips that spin through five styles, one strip an hour, until lamp, wall and sofa match at midnight and light up round 2027; your logo is hung on the wall.",
    scene: "the lamp, the wall and the sofa of a living room spin through five styles until they match at midnight and light up round 2027",
  },
  // ——— The studio's own numbers (the user's request, 22 Dec 2026): offered on its own, not among the others ———
  {
    id: "milestones",
    name: "The Full House",
    line: "Your numbers, each in a lit room of its own.",
    alt: "A house drawn in section is furnished room by room as the studio's numbers count up on its walls, every light comes on at midnight, and your logo takes the rooftop sign.",
    scene: "a house is furnished room by room, and every light in it comes on at midnight as its rooftop sign turns to 2027",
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

const ROOMS = new Set<string>(FILM_STYLES.map((s) => s.id));
const EARLIER = new Set<string>(EARLIER_STYLES.map((s) => s.id));

export function isRoomId(id: unknown): id is RoomId {
  return typeof id === "string" && ROOMS.has(id);
}

export function isFilmStyleId(id: unknown): id is FilmStyleId {
  return isRoomId(id) || (typeof id === "string" && EARLIER.has(id));
}

/** Every film a greeting can be in, offered or not. */
const ALL_FILMS: readonly FilmEntry[] = [
  ...FILM_STYLES.map((s): FilmEntry => ({ ...s, group: "rooms" })),
  ...EARLIER_STYLES.map((s): FilmEntry => ({ ...s, group: "celebrations" })),
];
const BY_ID = new Map<string, FilmEntry>(ALL_FILMS.map((f) => [f.id, f]));

/**
 * The films the pickers offer, in the order they step through them (the user's choice, 21 Dec
 * 2026: the six project films "in place of" the 5th, 8th, 11th, 16th, 19th and 20th).
 */
const OFFERED: readonly FilmStyleId[] = [
  "drawing",
  "threshold",
  "pendant",
  "plaster",
  "sketch",
  "courtyard",
  "board",
  "plan",
  "fluted",
  "stairs",
  "fandeck",
  "toast",
  "doors",
  "windows",
  "lanterns",
  "model",
  "crown",
  "calendar",
  "shelf",
  "reveal",
  "measure",
  "kitchen",
  "handover",
  // the user's request, 29 Dec 2026: four trend films. The deck goes round, so Six, Seven, the lightest of
  // them to make ready, is the one that stands beside the film the maker opens on.
  "yearrooms",
  "drench",
  "mixmatch",
  "sixseven",
];

/** Every film the pickers offer, in their order: twenty-seven. */
export const FILMS: readonly FilmEntry[] = OFFERED.map((id) => BY_ID.get(id)!);

/**
 * The films the project films took the place of (21 Dec 2026). They are no longer offered, but
 * a greeting made in one keeps playing it; edited or made again, it opens in the film now in
 * its place.
 */
export const RETIRED_FILMS: Readonly<Partial<Record<FilmStyleId, FilmStyleId>>> = {
  inlay: "sketch",
  table: "plan",
  mandala: "fandeck",
  stars: "model",
  gift: "shelf",
  moon: "reveal",
};

const OFFERED_SET = new Set<string>(OFFERED);

/** Whether the pickers offer this film. */
export function isOfferedFilm(id: unknown): id is FilmStyleId {
  return typeof id === "string" && OFFERED_SET.has(id);
}

/**
 * The film a maker opens a draft on: the draft's own if the pickers offer it, the one in its
 * place if it was retired, and otherwise the maker's own first film.
 */
export function offeredFilm(id: unknown, fallback: FilmStyleId): FilmStyleId {
  if (isOfferedFilm(id)) return id;
  const now = isFilmStyleId(id) ? RETIRED_FILMS[id] : undefined;
  return now ?? fallback;
}

/**
 * The film made of a studio's own numbers (the user's request, 22 Dec 2026). It needs numbers and
 * a business to belong to, so the makers' films don't include it: the business studio offers it
 * as the other kind of film, and a personal greeting can't be made in it.
 */
export const NUMBERS_STYLE = "milestones" satisfies RoomId;
export const NUMBERS_LOOK = `sky:${NUMBERS_STYLE}`;

/** The film the business studio opens a draft on: as `offeredFilm`, and the numbers film too. */
export function studioFilm(id: unknown, fallback: FilmStyleId): FilmStyleId {
  return id === NUMBERS_STYLE ? NUMBERS_STYLE : offeredFilm(id, fallback);
}

/** What the business studio opens on. */
export const DEFAULT_FILM_STYLE: RoomId = "threshold";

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
