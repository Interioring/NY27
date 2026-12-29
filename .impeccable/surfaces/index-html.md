---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: ["src/midnight/renderer.ts","src/pages/Create.tsx","src/pages/GreetingPage.tsx"]
---

# Surface: New Year 2027 greeting app (create → greeting → share)

Scope: `/` (create), `/g/:id` (greeting + share, and the expired view), and the 1080×1920 "Midnight" film renderer that drives the preview, the replay and the MP4. Visitor mode: **Experience**. The greeting leads from the first viewport. Diwali 2026 is over: its maker is retired; Diwali links already sent still play their own film until they expire. `/new-year` (the room film) is a separate surface.

Audience and job: senders on phones over New Year make a greeting for one person (family, friends, clients) in under a minute and send it on WhatsApp or post it as a Status or Story; the bulk sender makes the same film for a contact list. Recipients watch midnight strike for their name, then make their own. Failures to avoid: a template e-card, reading like an ad, over-decoration, motion that fights typing.

Unresolved: none.

## Direction contract

THESIS: Each greeting is the last minute of 2026 turning over for one name: a clockwork star-mandala counts the hours down in champagne light, strikes midnight, and the sky answers in fireworks before the name blooms. It refuses the e-card: clip-art flutes, balloons, clock emoji, glitter "2027".

