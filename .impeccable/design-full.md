---
name: New Year 2027 — Midnight Champagne & Starlight
description: The last minute of 2026 turning over for one name, in champagne light on a midnight sky.
colors:
  night-950: "#080c1c"
  night-900: "#0f1633"
  night-800: "#1a234a"
  night-700: "#26305e"
  night-500: "#3b4785"
  starlight: "#fbf8f1"
  ink: "#f6f1e7"
  ink-dim: "#cfc8da"
  ink-faint: "#9d95b0"
  gold: "#ffd86b"
  gold-deep: "#f2b84a"
  champagne-line: "#f0d6a0"
  amber: "#ff9f5a"
  white-gold: "#fff4d6"
  silver: "#d6e2ff"
  rose-gold: "#ffbe9e"
  alert: "#ff8e7a"
typography:
  display:
    fontFamily: "Bodoni Moda, Eczar, Georgia, serif"
    fontSize: "2.75rem"
    fontWeight: 600
    lineHeight: 0.98
    letterSpacing: "-0.02em"
  display-sm:
    fontFamily: "Bodoni Moda, Eczar, Georgia, serif"
    fontSize: "3.3rem"
    fontWeight: 600
    lineHeight: 0.98
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Bodoni Moda, Eczar, Georgia, serif"
    fontSize: "2.3rem"
    fontWeight: 600
    lineHeight: 1.02
    letterSpacing: "-0.015em"
  panel-title:
    fontFamily: "Bodoni Moda, Eczar, Georgia, serif"
    fontSize: "1.35rem"
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontSize: "1.08rem"
    fontWeight: 600
    lineHeight: 1.4
  field:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontSize: "1.35rem"
    fontWeight: 500
    lineHeight: 1.25
  wish:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontSize: "1.04rem"
    fontWeight: 400
    lineHeight: 1.375
  label:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 400
    lineHeight: 1.375
  maker:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontSize: "0.82rem"
    fontWeight: 400
    lineHeight: 1.375
  tile:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontSize: "0.76rem"
    fontWeight: 500
    lineHeight: 1.25
  numeral:
    fontFamily: "Bodoni Moda, Eczar, Georgia, serif"
    fontSize: "0.95rem"
    fontWeight: 600
    lineHeight: 1
  wordmark:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontWeight: 760
    letterSpacing: "-0.025em"
    fontVariation: "\"wdth\" 112"
rounded:
  full: "9999px"
  tile: "1rem"
spacing:
  inset: "24px"
  inset-tight: "20px"
  step-gap: "36px"
  control-gap: "8px"
  column: "30rem"
  column-wide: "34rem"
  drawer: "28rem"
components:
  button-flame:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.night-950}"
    rounded: "{rounded.full}"
    padding: "0 28px"
    height: "56px"
  button-flame-hover:
    backgroundColor: "#ffe08a"
  button-ring:
    backgroundColor: "{colors.night-900}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    padding: "0 20px"
    height: "48px"
  button-ring-hover:
    backgroundColor: "{colors.night-700}"
    textColor: "{colors.starlight}"
  button-quiet:
    textColor: "{colors.ink-dim}"
    rounded: "{rounded.full}"
    padding: "0 12px"
    height: "44px"
  chip-style:
    textColor: "{colors.ink-dim}"
    rounded: "{rounded.full}"
    padding: "0 16px"
    height: "44px"
  chip-style-selected:
    backgroundColor: "{colors.starlight}"
    textColor: "{colors.night-950}"
  field-draft:
    textColor: "{colors.starlight}"
    typography: "{typography.field}"
    padding: "0 0 10px"
  step-number:
    textColor: "{colors.ink-dim}"
    typography: "{typography.numeral}"
    rounded: "{rounded.full}"
    size: "28px"
  step-number-active:
    textColor: "{colors.gold}"
  share-action:
    textColor: "{colors.ink-dim}"
    typography: "{typography.tile}"
    rounded: "{rounded.tile}"
    height: "64px"
  share-action-hover:
    backgroundColor: "{colors.night-700}"
    textColor: "{colors.starlight}"
  message-tile:
    backgroundColor: "{colors.night-900}"
    textColor: "{colors.ink-dim}"
    rounded: "{rounded.tile}"
  maker-mark:
    textColor: "{colors.ink-faint}"
    typography: "{typography.maker}"
  toast:
    backgroundColor: "{colors.starlight}"
    textColor: "{colors.night-900}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
