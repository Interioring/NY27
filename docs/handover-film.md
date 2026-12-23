# Handover Day, the film made of pictures

Film 23, the look `sky:handover`: the last day of a project. A finished living room stands at dusk, one linen
sheet over its sofa and another over the year on the wall, "2026" pressed through it. The front door opens, the
sofa is uncovered, a light comes on with every hour, and at midnight the linen falls from a brass 2027. A studio's
logo is then mounted on that wall, lit from behind.

The other films are drawn by code as they play. This one had to look like a real room, so its room was rendered
ahead, on a laptop, by a small path tracer that lives in this project. The film only adds the pictures together.

## Which file does what

In `src/midnight/project/`:

| File | What it does |
| --- | --- |
| `handover.ts` | The film: loads the pictures, turns the lights on hour by hour, draws the linen, the year and the glow behind it, and calls the next two |
| `handoverSign.ts` | A studio's logo mounted on the wall, on its plate, lit from behind |
| `handoverLife.ts` | What moves by itself: the light from the front door, the lamp's breath, dust, glints on the brass, the keys; and the room beyond the frame on a wide screen |
| `pictures.ts` | Fetches pictures and decodes them off the main thread, for any film made of pictures |
| `handoverPlates.ts`, `handoverSofa.ts`, `handoverFall.ts` | Where each picture goes, and when. Written by the tools, never by hand |
| `handoverLinen.ts`, `handoverPoses.ts` | The two pieces of linen in one list; what a run of poses is |
| `handover/*.webp` | The pictures |

In `scripts/handover/`, the tools that make them:

| File | What it does |
| --- | --- |
| `scene.glsl` | The room: its furniture, materials and fourteen lights |
| `grade.json` | How strong each light is, and the exposure, contrast and colour every picture shares |
| `room.mjs` | Makes the room's pictures |
| `ceiling.mjs` | One step of that: the plain ceiling, where any grain would show, made calm |
| `sofa.mjs`, `fall.mjs` | Make the two pieces of linen, rendered pose by pose (`fall-parts.mjs`: what `fall.mjs` does to each pose) |
| `sofa-cloth.mjs`, `fall-cloth.mjs` | Move that linen first, by its own weight: how it lies on the sofa and is drawn off, how it lets go of the wall |
| `trace.mjs`, `kit.mjs` | The path tracer; the denoiser, the tone curve and the packing they all share |

## How the lights add up

Light adds: a room under two lamps is the room under the first plus the room under the second. So each light is
rendered alone, and any moment of the film is a sum of them, put through one tone curve.

A canvas can only add finished pictures, so that sum is cut into steps. `room` is the finished picture of dusk and
the hall light. `l0` holds what the floor lamp adds to it, `l1` what the top shelf adds to both, and so on to `l10`.
Drawn in that order with `lighter`, they give the fully lit room exactly, and a light that is half on is drawn half as
strong. The order is the film's hours: floor lamp, the three shelves, the uplighter behind the plant, the ceiling
cove left and right, the spot over the table, and the three spots that rake down the linen.

At midnight `year` (the wall with brass numerals) lies over the lit room and `halo` adds the light behind it. The
white linen had thrown light on the ceiling, so as it falls the film darkens the ceiling a little by itself (`shade` in
`handover.ts`). `wall` is the same wall bare, for a logo. `wideDusk` and `wideLit` are the whole room, wider and
softer, for the sides of a desktop screen.

The linen is a row of poses in one picture (`sofa`, `fall`), clear wherever the cloth and its shadow aren't.
`sofaRest` is the first pose of `sofa` again, sharper, for the second and a half in which it lies still.

So the pictures belong together. Never swap one alone: each step was cut from the ones before it.

## Changing something

| To change | Edit | Then run |
| --- | --- | --- |
| When something happens | `handover.ts` | nothing |
| How bright a light is, the contrast, how much colour | `grade.json` | all three tools; only the falling linen is rendered again |
| Which light comes on when | `ORDER` in `room.mjs`, and what counts the hours in the same order: `WAYS` in `handover.ts`, `LEFT`, `RIGHT` and the beams' `light` in `handoverLife.ts` | `room.mjs`, then `fall.mjs`; nothing is rendered again |
| The room, a material, where a light hangs | `scene.glsl` (and its numbers in `ceiling.mjs`) | all three tools |
| How the linen moves | `sofa-cloth.mjs` or `fall-cloth.mjs` | `sofa.mjs` or `fall.mjs` |

```bash
node scripts/handover/room.mjs --quick     # small and grainy, to see the change in the film first
node scripts/handover/room.mjs             # then the real ones; the same for sofa.mjs and fall.mjs
node scripts/film-stills.mjs http://localhost:5173 handover     # the deck's still (npm run dev must be running)
npm test
```

Run `room.mjs` before `fall.mjs`: the falling linen is made to lie over the room's pictures. They write straight into
the film; `--to <folder>` writes somewhere else, to compare first. Keep a copy of `handover/` before the real run.
Lights already rendered are kept in the computer's temporary folder (`ny27-handover`, about 1 GB), so a run that is
stopped goes on where it was, and only what changed is rendered again.

They need Chrome or Edge with WebGL 2 and the computer's graphics chip. The laptop is slow while they run.

## How long it takes

On the laptop they were made on (Intel UHD graphics), with nothing else running:

| | `--quick` | The real pictures, about |
| --- | --- | --- |
| `room.mjs` | 2½ to 3 minutes | 35 minutes |
| `sofa.mjs` | 2 to 2½ minutes | 10 minutes |
| `fall.mjs` | 2½ to 3 minutes | 10 minutes |

The first run also moves the cloth: about 2 minutes for the sofa's, 10 seconds for the wall's.

The `--quick` times are measured. The others are added up from the runs that made the pictures, before the tools were
tidied into this folder: no full-quality run has been made with them as they are here. Look closely at the wall's linen
after one: it starts from the same folds as in the film's `fall.webp`, but doesn't fall in exactly the same way.

## Size

All the pictures together stay under 1 MB; now 905 KB in 20 files. Vite gives each a file of its own with a hash in its
name (one under 4 KB goes inside the film's code instead), and only this film's chunk names them.

## How the pictures load

The film's module exports `load()`, which fetches the pictures through `loadPictures` (`pictures.ts`): side by side,
decoded off the main thread, and kept as canvases the graphics chip already holds, so a frame that draws a dozen of
them neither decodes nor uploads anything.

Wherever the film is shown, `loadFonts(data, use)` waits for them:

- A greeting opens on the film's dusk ("Opening your greeting…", `Dusk` in `GreetingPage.tsx`) and starts by itself.
- The studio's preview shows the film's still (`.film-wait`).
- The maker's deck keeps the still in its window until the film can be drawn whole (`whenWhole`).
- No video is made without them (`use: "video"`).

If they can't be had, the film plays plain (the year in brass, the logo, the words) and asks for them again the next
time it plays.

The maker doesn't fetch them when it opens. The deck goes round, so Handover Day stands beside the Drawing Set, and
most visitors never step. They are fetched ahead only for a visitor who steps along the films, and never on a phone
that is saving data (`mayWarm`).

`src/midnight/roomLoader.ts` lists the films made of pictures. The next one goes into `PROJECT` and `PICTURES` there,
and nowhere else. If its picture is light where the greeting page's top buttons lie on a phone, give them the dark pill
(`onLight` in `GreetingPage.tsx`), as this film's lit ceiling does. Tests: `tests/pictures.test.ts`.