OWN-WORLD:
- Ground: a deep midnight-indigo sky (#080c1c to #0f1633, lift #1a234a), full-bleed, with seeded, twinkling, parallax stars.
- One clockwork mandala in fine champagne linework: a 60-tick dial, 12 hour jewels, a twelve-circle rosette, drawn progressively, then turning slowly.
- Champagne gold #ffd86b only for lit things: the name, the jewels, firework cores, the one active control. Amber #ff9f5a only as spark heat; coral #ff8e7a only for errors.
- Bodoni Moda sets the lettering; Anek Latin (Interioring's face) sets the UI.
- Fields and progress are starlight-dotted lines; controls are champagne rings, never cards.

STORY: The sender learns in one line that this makes a New Year 2027 film for one name, types it and watches it light beneath the mandala, launches it, then sends it on WhatsApp or saves the Status video. The recipient watches midnight strike for their name, then makes their own.

FIRST VIEWPORT: Mobile 390×844. Sky full-bleed. H1 "Ring in 2027" in Bodoni Moda about 44px, top-left at a 24px inset, one line of copy under it. A roughly 320px mandala with "2027" at its heart, idling (slow turn, twinkling, drifting motes), the typed name glowing in champagne beneath it. Step 1 directly below. "Light up 2027" pinned in the thumb zone, a slow glint crossing it. Signature moment, in the film: the hour bead runs the dial, the 6 rolls to 7, a chime ring breaks outward and the fireworks bloom. Motion grammar: exponential ease-out, staggered rise-in, one glint.

FORM: seed: none (pinned). The user's brief pins it whole: "Midnight Champagne & Starlight", "Starfield & Midnight Clockwork / Celestial Mandala", "Midnight Climax (2026 → 2027)", "Choreographed Text Reveal", "Keep the centered single-column layout over the full-bleed animated <canvas> with live preview".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Amendment, 15 Dec 2026: the maker's film is the Drawing Set

The user, looking at the business studio's first room, asked for it "at starting, for the basic ones, not the business card". This replaces the mandala as the film of `/` and of every greeting made there. The brief above was the earlier pin; this is the later decision.

- Changed: THESIS and OWN-WORLD's mandala. The film is now the Drawing Set (`src/midnight/rooms/drawing.ts`): a living room draws itself line by line on a drafting sheet, twelve ticks count the hours along the year's dimension line, 2026 turns to 2027 and the window, lamps and sofa light up warm at midnight, then the name, the wish and the sign-off. No fireworks, chime or confetti.
- Changed: FIRST VIEWPORT. In place of the roughly 320px mandala, the sheet idles in the same stage box with "2027" lit in its dimension line and the typed name glowing in champagne beneath it. On load it builds at three times the film's pace, then holds. The copy line reads "Turn your New Year wish into a short film: a home drawn line by line, then lit at midnight."
- Kept: the deep indigo night (the room's own sky runs from #050b14 to #15345a), Bodoni Moda and Anek Latin, champagne gold only for lit things and the one active control, starlight-dotted fields, the pinned "Light up 2027", and the closing ("Happy New Year 2027 / May your lives and homes shine brighter. / Interioring").
- Unchanged: greetings already made in the mandala film still play it, and so does everything the bulk sender makes.

### Second amendment, 15 Dec 2026: every film in the final app

The user then asked for "all the films in other branches … a final application with all the films present in the repo". The Drawing Set stays what `/` opens on, but the maker now offers all twenty films (the ten rooms, then the ten celebrations the studio had before the rooms: the mandala, toast, doors, windows, lanterns, constellation, crown, calendar, gift, moon), and the studio offers the same twenty.

- Changed: FIRST VIEWPORT. A film picker under the stage box on a phone (Previous, the film's name with "Film N of 20 · Rooms/Celebrations", Next), and from `md` up the two arrows sit on the stage card's edges so they stay above the fold on a laptop, with the name and a one-line caption under the card. The copy line reads "Turn your New Year wish into a short film. Pick one of twenty, then add a name and a wish."
- Kept: everything in the first amendment. The picker uses the site's own tokens (starlight for the film's name, ink-dim for the count and caption), which keep 4.5:1 on every film's lower sky (tested); gold is still only for lit things and the one active control. The first screen on a 390×844 phone still holds the name field and the pinned "Light up 2027".
- The copy line and the meta descriptions no longer describe one film; each greeting's link preview describes its own (`filmScene`).

### Third amendment, 15 Dec 2026: the maker's panel follows the film

The user then asked that "this part", the form panel, "should also change according to film" (shown on a design canvas and approved before it was built). This supersedes the second amendment's note that the maker's picker uses the site's own tokens: on the maker it now uses the film's.

- Changed: THE FORM PANEL and the page's text. The page root wears the chosen film's palette (`pageTheme(film.id)`): the card (night-900 at 91%), its border and shadow, the step numerals, the chip and button rings, the field dots, every text colour and the gold button all follow the film, fading over 0.6 s when the film changes (instant under reduced motion). Midnight Mandala keeps the site's own tokens, and so does the studio. Layout, type and copy are unchanged.
- Kept: gold (on a themed page, the film's lit colour, its `name`) only for lit things and the one active control; coral only for errors; the pinned "Light up 2027" on a phone, its fade now to the film's own night.
- Checked: text on the card is 7.2:1 or better on every film, and the small print keeps 4.5:1 on the sky's foot (`--color-ink-faint` is a 90% mix of the film's dim ink; `tests/pageTheme.test.ts`).

### Fourth amendment, 21 Dec 2026: the film deck

The user asked for the films as a deck of cards (after a reference of offer cards in a carousel), then, the same day, for it slimmer and smooth ("it is not that smooth and also the ui is not perfectly done"). This supersedes the second amendment's picker (Previous, the name, Next, and the arrows on the stage card's edges) and the unframed stage with a reel of marks that briefly replaced it.

- Changed: THE PICKER. `FilmStage` (`src/components/FilmPicker.tsx`) shows the chosen film live in a window with a fine ring in the film's lit colour and the 1rem tile radius. The films either side are stills, smaller and dimmer, each in its own colours, fading toward the outer edge, with a chevron on the near ones. Under the window: the film's name in Bodoni Moda, "Rooms · N of 20" (or Celebrations), the line, and a ring "Use this film" (not gold: the one gold control stays "Light up 2027"). No bronze frame, ticket notches or corner badge.
- Changed: MOTION. A step slides the whole deck one place along (520 ms, exponential ease-out) with transform and opacity only; the old and new stills pass through the window. Once it lands, the page's colours and the canvas's sky fade to the new film (0.6 s and 0.7 s), then the still fades to the live film, which arrives at rest on the frame the still shows. Reduced motion: the change is instant.
- Changed: LAYOUT. The nav spans the top. From `md` the heading and the deck are the left column and the form the right, with the whole form and "Light up 2027" above the fold at 1440×900 and 1280×720. On a 390×844 phone, the mark and the "Business cards" pill share one row (down to 360 px), and the deck, its caption, "Use this film" and the name field's label sit above the pinned "Light up 2027". The film is clipped to its window, so a room's walls no longer run across the page.
- Kept: the night, the two typefaces, gold for lit things and the one active control, the page wearing the chosen film's colours (third amendment), the copy line, the closing, and the pinned "Light up 2027" on a phone.

### Fifth amendment, 21 Dec 2026: six project films in the deck

The user approved six new films made for interior designers (the review page https://claude.ai/artifact/NVYyjfbTNgvGdGMF6w6pHS) and put them "in place of" the 5th, 8th, 11th, 16th, 19th and 20th films. The deck still holds twenty.

- Changed: THE FILMS. Concept Sketch, Floor Plan, Colour of the Year, The Model, Lit Shelf and Before & After stand where Brass Inlay, Candlelit Table, Midnight Mandala, Constellation, Gift Unwrap and Moon Arch stood. Together they follow a project from idea to reveal (sketch, plan, palette, model, styling, before and after); each has twelve things for the hours, a midnight of its own, and the logo where the year was. The six they replaced are retired: no longer offered, still played by greetings made in them, and a draft in one opens on the film in its place.
- Changed: TYPE inside two films. The Concept Sketch and Before & After letter their notes in Architects Daughter, an architect's hand. It is drawn only inside those films, never in the UI, where Bodoni Moda and Anek Latin stay the two voices.
- Changed: ONE FILM ON PAPER. The Concept Sketch is drawn on a sketchbook page (warm paper, pen and marker), the one film not set in the night. The paper fills the film's frame and, on the maker, its card window; the page round it keeps the film's dark sky and light words (`page` in its palette), and the greeting page's top buttons get a dark pill where they lie over it.
- Kept: the night round every film, gold for lit things and the one active control, the deck and its motion, the page wearing the chosen film's colours, and the closing.

### Sixth amendment, 23 Dec 2026: Interioring's own three

The user asked for three unique, domain-specific films. A first set (a rug on a loom, a line of painted doorways, a carved stone screen) was built and turned down the same day: craft and architecture, not interior design. The three that stand were chosen from six drawn ideas, and show a project's first visit, its fitting and its last day.

- Changed: THE FILMS. 2027 mm, Modular Kitchen and Handover Day stand after the twenty (films 21 to 23); the order of the others is unchanged. The deck wraps, so the last of them sits beside the Drawing Set the maker opens on.
- The test for any new film: someone who sees one frame, with no caption, knows an interior designer sent it. Ideas are drawn and chosen before a film is built.
- Changed the same day: Handover Day, redrawn. The user turned its first version down ("handover is not nice"; it opened on a pile of blue-white dust sheets, and its furniture looked like clip art) and chose "keep the idea, make it nicer". It is now a warm, realistic living room, there from the first second: the door opens on it at dusk, one linen comes off the sofa, a light comes on every hour, and at midnight the other linen falls from a brass 2027 lit from behind. It is made of pictures of a rendered room, the only film that is; the words, the clock and the logo's place stay as in the others.
- Kept: the clock, the twelve hours, the year giving way to the logo, the closing, the words' place, and the page wearing the chosen film's colours.

### Seventh amendment, 28 Dec 2026: one line for the whole site

The user turned down the thick gold-and-grey line under the studio's two kinds of film, called the line under the studio's fields nice, and asked for it to be the "same for everything in the entire website".

- Changed: EVERY LINE. The floor line, a starlight hairline that fades out to the right and lights from the left in the film's lit colour, is now under every field and choice, between steps and rows, after a section's heading and under the nav, and it is progress. It supersedes the contract's "Fields and progress are starlight-dotted lines" and the maker's own line of light.
- Changed: THE STUDIO'S TWO KINDS OF FILM. Two choices side by side, each with a lamp and its own stretch of the line; the chosen one's are lit.
- Kept: champagne rings for controls, no cards, gold only for what is lit, coral only for errors. The walls and floors of the drawn house are its drawing, not lines of the page.

### Eighth amendment, 29 Dec 2026: four trend films

The user asked for four trendy films in keeping with the site, one on the viral "7", saw them as videos, and asked for them on the website.

- Changed: THE FILMS. A Year in Rooms, Colour Drench, Mix & Match and Six, Seven stand after the twenty-three (films 24 to 27); the order of the others is unchanged. Six, Seven now sits beside the Drawing Set the maker opens on.
- Each takes a trend and tells it with an interior designer's things: the 6-7 meme as two lamps on a pulley, the endless zoom as twelve rooms, one colour over a whole room with the tape coming off, a style spinner as a living room cut in three.
- Kept: the clock, the twelve hours, the 6 giving way to the 7, the logo in the year's place, the closing, the words' place, and the page wearing the chosen film's colours.