---

# Design System: New Year 2027 — Midnight Champagne & Starlight

## Overview

**Creative North Star: "Midnight Clockwork"**

Every screen is a deep midnight-indigo sky with seeded, twinkling stars. In it turns one clockwork star-mandala in fine champagne linework: a 60-tick dial, twelve hour jewels, a twelve-circle rosette and "2027" at its heart. The greeting is the last minute of 2026 turning over for one name: the hour bead runs the dial, the 6 rolls to a 7, a chime ring breaks outward, fireworks answer, and the recipient's name blooms in champagne gold.

Since 15 Dec 2026 the maker at `/` opens on the Drawing Set instead (the user's request: the studio's first room "at starting, for the basic ones"), and steps through the other nineteen films with Previous and Next: the same night, with a drafting sheet of a living room in place of the mandala. The room draws itself line by line, twelve ticks count the hours along "2026"'s dimension line, the year turns to 2027 and the window, lamps and sofa light warm at midnight; there are no fireworks. The mandala and its fireworks are one of the twenty (Midnight Mandala), and what greetings made before that, and the bulk sender's, still play.

One canvas renderer (`src/midnight/renderer.ts`) on a 1080×1920 logical frame and one 14-second timeline (`src/midnight/timeline.ts`) draw the maker's live preview, the replay and the exported MP4, so the page shows exactly what gets sent. The DOM sits over that sky as a single centred column: fields standing on a fine floor line, champagne-ring controls, one gold action. States draw themselves: export progress is that line lighting from the left; failures are short coral notes.

Density is low and type is large. Motion is exponential ease-out for things arriving (staggered rise-in, drawer, panel swaps) and a spring for things you press. Ornament comes from the world's own materials (stars, linework, jewels, fireworks); there are no clip-art flutes, balloons, clock emoji or glitter "2027".

