/**
 * Each business film style's own colours (the user's request, 9 Dec 2026: "all are in
 * blue colour only, I want it to be colourful"). The Midnight Mandala keeps the site's
 * indigo and champagne exactly, so every personal greeting looks as it always has. The ten
 * rooms each take their materials' colours: blueprint, travertine, opal, sienna plaster,
 * green terrazzo, terracotta dusk, linen, oxblood, teal glass and twilight. The earlier
 * styles keep theirs for greetings already shared: rosé, bronze, neon, saffron dusk, aurora
 * violet, emerald and ruby, crimson, fuchsia and moonlit teal.
 *
 * A palette is read by the renderer (sky, words, glows, fireworks, confetti, the badge's
 * ring), by the rooms, and by the earlier scenes through `tint`, which turns their night-blue
 * solids (doors, buildings, calendar pages, the gift box, the window) into the style's own
 * body colour and their gold into its light. Every palette stays a dark sky with light words,
 * because the fireworks and glows add light ("lighter") and would vanish on a pale one. The one
 * exception is the Concept Sketch (21 Dec 2026): its frame is a sketchbook page, so its words
 * are dark ink on paper (`ground`), while its sky, round the page, stays dark (`page` gives the
 * light words for the pages that wear its colours). Text colours keep at least 4.5:1 against
 * the foot of their sky, or against a light film's paper (tests/filmStyles.test.ts).
 */
import type { FilmStyleId } from "../../shared/filmStyles.ts";
import { AMBER, CHAMPAGNE, ROSE_GOLD, SILVER, WHITE_GOLD, type Rgb } from "./timeline.ts";

export interface FilmPalette {
  /** The sky, top to foot (four stops). */
  sky: readonly [string, string, string, string];
  /** The deeper patches that give the sky distance. */
  veil: Rgb;
  /** The faint warm haze along the foot, and how strong it is. */
  haze: Rgb;
  hazeA: number;
  /** The stars. */
  star: Rgb;
  /** The words: the wish and sign-off, the quieter lines, and the shadow under them. */
  ink: string;
  inkDim: string;
  shadow: string;
  /** The recipient's name, and the highlight that crosses it once. */
  name: string;
  nameHi: string;
  /** The film's light: the name's aura, the warmth behind the scene, the chime, motes. */
  glow: Rgb;
  /** The warm edge of that light. */
  edge: Rgb;
  /** White-hot: glitter, the chime's ring, the badge's highlight. */
  white: Rgb;
  /** The scenes' own gold, champagne line and pale light, in this style's colours. */
  lit: Rgb;
  line: Rgb;
  pale: Rgb;
  /** What the scenes' night-blue solids become; null keeps them blue (the mandala's night). */
  body: Rgb | null;
  /** The fireworks' colours, taken in turn; null keeps the film's own champagne show. */
  fireworks: readonly Rgb[] | null;
  confetti: readonly Rgb[];
  /** A room's brushed metal: its brass rims, pins and handles. */
  metal?: Rgb;
  /**
   * A light film (the Concept Sketch's paper, the one exception to the dark skies): the colour
   * its words sit on in the frame. Its words are dark ink, its sky stays dark round the page.
   */
  ground?: string;
  /** A light film's words on the pages round it (the maker, /send), which keep its dark sky. */
  page?: { ink: string; inkDim: string; name: string };
  /** How strongly the name's aura glows once it has bloomed (0.5, and 0.55 on the maker's stage, unless a film says; faint on paper). */
  auraA?: number;
}

/** Whether a film's frame is light (its words are dark ink on its own page). */
export const isLightPalette = (pal: FilmPalette) => Boolean(pal.ground);

const MIDNIGHT_PALETTE: FilmPalette = {
  sky: ["#060915", "#0b1229", "#111a3c", "#18224b"],
  veil: [44, 54, 122],
  haze: [255, 159, 90],
  hazeA: 0.05,
  star: [236, 236, 255],
  ink: "#f6f1e7",
  inkDim: "#cfc8da",
  shadow: "rgba(3,5,16,0.65)",
  name: "#ffd86b",
  nameHi: "#fff7dc",
  glow: CHAMPAGNE,
  edge: AMBER,
  white: WHITE_GOLD,
  lit: [255, 216, 107],
  line: [236, 217, 164],
  pale: [255, 244, 204],
  body: null,
  fireworks: null,
  confetti: [CHAMPAGNE, AMBER, [246, 241, 231], [232, 199, 122]],
};

