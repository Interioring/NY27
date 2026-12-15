import type { WishStyle } from "./greeting.ts";

/**
 * Wishes a design studio sends (the user's approval, Dec 2026): to its homeowners
 * ("warm"), its architects and partners ("family"), the people on site and in the
 * workshop ("cheerful") and its own team ("playful"). The ids are the personal maker's
 * four styles, which saved greetings store; only the studio's labels differ. Soothing
 * and heartfelt, never techy (the user's request, 10 Dec 2026). "Another wish" cycles
 * through each list.
 *
 * The film's closing already says "Happy New Year 2027" and signs off "Warm New Year
 * wishes from <business>", so no wish says either: no "Happy New Year", no "Happy 2027",
 * no "from all of us" (the user asked for no repetition, 8 Dec 2026).
 */
export const BUSINESS_WISHES: Record<WishStyle, string[]> = {
  warm: [
    "May your home greet you warmly every evening, and may the year ahead leave room for slow mornings.",
    "Thank you for letting us into your home. May every corner of it hold good light and good company.",
    "May the rooms we shaped together fill with laughter, long meals and easy rest.",
    "Here’s to soft morning light on your walls and a year that always feels like coming home.",
    "May your new spaces age beautifully, and may the life inside them grow richer still.",
    "Whatever you dream up for your home next, may it begin gently and turn out lovely.",
  ],
  cheerful: [
    "Your hands turn our drawings into places people love. May the year bring steady work and proud days.",
    "For every joint that sits flush and every finish that glows, thank you. May your year be just as well made.",
    "May your tools stay sharp, your sites stay safe, and your family share in all you build.",
    "Thank you for the early starts and the careful last touches. May good fortune find your workshop.",
    "Stone, timber, brass and paint come alive with you. May the year be as rich to you.",
    "May the care you give every site find its way back to you, and to everyone at home.",
  ],
  family: [
    "Good rooms are made in good company. Thank you for yours; may the year bring many fine drawings together.",
    "May your plans come clear, your sites be kind, and your best ideas find their walls.",
    "Grateful for every sketch we argued over and every detail we got right together.",
    "May the year ahead bring generous clients, honest timelines and spaces you are proud to show.",
    "To the ones who make it all stand: may your year be steady and let in plenty of light.",
    "Here’s to the next project, and to building it patiently, side by side.",
  ],
  playful: [
    "You made this year’s rooms beautiful. May the next one give you time to enjoy your own.",
    "May your ideas arrive early, your samples match, and your evenings stay yours.",
    "For the late layouts, the third revisions and the good humour: thank you. Rest well, then dream big.",
    "May this studio stay a place where a bold idea gets a fair hearing and a warm cup of tea.",
    "New walls, new light, new skills. May the year grow you in every direction you hope for.",
    "However big the next brief is, we’ll draw it together. Here’s to bright days at the desk and beyond.",
  ],
};