**Key Characteristics:**
- Full-bleed midnight sky with seeded parallax stars, drawn on canvas.
- One clockwork mandala in champagne linework; fireworks after the stroke of midnight.
- Champagne gold reserved for lit things.
- Bodoni Moda for lettering, Anek Latin (Interioring's face) for UI, Eczar as the Devanagari fallback.
- Every line is the floor line, under fields and rows alike; controls are champagne rings, never cards.
- Springy controls, ease-out-expo arrivals, one glint.

## Colors

Midnight-indigo grounds, warm starlight inks, a single champagne gold for lit things, and firework pigments that live only on the canvas.

### Primary
- **Champagne Gold** (gold): Lit things only: the recipient's name in the film and the maker preview, the hour jewels, firework cores, the one flame button on a screen, the active step numeral, the focused field's lit line, focus outlines, the caret, text selection, and the export progress line and percentage. **Deep Champagne** (gold-deep) is defined as its companion but is not used in the DOM; treat it as reserved.

### Secondary
- **Champagne Line** (champagne-line): The stroke of every ring control (`.star-ring`, at 42%). The canvas mandala uses the same family of warm cream linework.
- **Spark Amber** (amber): Spark heat only: firework trails, willow and ring outer shells, the faint warm haze at the sky's foot. Never UI.
- **White Gold** (white-gold), **Silver** (silver), **Rose Gold** (rose-gold): Firework shell pigments in the film's choreography. Canvas only.

### Neutral
- **Midnight** (night-950): The page ground, `theme-color`, and the text on gold and starlight fills. **Night 900** is the ring-button and message-tile wash (40–45%); **Night 700** is the hover wash on ring buttons, share actions and Copy. Night 800 and 500 complete the ramp and are reserved.
- **Starlight** (starlight): Headings, field values, the selected chip and toast fills, the 62% dot rule of field edges.
- **Ink** (ink): Default text, step labels, the wish in the film.
- **Dusk Ink** (ink-dim): Secondary copy, helper notes, quiet buttons, resting share-action labels, the "With love," prefix.
- **Faint Ink** (ink-faint): The maker's mark, privacy note, placeholders, "(optional)".
- **Coral** (alert): Errors only: inline notes, the invalid field's line, the Hide confirm. Always with text.

### Named Rules
**The Lit Things Rule.** Gold marks only what is lit: the name, the jewels and firework cores, focus, and the single active control. A screen never shows two flame buttons; a selected chip is starlight, not gold.

**The Spark Heat Rule.** Amber, white gold, silver and rose gold are firework pigments. They never fill buttons, text or chrome. Coral is only for errors.

## Typography

**Display Font:** Bodoni Moda (with Eczar, Georgia, serif). Self-hosted, roman and italic, weights 400–900, Latin only.
**Body Font:** Anek Latin (with system-ui, sans-serif). Variable, weights 100–800, width 75–125%.
**Devanagari fallback:** Eczar, self-hosted Latin, Latin-ext and Devanagari subsets, so a name typed in Devanagari falls through Bodoni Moda to Eczar.

**Character:** Bodoni Moda's hairline contrast reads as engraved champagne for names and titles; Anek Latin, Interioring's own face, carries every control. The Interioring wordmark is Anek at 760 weight, 112% width.

### Hierarchy
- **Display** (Bodoni 600, 2.75rem, 3.3rem at sm, 0.98, -0.02em): the maker h1 "Ring in 2027" only, balanced, in starlight.
- **Headline** (Bodoni 600, 2.3rem, 1.02): the faded or missing greeting h1.
- **Panel title** (Bodoni 700, 1.35rem): drawer panels ("Post it with this message", feedback).
- **Title** (Anek 600, 1.08rem): step labels.
- **Field** (Anek 500, 1.35rem): name and sender values. The wish textarea is Anek 400, 1.15rem, 1.5 leading.
- **Body** (Anek 400, 1.04rem, snug): the intro line, capped at 32ch, pretty-wrapped.
- **Label** (Anek 400, 0.9rem): helper notes, counters (tabular), errors. Share-action labels are Anek 500 at 0.76rem; the maker's mark 0.82rem.
- **Canvas lettering (1080×1920):** the name is Bodoni 700, 140px shrinking to 80px within 920px (two lines max), in gold with a champagne aura and one white-gold shimmer. The opening title "A New Year greeting for" is Anek 400 40px over the name in Bodoni 600. The wish is Anek 420, 50 down to 36px within 880px, at most 4 lines, rag balanced. "With love, <name>" is Anek 400 prefix (Dusk Ink) plus 650 name (Ink) at 42px (28px min). The closing settles name ≤104px (84px for two lines), wish ≤42px, sender ≤38px, scaled together no lower than 70%; then "Happy New Year 2027" Bodoni 600 54px, the closing line Anek 400 32px, and the lockup at 28px.

### Named Rules
**The Two Voices Rule.** Bodoni Moda writes names, titles and step numerals. Anek Latin writes everything you operate. Never set UI in Bodoni or a greeting name in Anek.

## Layout

The sky canvas is full-bleed and fixed behind the content. Content is one centred column (30rem, 34rem at md) with a 24px inset and safe-area padding. On `/` the header is followed by a reserved stage box (min(23rem, 46svh), min(26rem, 48svh) at sm) where the canvas draws the chosen film (the Drawing Set to start with) and the typed name beneath it, with the film picker under the box on a phone (its arrows on the box's edges from md), then three numbered steps 36px apart. On phones "Light up 2027" is pinned in the thumb zone over a fade to midnight (and `scroll-padding-bottom: 8.5rem` keeps focused fields clear); it returns to the flow at md. The chip row scrolls past the gutter.

`/g/:id` is one 100dvh stage: "Play with music" top-left, Replay top-right. The film plays at full height (repeat greetings keep a 76px strip for "Skip to send"). At 11.8s the share drawer (max 28rem, 20px inset) rises over 700ms ease-out-expo, and the canvas eases up and smaller to make room. Drawer states (actions, message, feedback, progress, ready) replace each other in place with `swap-in`; each reserves its own height.

Breakpoints: sm 640px, md 768px, and a 380px switch for the feedback line's long form.

## Elevation & Depth

Depth is the sky's: a vertical night gradient, parallax star layers, the mandala's champagne glow and firework light, all on canvas. The DOM is flat rings and fine lines over it, with soft, warm lifts only on controls that respond.

### Shadow Vocabulary
- **Flame lift** (`0 10px 30px -10px rgba(255,216,107,0.55), 0 2px 6px rgba(2,4,14,0.45)`; hover `0 14px 36px -10px rgba(255,216,107,0.7), …`): the flame button.
- **Ring hover glow** (`0 8px 22px -12px rgba(255,216,107,0.55)`): ring buttons and chips on hover; the selected chip holds it at 0.7.
- **Champagne ring** (`inset 0 0 0 1.5px color-mix(in srgb, #f0d6a0 42%, transparent)`): the stroke of ring buttons, unselected chips, resting numerals and message tiles. Not elevation.
- **Active numeral** (`inset 0 0 0 1.5px gold, 0 0 14px -2px gold 45%`).
- **Toast drop** (`0 8px 24px -6px rgba(0,0,0,0.5)`).

### Named Rules
**The Flat Sky Rule.** Nothing is a raised card. Lifts belong to things you press (flame, ring hover) and the transient toast; panels are rings on the sky.

## Shapes

Controls are pills (9999px). Step numerals are 28px rings. Share actions and message tiles are soft 16px-radius shapes; share actions show their fill only on hover. Fields have no box: their only edge is the floor line (Inputs / Fields), which turns coral when a field is invalid. The canvas geometry is circular: dial, tick ring, jewels, rosette of twelve circles, orbit of 72 dots.

## Components

### Buttons
- **Shape:** pill, Anek 600. Springy: transitions run 300ms on `cubic-bezier(0.34, 1.56, 0.64, 1)`; press scales to 0.97 in 100ms. Disabled at 55% opacity.
- **Flame (primary):** gold fill, midnight text, 56px, 28px sides, 1.06rem, flame lift and the glint (a white band crossing every 6s after 2.2s). Hovers to #ffe08a and scale 1.015. One per screen: "Light up 2027", "Send on WhatsApp", "Save video", "Send one back to <sender>", "Make one for someone", "Copy message".
- **Ring (secondary):** 40% night-900 wash, champagne ring, ink text, 48px, 20px sides. Hovers to 70% night-700, starlight text, scale 1.03, ring glow.
- **Quiet:** text only, ink-dim, 44px; starlight and underlined on hover.
- **Focus:** a 2px gold outline at 3px offset, following each control's shape.

### Chips
- **Style:** wish-style radio pills, 44px, champagne ring, ink-dim, Anek 500 0.95rem; spring hover to scale 1.05 with ring glow, press 0.95. One Tab stop; arrows move the selection.
- **State:** selected is a starlight fill with midnight text, never gold.

### Inputs / Fields
- **The floor line**, the site's one line (28 Dec 2026; the user, of the line under the studio's fields: "do it same for everything in the entire website"): a 1px starlight hairline at 26% that fades out to the right over its last third. Lit, a 1.6px line of the film's lit colour draws in along it from the left (0.7s exponential ease-out), even, fading only where the floor does; resting, it stays at 35% and 1px. Both are borders on one foot, so they round to whole screen pixels: one pixel at rest and two lit on a laptop at 125%. It lies under every field and choice, between steps (35% once a step is done), after a section's heading, under the maker's nav and between rows, and it is progress. It replaced the starlight dots, the maker's line lit from the middle, plain rules and thick bars.
- **Style:** transparent, values in starlight, placeholders in faint ink. The wish box grows with its text.
- **Error:** the line turns coral, with a `role="alert"` coral note below.
- **On the maker** (`/`): the step numeral stands in for the label's lamp. The recipient's name is typed in Bodoni Moda 600 at 1.75rem, as the film will show it; its placeholder stays in Anek.
- **The studio's gallery-floor field** (`.draft-field`, 21 Dec 2026, where the floor line began; `/business`, `/team` and `/send`). The user turned down the dotted line, a boxed panel and a dimension line. The design is made for interior studios:
  - **Label:** above, in small tracked uppercase Anek (`.draft-label`, ink-dim), led by a 6px lamp: starlight 32% when off, the lit colour at 62% once something is written, fully lit with a 3px halo and a 12px glow while the field is in use.
  - **Writing:** Anek 500 in starlight, on a 1px starlight floor at 26% that fades out to the right (40% on hover). No reflection of the writing (the user saw it as stray letters, 21 Dec 2026).
  - **Focus:** the floor line lights (above). Nothing follows the typed text. This and the lamp are the focus indicator.
  - **Written but not focused:** the floor line stays at 35%.
  - **Error:** everything lit turns coral.
  - **Placeholders:** start "e.g." and are set lighter (ink-faint, 400).
  - **No box, no fill.**

### Step Numbers
Bodoni numerals in 28px champagne rings. The step in focus (or step 1 while the name is empty) lights gold with a soft gold ring glow.

### Business Studio Wizard
`/business` and `/team` run as three steps (21 Dec 2026; four before): Film, Details (one screen: the business, then the greeting), Send. A step list sits at the top: the three step numerals joined by the floor line (faintly lit once a step is done), each with its label, the current one lit gold. Done steps are buttons back. Each screen opens with a Bodoni title that takes focus (no eyebrow). Each step has exactly one flame button. On the Film step it is "Choose this style", right under the style's name and line, with a faint "Next: your details" beside it; on a computer that step is two columns (heading, style and button on the left, the film between its arrows on the right, the style's scene fading in from the gap between them). The details put "Make my film" beside "Back" after the last field, on the page itself (no strip or overlay); the whole studio wears the chosen style's colours (`pageTheme`), so the buttons, rings, chips and fields follow the film; the form's two parts are headed in Bodoni with the floor line after the words, and on a computer the film plays beside the form as it is typed. Step 3 has no bar: its flame action is "Send on WhatsApp"; on a computer the film is on the left and the actions beside it. Behind the details the style's night is dimmed by a 50% night-950 veil so the fields read; on the other steps it frames the step's film. Step 3 has no summary of the details; "Edit details" goes back to them.