/** A room's palette: dark materials, light words, no fireworks and no confetti. */
const room = (p: Omit<FilmPalette, "fireworks" | "confetti">): FilmPalette => ({ ...p, fireworks: null, confetti: [] });

export const FILM_PALETTES: Record<FilmStyleId, FilmPalette> = {
  // ——— The ten rooms ———
  drawing: room({
    sky: ["#050b14", "#0a1a2e", "#10294a", "#15345a"],
    veil: [48, 92, 150], haze: [120, 170, 230], hazeA: 0.08, star: [220, 234, 255],
    ink: "#eef5ff", inkDim: "#bcd0e8", shadow: "rgba(2,6,13,0.7)", name: "#ffd79a", nameHi: "#fff5e2",
    glow: [255, 201, 130], edge: [255, 159, 90], white: [235, 244, 255], lit: [255, 201, 130], line: [190, 218, 250], pale: [225, 238, 255],
    body: [20, 50, 86], metal: [196, 150, 84],
  }),
  threshold: room({
    sky: ["#0d0906", "#1d140d", "#2e2015", "#3d2a1b"],
    veil: [150, 108, 64], haze: [236, 190, 112], hazeA: 0.08, star: [255, 236, 204],
    ink: "#fbf2e4", inkDim: "#dcc7a6", shadow: "rgba(10,6,3,0.7)", name: "#f5cf8a", nameHi: "#fff1cf",
    glow: [236, 190, 112], edge: [214, 140, 70], white: [255, 241, 214], lit: [255, 206, 140], line: [222, 196, 150], pale: [255, 232, 196],
    body: [196, 168, 128], metal: [188, 142, 78],
  }),
  pendant: room({
    sky: ["#0b0709", "#171016", "#261a22", "#36242b"],
    veil: [130, 88, 96], haze: [255, 214, 170], hazeA: 0.08, star: [255, 235, 220],
    ink: "#f8efe9", inkDim: "#d8c3bd", shadow: "rgba(7,4,6,0.7)", name: "#ffd9b0", nameHi: "#fff4e6",
    glow: [255, 214, 170], edge: [255, 160, 110], white: [255, 244, 230], lit: [255, 214, 170], line: [224, 196, 170], pale: [255, 236, 214],
    body: [96, 72, 66], metal: [190, 138, 94],
  }),
  plaster: room({
    sky: ["#160805", "#2b110a", "#431c10", "#56260f"],
    veil: [180, 84, 48], haze: [255, 170, 110], hazeA: 0.08, star: [255, 222, 196],
    ink: "#fff1e6", inkDim: "#ecccb8", shadow: "rgba(16,5,3,0.7)", name: "#ffd3a0", nameHi: "#fff0dc",
    glow: [255, 190, 130], edge: [255, 128, 80], white: [255, 240, 225], lit: [255, 190, 130], line: [236, 192, 160], pale: [255, 226, 200],
    body: [166, 82, 50], metal: [200, 146, 82],
  }),
  inlay: room({
    sky: ["#020b08", "#05160f", "#0a241a", "#0e3023"],
    veil: [40, 120, 88], haze: [120, 200, 160], hazeA: 0.08, star: [220, 246, 232],
    ink: "#f2f7ef", inkDim: "#bdd3c3", shadow: "rgba(1,7,5,0.7)", name: "#f2cf7e", nameHi: "#fff2cc",
    glow: [242, 207, 126], edge: [201, 160, 80], white: [255, 246, 214], lit: [250, 218, 145], line: [232, 208, 150], pale: [255, 240, 200],
    body: [18, 74, 55], metal: [201, 160, 80],
  }),
  courtyard: room({
    sky: ["#080a18", "#141530", "#2a1d33", "#3d2530"],
    veil: [120, 80, 140], haze: [240, 150, 110], hazeA: 0.1, star: [236, 232, 255],
    ink: "#fbf0e8", inkDim: "#d8c2c4", shadow: "rgba(5,6,15,0.7)", name: "#ffc99a", nameHi: "#fff0e0",
    glow: [255, 182, 128], edge: [240, 130, 100], white: [255, 240, 228], lit: [255, 182, 128], line: [228, 196, 180], pale: [255, 224, 206],
    body: [150, 74, 56], metal: [196, 144, 90],
  }),
  board: room({
    sky: ["#121010", "#1e1a17", "#2a241f", "#352c25"],
    veil: [120, 104, 86], haze: [220, 190, 150], hazeA: 0.06, star: [244, 232, 214],
    ink: "#f7f1e7", inkDim: "#d3c5b0", shadow: "rgba(11,9,8,0.7)", name: "#eec08a", nameHi: "#fff0d8",
    glow: [238, 192, 138], edge: [214, 150, 90], white: [255, 244, 224], lit: [246, 214, 164], line: [220, 200, 168], pale: [255, 236, 208],
    body: [190, 168, 140], metal: [190, 146, 84],
  }),
  table: room({
    sky: ["#100507", "#220a0e", "#341015", "#45171a"],
    veil: [150, 50, 52], haze: [255, 160, 90], hazeA: 0.09, star: [255, 224, 210],
    ink: "#fdf0e4", inkDim: "#e3c3b3", shadow: "rgba(10,2,3,0.7)", name: "#ffd08a", nameHi: "#fff1d2",
    glow: [255, 188, 110], edge: [255, 130, 60], white: [255, 240, 220], lit: [255, 188, 110], line: [236, 196, 160], pale: [255, 228, 200],
    body: [96, 34, 36], metal: [198, 150, 80],
  }),
  fluted: room({
    sky: ["#031013", "#07212a", "#0b313b", "#0f3c46"],
    veil: [40, 130, 140], haze: [120, 220, 220], hazeA: 0.07, star: [218, 250, 250],
    ink: "#edf8f6", inkDim: "#b6d4d2", shadow: "rgba(2,9,11,0.7)", name: "#f4d39b", nameHi: "#fff3da",
    glow: [244, 211, 155], edge: [110, 220, 210], white: [240, 255, 250], lit: [250, 220, 165], line: [190, 226, 222], pale: [232, 255, 251],
    body: [20, 90, 100], metal: [198, 158, 92],
  }),
  stairs: room({
    sky: ["#080a16", "#121532", "#1d2147", "#282c57"],
    veil: [90, 90, 170], haze: [200, 190, 240], hazeA: 0.07, star: [232, 232, 255],
    ink: "#f7f2ea", inkDim: "#c9c4dc", shadow: "rgba(5,6,14,0.7)", name: "#f4dcae", nameHi: "#fff5e0",
    glow: [255, 214, 160], edge: [200, 170, 240], white: [255, 248, 236], lit: [255, 214, 160], line: [210, 200, 226], pale: [255, 238, 214],
    body: [214, 200, 176], metal: [196, 156, 96],
  }),
  // ——— The six project films (21 Dec 2026): each paints its own world, so its sky is the colour round
  // it (the bands of a tall screen, the maker's page) and the theme of the pages that show it ———
  // Concept Sketch: a sketchbook page on a dark desk. The one light film: dark ink and a rust name on
  // the paper, a faint aura; on the maker's page the words are the desk's light ones.
  sketch: room({
    sky: ["#0c0b0a", "#141210", "#1a1714", "#201c18"],
    veil: [70, 58, 46], haze: [255, 214, 160], hazeA: 0.05, star: [255, 244, 224],
    ink: "#2a2420", inkDim: "#6a5f52", shadow: "transparent", name: "#9c3d1f", nameHi: "#d9773f",
    glow: [232, 162, 90], edge: [217, 137, 28], white: [255, 252, 244], lit: [217, 137, 28], line: [42, 36, 32], pale: [239, 231, 216],
    body: [201, 162, 106], metal: [190, 146, 84],
    ground: "#e9e0cf", page: { ink: "#f4ede2", inkDim: "#cbbda8", name: "#f0b36a" }, auraA: 0.12,
  }),
  // Floor Plan: ivory lines on a charcoal board, warm light in every room
  plan: room({
    sky: ["#0b0a0d", "#121012", "#171413", "#1d1915"],
    veil: [96, 84, 70], haze: [255, 196, 119], hazeA: 0.06, star: [255, 240, 220],
    ink: "#f5eee3", inkDim: "#bdb2a2", shadow: "rgba(0,0,0,0.6)", name: "#ffd27e", nameHi: "#fff5dc",
    glow: [255, 178, 74], edge: [255, 150, 70], white: [255, 246, 228], lit: [255, 196, 119], line: [233, 225, 209], pale: [255, 220, 166],
    body: [70, 60, 52], metal: [196, 150, 84],
  }),
  // Colour of the Year: graphite under a spotlight, a fan of colour, Midnight Brass
  fandeck: room({
    sky: ["#0e0e10", "#141316", "#18171a", "#1e1b1c"],
    veil: [80, 66, 52], haze: [255, 196, 110], hazeA: 0.05, star: [255, 240, 222],
    ink: "#f5efe6", inkDim: "#bcb3a6", shadow: "rgba(0,0,0,0.6)", name: "#ffd27e", nameHi: "#fff5dc",
    glow: [255, 178, 74], edge: [255, 140, 60], white: [255, 246, 230], lit: [255, 196, 110], line: [242, 238, 230], pale: [255, 226, 173],
    body: [62, 49, 36], metal: [198, 151, 74],
  }),
  // The Model: an indigo dusk round a lit cutaway room
  model: room({
    sky: ["#12142a", "#181932", "#1e1d37", "#241f3a"],
    veil: [80, 70, 150], haze: [255, 196, 140], hazeA: 0.07, star: [236, 234, 255],
    ink: "#f5efe6", inkDim: "#bdb3c4", shadow: "rgba(0,0,0,0.6)", name: "#ffd27e", nameHi: "#fff5dc",
    glow: [255, 178, 74], edge: [255, 150, 90], white: [255, 246, 230], lit: [255, 196, 119], line: [244, 234, 219], pale: [255, 220, 170],
    body: [176, 122, 76], metal: [196, 150, 84],
  }),
  // Lit Shelf: bottle-green lacquer, oak niches, warm LED light
  shelf: room({
    sky: ["#07100b", "#0c1711", "#111f17", "#15261c"],
    veil: [30, 96, 64], haze: [255, 189, 108], hazeA: 0.06, star: [230, 250, 236],
    ink: "#f3efe4", inkDim: "#b4bca9", shadow: "rgba(0,0,0,0.6)", name: "#ffd27e", nameHi: "#fff5dc",
    glow: [255, 178, 74], edge: [255, 189, 108], white: [255, 240, 214], lit: [255, 226, 180], line: [216, 196, 160], pale: [255, 232, 200],
    body: [27, 42, 32], metal: [217, 181, 106],
  }),
  // Before & After: a night round the photo card, cement before and warm oak after
  reveal: room({
    sky: ["#08090e", "#0d0e13", "#111217", "#16161c"],
    veil: [70, 70, 90], haze: [255, 196, 119], hazeA: 0.05, star: [240, 240, 250],
    ink: "#f4efe7", inkDim: "#b9b2ab", shadow: "rgba(0,0,0,0.6)", name: "#ffd27e", nameHi: "#fff5dc",
    glow: [255, 178, 74], edge: [255, 150, 80], white: [255, 246, 228], lit: [255, 196, 119], line: [216, 195, 165], pale: [255, 220, 166],
    body: [168, 122, 82], metal: [200, 160, 96],
  }),
  // 2027 mm: a plum-charcoal site at night, tape yellow, the laser's green
  measure: room({
    sky: ["#110e12", "#19151b", "#231d26", "#2f2732"],
    veil: [122, 84, 118], haze: [255, 206, 96], hazeA: 0.06, star: [244, 236, 246],
    ink: "#f7f1ea", inkDim: "#c4b9c4", shadow: "rgba(0,0,0,0.6)", name: "#ffd458", nameHi: "#fff5cf",
    glow: [255, 190, 72], edge: [92, 226, 146], white: [255, 248, 230], lit: [255, 206, 84], line: [230, 222, 226], pale: [255, 234, 176],
    body: [122, 50, 82], metal: [212, 166, 72],
  }),
  // Modular Kitchen: a terracotta night, oak and the warm strip under the cabinets
  kitchen: room({
    sky: ["#130a08", "#1d100c", "#291712", "#37201a"],
    veil: [168, 84, 60], haze: [255, 184, 116], hazeA: 0.07, star: [255, 238, 226],
    ink: "#faf0e6", inkDim: "#cfb8aa", shadow: "rgba(0,0,0,0.6)", name: "#ffc48a", nameHi: "#fff1dc",
    glow: [255, 160, 86], edge: [226, 100, 64], white: [255, 246, 232], lit: [255, 194, 126], line: [240, 220, 204], pale: [255, 226, 192],
    body: [180, 84, 63], metal: [210, 156, 88],
  }),
  // Handover Day: an espresso night the walnut room fades into, linen words, a name in lit brass, the sofa's deep green
  handover: room({
    sky: ["#0d0907", "#130c09", "#1b120d", "#261811"],
    veil: [58, 35, 23], haze: [255, 190, 124], hazeA: 0.04, star: [255, 240, 222],
    ink: "#f6efe4", inkDim: "#cfc2b1", shadow: "rgba(8,5,3,0.65)", name: "#ffd591", nameHi: "#fff4dd",
    glow: [255, 182, 96], edge: [206, 118, 58], white: [255, 247, 232], lit: [255, 206, 138], line: [222, 206, 182], pale: [236, 225, 205],
    body: [34, 78, 58], metal: [204, 162, 94],
  }),
  // Six, Seven: an olive dining room at night, butter-yellow glass
  sixseven: room({
    sky: ["#0a0b06", "#13150b", "#1d2011", "#292c18"],
    veil: [112, 116, 58], haze: [255, 220, 130], hazeA: 0.06, star: [250, 246, 224],
    ink: "#f8f4e4", inkDim: "#c9c6a8", shadow: "rgba(6,7,2,0.65)", name: "#ffe08a", nameHi: "#fffbe2",
    glow: [255, 214, 112], edge: [222, 150, 58], white: [255, 250, 230], lit: [255, 222, 130], line: [226, 222, 188], pale: [255, 240, 196],
    body: [104, 108, 58], metal: [206, 162, 84],
  }),
  // A Year in Rooms: an aubergine night between the pictures, blush words
  yearrooms: room({
    sky: ["#0d070d", "#170d17", "#231423", "#301c2e"],
    veil: [122, 66, 104], haze: [255, 180, 150], hazeA: 0.06, star: [255, 236, 240],
    ink: "#faf0ee", inkDim: "#d3bcc6", shadow: "rgba(10,4,9,0.65)", name: "#ffc9a3", nameHi: "#fff2e4",
    glow: [255, 176, 122], edge: [224, 104, 110], white: [255, 245, 236], lit: [255, 204, 150], line: [236, 212, 212], pale: [255, 228, 208],
    body: [128, 62, 84], metal: [212, 158, 96],
  }),
  // Colour Drench: ultramarine over everything, a warm bulb
  drench: room({
    sky: ["#04061a", "#080c2c", "#0d1442", "#131d58"],
    veil: [52, 74, 210], haze: [140, 160, 255], hazeA: 0.07, star: [226, 232, 255],
    ink: "#f3f4ff", inkDim: "#bcc4ec", shadow: "rgba(2,3,16,0.65)", name: "#ffdf9e", nameHi: "#fffaea",
    glow: [255, 206, 128], edge: [255, 148, 92], white: [255, 250, 238], lit: [255, 214, 146], line: [206, 214, 255], pale: [238, 240, 255],
    body: [38, 58, 178], metal: [214, 172, 104],
  }),
  // Mix & Match: a plum night, tangerine light
  mixmatch: room({
    sky: ["#110709", "#1d0c10", "#2b1318", "#3a1a20"],
    veil: [170, 70, 74], haze: [255, 170, 100], hazeA: 0.06, star: [255, 238, 226],
    ink: "#fdf1e8", inkDim: "#dcbdb2", shadow: "rgba(12,4,5,0.65)", name: "#ffc56b", nameHi: "#fff4d8",
    glow: [255, 170, 80], edge: [236, 92, 72], white: [255, 247, 230], lit: [255, 200, 116], line: [242, 214, 196], pale: [255, 230, 196],
    body: [160, 62, 58], metal: [214, 160, 78],
  }),
  // The Full House: a petrol-blue night round a lit house, its rooms in clay, green, blue and dusk
  milestones: room({
    sky: ["#060d13", "#0a161e", "#0e1e28", "#132833"],
    veil: [40, 84, 104], haze: [255, 190, 120], hazeA: 0.07, star: [236, 244, 255],
    ink: "#f6efe2", inkDim: "#b7c0c2", shadow: "rgba(0,0,0,0.6)", name: "#ffcf86", nameHi: "#fff3d9",
    glow: [255, 176, 88], edge: [255, 146, 78], white: [255, 246, 228], lit: [255, 200, 128], line: [233, 223, 204], pale: [255, 224, 176],
    body: [154, 74, 50], metal: [204, 158, 88],
  }),
  // ——— The earlier styles, for greetings already shared ———
  mandala: MIDNIGHT_PALETTE,
  // Rosé Bubbly: a mauve-rosé night, blush light, rose-gold name
  toast: {
    sky: ["#100710", "#26101f", "#3f1a30", "#5a2640"],
    veil: [140, 50, 100],
    haze: [255, 170, 150],
    hazeA: 0.07,
    star: [255, 228, 236],
    ink: "#fff3ee",
    inkDim: "#ecc6d2",
    shadow: "rgba(16,4,10,0.65)",
    name: "#ffc4b0",
    nameHi: "#fff1ec",
    glow: [255, 180, 190],
    edge: [255, 120, 160],
    white: [255, 236, 232],
    lit: [255, 205, 170],
    line: [246, 206, 196],
    pale: [255, 236, 228],
    body: [92, 34, 62],
    fireworks: [ROSE_GOLD, [255, 150, 185], [255, 236, 240], [240, 120, 170], [255, 214, 190]],
    confetti: [[255, 170, 195], [255, 214, 190], [255, 240, 236], [235, 130, 170]],
  },
  // Copper & Gilt: a warm copper night, gilt light through the doors
  doors: {
    sky: ["#0e0703", "#241306", "#40230c", "#5c3314"],
    veil: [150, 90, 40],
    haze: [255, 200, 120],
    hazeA: 0.07,
    star: [255, 240, 210],
    ink: "#fff6e6",
    inkDim: "#e2d0b0",
    shadow: "rgba(12,7,2,0.65)",
    name: "#f6c35a",
    nameHi: "#fff3d0",
    glow: [246, 195, 90],
    edge: [214, 130, 60],
    white: [255, 240, 205],
    lit: [246, 195, 90],
    line: [228, 196, 140],
    pale: [255, 238, 196],
    body: [88, 58, 34],
    fireworks: [[246, 195, 90], [255, 240, 205], [214, 130, 60], [255, 170, 110], [230, 210, 160]],
    confetti: [[246, 195, 90], [214, 130, 60], [255, 240, 205], [200, 160, 100]],
  },
  // Neon Skyline: violet city night, cyan and pink neon, amber windows
  windows: {
    sky: ["#05040f", "#0f0a26", "#241242", "#4a1552"],
    veil: [110, 40, 170],
    haze: [255, 95, 162],
    hazeA: 0.1,
    star: [220, 240, 255],
    ink: "#eef3ff",
    inkDim: "#c3c8e6",
    shadow: "rgba(4,3,14,0.7)",
    name: "#4de1ff",
    nameHi: "#e6fcff",
    glow: [77, 225, 255],
    edge: [255, 95, 162],
    white: [230, 250, 255],
    lit: [255, 210, 122],
    line: [150, 225, 255],
    pale: [255, 240, 210],
    body: [52, 30, 100],
    fireworks: [[77, 225, 255], [255, 95, 162], [255, 210, 122], [170, 120, 255], [230, 250, 255]],
    confetti: [[77, 225, 255], [255, 95, 162], [255, 210, 122], [170, 120, 255]],
  },
  // Saffron Dusk: plum dusk warming to orange at the foot, saffron lanterns
  lanterns: {
    sky: ["#0f0617", "#25102c", "#4a1a3a", "#86372f"],
    veil: [150, 60, 90],
    haze: [255, 140, 60],
    hazeA: 0.12,
    star: [255, 236, 214],
    ink: "#fff0e0",
    inkDim: "#ecd0c0",
    shadow: "rgba(16,5,12,0.65)",
    name: "#ffc47a",
    nameHi: "#fff1dc",
    glow: [255, 170, 90],
    edge: [255, 110, 70],
    white: [255, 238, 214],
    lit: [255, 196, 122],
    line: [240, 200, 160],
    pale: [255, 236, 206],
    body: [86, 36, 58],
    fireworks: [[255, 154, 60], [255, 196, 122], [255, 110, 150], [255, 238, 214], [255, 120, 80]],
    confetti: [[255, 154, 60], [255, 196, 122], [255, 110, 150], [255, 238, 214]],
  },
  // Aurora Violet: a violet night with an aurora-green edge, lilac stars
  stars: {
    sky: ["#06030e", "#130a29", "#221448", "#2c1f63"],
    veil: [120, 70, 210],
    haze: [110, 240, 200],
    hazeA: 0.09,
    star: [235, 230, 255],
    ink: "#f3efff",
    inkDim: "#cfc6ea",
    shadow: "rgba(6,3,16,0.7)",
    name: "#e3d4ff",
    nameHi: "#ffffff",
    glow: [190, 160, 255],
    edge: [110, 240, 200],
    white: [240, 236, 255],
    lit: [214, 196, 255],
    line: [200, 186, 240],
    pale: [244, 240, 255],
    body: [60, 40, 120],
    fireworks: [[190, 160, 255], [110, 240, 200], [255, 170, 230], [240, 236, 255], SILVER],
    confetti: [[190, 160, 255], [110, 240, 200], [255, 170, 230], [240, 236, 255]],
  },
  // Emerald & Ruby: a royal emerald night, ruby and gold sparks
  crown: {
    sky: ["#010c08", "#031a14", "#062a20", "#0b3d2e"],
    veil: [20, 120, 85],
    haze: [255, 77, 109],
    hazeA: 0.07,
    star: [225, 255, 240],
    ink: "#f3fbf6",
    inkDim: "#c0dccf",
    shadow: "rgba(1,10,7,0.7)",
    name: "#ffd86b",
    nameHi: "#fff7dc",
    glow: [255, 216, 107],
    edge: [255, 77, 109],
    white: [255, 246, 220],
    lit: [255, 216, 107],
    line: [236, 217, 164],
    pale: [255, 244, 204],
    body: [16, 74, 56],
    fireworks: [[255, 77, 109], [255, 216, 107], [90, 235, 170], [255, 246, 220], [255, 140, 160]],
    confetti: [[255, 77, 109], [255, 216, 107], [90, 235, 170], [255, 246, 220]],
  },
  // Crimson & Ivory: a deep crimson night, red calendar pages, ivory words
  calendar: {
    sky: ["#0e0203", "#230607", "#3e0b0d", "#5a1212"],
    veil: [150, 30, 40],
    haze: [255, 180, 120],
    hazeA: 0.07,
    star: [255, 236, 230],
    ink: "#fff4ec",
    inkDim: "#ecccc6",
    shadow: "rgba(14,2,3,0.7)",
    name: "#fff1e0",
    nameHi: "#ffffff",
    glow: [255, 120, 105],
    edge: [255, 70, 60],
    white: [255, 244, 236],
    lit: [255, 200, 150],
    line: [245, 215, 200],
    pale: [255, 240, 230],
    body: [110, 24, 28],
    fireworks: [[255, 70, 60], [255, 244, 236], [255, 200, 110], [255, 140, 120], [255, 110, 150]],
    confetti: [[255, 70, 60], [255, 244, 236], [255, 200, 110], [255, 150, 130]],
  },
  // Fuchsia Ribbon: a fuchsia night, a fuchsia box, gold ribbon and mint confetti
  gift: {
    sky: ["#0e0214", "#260734", "#430d52", "#601270"],
    veil: [180, 40, 160],
    haze: [255, 200, 90],
    hazeA: 0.08,
    star: [255, 230, 250],
    ink: "#fff0fb",
    inkDim: "#ecc8e6",
    shadow: "rgba(14,2,16,0.7)",
    name: "#ffcf5c",
    nameHi: "#fff6dc",
    glow: [255, 120, 200],
    edge: [255, 200, 90],
    white: [255, 240, 250],
    lit: [255, 207, 92],
    line: [255, 190, 230],
    pale: [255, 240, 220],
    body: [120, 30, 120],
    fireworks: [[255, 120, 200], [255, 207, 92], [120, 240, 210], [255, 240, 250], [190, 120, 255]],
    confetti: [[255, 120, 200], [255, 207, 92], [120, 240, 210], [255, 240, 250]],
  },
  // Moonlit Teal: a deep teal night, moonlight and sage
  moon: {
    sky: ["#020b0c", "#05191c", "#0a2a2e", "#0f3e42"],
    veil: [20, 110, 110],
    haze: [156, 201, 185],
    hazeA: 0.07,
    star: [230, 250, 245],
    ink: "#eef6f2",
    inkDim: "#b4d2c9",
    shadow: "rgba(2,10,11,0.7)",
    name: "#f3ecd2",
    nameHi: "#ffffff",
    glow: [243, 236, 210],
    edge: [156, 201, 185],
    white: [250, 248, 236],
    lit: [243, 226, 170],
    line: [200, 225, 212],
    pale: [250, 246, 230],
    body: [18, 70, 72],
    fireworks: [[243, 236, 210], [156, 201, 185], [255, 214, 150], [200, 240, 255], [250, 248, 236]],
    confetti: [[243, 236, 210], [156, 201, 185], [255, 214, 150], [250, 248, 236]],
  },
};