### Studio buttons
`GoButton` (`.studio-go`): the one action of a step, a 3.25rem pill of lit metal, a top-to-bottom gradient of the theme's `--color-gold` with an inset highlight on top and a darker bevel below, a soft glow of the same colour, night-950 Anek 650 label. On its right a 2.5rem disc (night-950 at 14%) holds the chevron; on hover the pill lifts 2px and brightens and the disc slides 4px on; pressed it scales to 0.97. `BackButton` (`.studio-back`): a ring pill on night-950 at 45%, its chevron in a disc that slides 3px back on hover. Reduced motion keeps the colours and drops the movement.

### Maker form
The maker's form floats on the night with no box (21 Dec 2026): no border, no panel. Behind it is a soft radial pool of night-950 (72% at the middle, 45% at 70%, clear at the edge, reaching 3rem past the form), with no edge to read as a card.

### Film deck (maker)
A carousel of cards, after the user's reference (21 Dec 2026). The chosen film is a card 72% of the screen wide on a phone (62% of the column from `md`):
- **Picture.** The live film, framed by a 9px spread of the card's colour with a hairline of the lit colour.
- **Badge.** A round tag on the top-right corner: the number in Bodoni in the lit colour, over "of 20".
- **Body.** The name in Bodoni 600 at 1.55rem, the group in tracked small caps in the lit colour, the film's line in ink-dim. No "Use this film" button (removed 21 Dec 2026; the film shown is the one used). Its sides are bitten by a ticket's two notches.
- **Colour.** The card's colour is the film's lit colour taken toward black (40%, deepening to 20% at the foot), so the Mandala is mustard, Pendant Hour bronze, Sky Lanterns rose-bronze. It is never mixed with the sky's blue, which turns it olive.

The previous and next films are fanned behind the live window at 84% scale and 62% opacity, each in its own colours, with 45% of each card showing and a chevron disc centred on that part. Their outer corners stay whole inside the deck at every width; nothing is cut at the column or screen edge. The part of a card under the window is clipped away, because the window shows the live canvas through it. A dim ±2 card shows as a thin edge behind. A change slides the side cards in from the direction moved, and the live card's words rise in.

### Navigation
No nav bar. The greeting page's two corner controls: "Play with music" is a ring pill that becomes quiet "Music off"; "Replay" is quiet.

### Share Drawer
A column of: the one flame action; the message tile (ringed, 16px radius, 45% night-900, two clamped lines in ink-dim plus a starlight "Copy" pill), which opens the full message in place; a grid of 64px share actions (20px Lucide line icon, stroke 1.8, over an Anek 500 label; spring lift of 2px and night-700 wash on hover): "Download video", "WhatsApp", "Copy link", "Edit"; a ring "Make one for someone else" for senders; Report (two-tap "Hide this greeting for everyone?") for recipients; and the quiet "Liked this?" line, which swaps in the feedback form.

### Copy confirmation
Every Copy says so where it was tapped: the clipboard icon pops into a tick (`.copied-pop`) and the label becomes "Copied" (or "Link copied") in gold within a gold ring, for 2.2 s, the button keeping its width. A failed copy says why in the toast.