export function paletteOf(style: FilmStyleId): FilmPalette {
  return FILM_PALETTES[style] ?? MIDNIGHT_PALETTE;
}

/** "#rrggbb" as an Rgb. */
export function hexRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** The night-blue the scenes draw their solids in, as their reference shade. */
const NIGHT_REF = 34 + 45 + 92;

/** Whether a colour is one of the scenes' night-blue solids (a door, a page, the box). */
export function isNightBlue([r, g, b]: Rgb): boolean {
  return b > r + 12 && b >= g && Math.max(r, g, b) <= 140;
}

/**
 * The scenes' colours in a palette: night-blue solids become the palette's body colour at
 * the same depth, and the scenes' gold, champagne and pale light become its own.
 * `gold`, `champ` and `pale` are the scenes' constants, matched by identity.
 */
export function makeTint(pal: FilmPalette, gold: Rgb, champ: Rgb, pale: Rgb): (rgb: Rgb) => Rgb {
  if (pal === MIDNIGHT_PALETTE) return (rgb) => rgb;
  return (rgb) => {
    if (rgb === gold) return pal.lit;
    if (rgb === champ) return pal.line;
    if (rgb === pale) return pal.pale;
    if (pal.body && isNightBlue(rgb)) {
      const k = (rgb[0] + rgb[1] + rgb[2]) / NIGHT_REF;
      const [r, g, b] = pal.body;
      return [Math.min(255, Math.round(r * k)), Math.min(255, Math.round(g * k)), Math.min(255, Math.round(b * k))];
    }
    return rgb;
  };
}