### Export Progress
The floor line, lit from the left as far as the video has got, its leading end soft; a gold tabular percentage, "Drawing your video", and a quiet Cancel. Never a spinner.

### Maker's Mark
The official Interioring mark (the unaltered `MARK_PATH` from `src/greeting/brand.ts`, one `currentColor` fill) and "Made with love by **Interioring**", faint ink at 0.82rem. In the film it sits at the foot at 62% opacity, 27px (with "· ny27.interioring.com" in the video) until the closing lockup takes over.

### Midnight Film (signature)
Seconds: sky 0–1.8; opening title out 0.7–1.4; dial 0.45–2.3, ticks 0.7–2.6, rosette 1.1–3.5, "2026" 2.4–3.3; the hour bead runs the dial 3.6–5.6, quickening; the 6 rolls to 7 at 5.3–5.72; midnight at 5.6 with a chime ring to 7.1; eleven seeded bursts 5.85–12.45 (peony, ring, willow, crackle), all out before 14s; name blooms 8.0–9.2 with a shimmer 8.45–9.75; wish 9.1–10.2; sender 10.1–10.8; gift-first closing 11.7–12.8, then "Happy New Year 2027 / May your lives and homes shine brighter.", the lockup, and in the video only the invitation. The maker preview runs a quicker stage timeline already in 2027, settling at 3.3s, with a quiet idle burst beside the dial every 3.2s. Reduced motion shows the still at 10.9s.

**A business's film: ten rooms.** A business sets its film in one of ten rooms, each a real interior moment rather than a party scene: no chime ring, confetti or fireworks. "2026" shows in the room's own material, twelve things light one by one up to midnight, the 6 rolls to a 7, then the logo takes the year's place; the name, wish and sign-off follow as in the mandala film (`src/midnight/rooms/`).

| Room | The twelve hours | At midnight | The logo arrives |
|---|---|---|---|
| Drawing Set | ticks along a dimension line | the line drawing lights warm | wiped into the elevation's title block |
| Travertine Threshold | brass studs round the arch | the walnut pivot doors turn open | the brass nameplate turns over |
| Pendant Hour | twelve globes on a brass ring | every globe full | the opal pane gives way to its plate |
| Lime Plaster | small lights in the wall | a cove washes the wall | a roundel pressed into the plaster takes its shape |
| Brass Inlay | ivory wedges in a terrazzo medallion | a polisher's sheen crosses | the centre stone turns over |
| Courtyard Light | lamps along the water | the niche fills with light | it rises into the niche |
| Material Board | pins across the card | window light on the board | the card turns over |
| Candlelit Table | candles struck one by one | all eight alight | the place card turns over |
| Fluted Reveal | slats of light over the frame | the reeded panels slide into the wall | in the opened reveal |
| Twelve Steps | a tread for each hour | the landing's niche brightens | in the arch, where the year stood |

**Six project films** (21 Dec 2026, `src/midnight/project/`) follow a project from idea to reveal, on the same timeline and rules as the rooms. They took the places of Brass Inlay, Candlelit Table, the mandala, Constellation, Gift Unwrap and Moon Arch in the pickers; those six are retired, still played by greetings made in them.

| Film | The twelve hours | At midnight | The logo arrives |
|---|---|---|---|
| Concept Sketch | marker colours tried on a test strip, each washing into a pen sketch of a living-room corner | the 6 is struck through and a 7 written in, in a revision cloud; the lamp glows in yellow marker | a printed card taped onto the page |
| Floor Plan | ceiling lights, room by room, in a plan drawn in ivory | the dining pendant lights, every room warms, light spills from the windows | stamped in the living room's rug |
| Colour of the Year | a shade swings out of the fan deck, cool to the left, warm to the right | a brass strip lifts out of the deck: "Midnight Brass" | on a paint-chip card rising from behind the fan |
| The Model | a piece drops into the cut-away room as dusk turns to night | the pendant drops in and lights; the 6 on the print rolls to a 7 | the framed logo is hung in the print's place |
| Lit Shelf | a niche of the oak unit lights, its piece stepping out of the dark | the candles catch and the brass 2027 lights from behind | halo-lit on a brass-edged plate in the middle niche |
| Before & After | the slider moves a step, the finished room behind it, the bare site ahead | the slider crosses the year: the chalked 6 becomes a brass 7, then the lamps come on | a brass-edged sign on the finished wall |

Three films of Interioring's own followed on 23 Dec 2026, after the twenty. Each shows the work itself, at a moment of a project no other film shows (a first set, a rug, painted doorways and a stone jaali, was turned down as craft and architecture rather than interior design):

| Film | Its hours | Midnight | The logo |
|---|---|---|---|
| 2027 mm (the site visit) | a pencil tick struck along the tape, a gleam of the laser running to it | the reading clicks from 2026 to 2027 mm, the wall is finished along the laser's line and a console made to measure slides in | mounted on the finished wall, over the dimension line |
| Modular Kitchen (the fitting) | a unit lands in its marked place | the oven clock reads 00:00 and the strip light runs along under the cabinets | mounted on the splashback, in that light |
| Handover Day (the last day) | a light comes on in the finished living room | the linen falls from a brass 2027 on the walnut wall, lit from behind; the keys on the table catch the light | mounted on the walnut in the year's place, lit from behind like a sign |

Handover Day is the one film made of pictures: its room (walnut, a deep green sofa, brass, marble, linen) is rendered ahead, one light at a time, and the lights are added together as the hours bring them on. It is the film's second version. The first opened on a pile of blue-white dust sheets over furniture that looked like clip art, and the user turned it down on 23 Dec 2026 ("handover is not nice") and chose "keep the idea, make it nicer": warm and realistic, a room from the first second, with two pieces of linen. Its colours come from that room: an espresso night the walnut fades into, linen words (#f6efe4), a name in lit brass (#ffd591) and the sofa's green. Behind a page it is the walnut's flutes under three slow spots, the lamp low on the left and the last of the dusk on the right.

Four trend films followed on 29 Dec 2026 (the user's request: "trendy films", one of them on the viral "7"). They are drawn by code with a furniture kit of their own (`src/midnight/project/trendKit.ts`), in saturated rooms with a lit, lived-in look:

| Film | Its hours | Midnight | The logo |
|---|---|---|---|
| A Year in Rooms (the picture in a picture) | the camera passes through a room's picture into the next month's room, January to December | the twelve hang together, their picture lights come on, the brass 6 turns to a 7 | hung in the middle of the twelve |
| Colour Drench (one colour over everything) | a roller's stroke, floor to ceiling, over wall, trim and furniture alike | the tape peels off: a crisp 2027 in bare plaster, the lamps on | hung in the year's place |
| Mix & Match (the style spinner) | the lamp, the wall or the sofa slides on to another of five styles, each named on a tag | all three click into the Indo-modern room, the cuts close and the lamp comes on | hung on the wall |
| Six, Seven (the 6-7 meme) | a bulb on the rail, and the glass 6 and 7 trade places on one pulley while brass scales tip | the 7 drops home and every lamp lights | the lamps are drawn up and the sign let down on their cords |

The Concept Sketch is the one film on paper: warm paper (`ground` #e9e0cf), pen ink #2a2420 and a terracotta name #9c3d1f, the name's glow kept faint (`auraA`). The paper fills the frame (and the maker's card window), never the page round it, which keeps the film's dark sky with light words (`page`). It and Before & After letter in Architects Daughter (`hand` in DESIGN.md), only inside the film.

A logo sits on a plate or card in its own background's colour (ivory behind a dark mark, night blue behind a light one), whole and never cropped. The ten celebrations (the mandala's business extras, toast, doors, windows, lanterns, constellation, crown, calendar, gift and moon) came after the rooms in both pickers, so the site had twenty films in all (the user's request, 15 Dec 2026: every film in the final app). From 21 Dec 2026 the pickers offered twenty, in this order (Interioring's own three came after them on 23 Dec, making twenty-three, and the four trend films on 29 Dec, making twenty-seven): Drawing Set, Travertine Threshold, Pendant Hour, Lime Plaster, Concept Sketch, Courtyard Light, Material Board, Floor Plan, Fluted Reveal, Twelve Steps, Colour of the Year, Champagne Toast, Golden Doors, City Windows, Sky Lanterns, The Model, Firework Crown, Calendar Flip, Lit Shelf, Before & After. Each picker shows a caption under the film's name (`line` in `shared/filmStyles.ts`) and its place in the set ("Film 15 of 20 · Celebrations"); on the maker, the Previous and Next arrows flank the name under the stage on a phone and sit on the stage card's edges from `md` up.

### Scoped exceptions (not the main system)
- **`html.diwali`** (`src/greeting/diwali.css`): restores the Diwali 2026 palette (red-oxide grounds #140703–#86341f, rice-powder #f4efe4, flame gold #ffc95c, alert #ff9a7a), Eczar as display, a powder ring and no glint, for old Diwali greeting links until they expire. Do not extend it.
- **`html.ny-night`** (`src/newyear/film/film.css`): the separate `/new-year` room-film maker's graphite-and-champagne look (#080a0f grounds, gold #f0d08c, Eczar display). It belongs to that surface only.
- **The rooms' palettes** (`src/midnight/palettes.ts`): each of the ten rooms has its own dark sky with light words that keep 4.5:1, a lit colour and a brushed metal drawn from its materials: blueprint navy, travertine, plum and opal, terracotta lime, green terrazzo, courtyard dusk, linen grey, oxblood, teal glass and indigo. The mandala keeps the Midnight Champagne colours above; a personal greeting takes the palette of the film it was made in (the Drawing Set's blueprint navy to start with), while the greeting page around it keeps the site's own tokens. The maker at `/` is the page that wears the film's palette (`pageTheme`, since 15 Dec 2026: the form card, its border, the step numerals, chips, buttons, field dots, the text and the gold button follow the film, fading over 0.6 s when the film changes; the mandala keeps the site's tokens); its text keeps 4.5:1 or better on the card and on the sky's foot (`tests/pageTheme.test.ts`). The studio's picker words keep the site's own text colours, 4.5:1 on every film's lower sky (tests). The studio page behind the picker takes the colours of the film being shown. The celebrations keep their own palettes (a purple dusk for the toast, gold for the doors, teal for the moon and so on). The six project films have theirs: a charcoal night round the sketchbook's paper, a near-black plan in ivory and lamp gold, a graphite night for the fan deck, a dusk violet for the model, bottle-green lacquer for the shelf and a cement night for the reveal. Interioring's own three: a plum night with the tape's yellow for 2027 mm, a terracotta night with oak and warm strip light for the Modular Kitchen, and the espresso night of Handover Day's walnut room.

## Do's and Don'ts

### Do:
- **Do** derive every greeting surface from the one Midnight renderer and timeline, so preview, replay and MP4 stay identical.
- **Do** keep gold (#ffd86b) for lit things: the name, jewels, firework cores, focus and the one active control.
- **Do** draw every line (under a field or a choice, between steps and rows, progress) as the one floor line, a starlight hairline that fades out to the right and lights from the left, and controls as champagne rings.
- **Do** use the spring easing on pills, chips and share actions, and ease-out-expo for arrivals, the drawer and the field sweep.
- **Do** keep the glint to the flame button only, and off under reduced motion.
- **Do** use the official Interioring mark path, filled with one colour, and the copy "Made with love by Interioring".
- **Do** report failures as short coral notes with a working fallback (the link).
- **Do** keep the Diwali and room-film palettes inside `html.diwali` and `html.ny-night`.

### Don't:
- **Don't** redraw, approximate, restyle or recolour the Interioring mark beyond a single fill.
- **Don't** use clip-art flutes, balloons, clock emoji, glitter "2027" or any e-card trope.
- **Don't** put controls on raised cards or frosted panels.
- **Don't** use amber, white gold, silver or rose gold in UI, or coral for anything but errors.
- **Don't** show more than one flame button on a screen.
- **Don't** set UI in Bodoni Moda or a greeting name in Anek Latin.
