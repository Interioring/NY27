// Captures public/films/<id>.jpg, the still of each film that the maker's side cards show
// (src/components/FilmPicker.tsx) and that slide through its live window on a step, from the
// maker's own stage on a phone-sized page, so a still is the same shape as the live window and the
// same frame the live film rests on (the window's still fades to the live film without a jump).
// node scripts/film-stills.mjs [baseUrl] [ids]   (the dev server must be running; ids: a comma list, e.g. sketch,plan, to capture only those)
// Set CHROME to a Chrome or Edge executable if it isn't in one of the usual places.
// Run it again after changing a film's look, or the stage's size in src/styles.css (.film-deck).
import { chromium } from "playwright-core";
import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const base = process.argv[2] ?? "http://localhost:5173";
const only = process.argv[3] ? new Set(process.argv[3].split(",")) : null;
const out = fileURLToPath(new URL("../public/films/", import.meta.url));
mkdirSync(out, { recursive: true });
const executablePath = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
].find((p) => p && existsSync(p));

const browser = await chromium.launch({ executablePath });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
await page.goto(base + "/", { waitUntil: "networkidle" });
// A step's stills slide through the live window: keep them out, so the canvas's own film is captured.
await page.addStyleTag({ content: ".deck-slide { display: none !important; }" });
// The first film builds on the stage; let it rest.
await page.waitForTimeout(4200);
const films = await page.evaluate(async () => (await import("/shared/filmStyles.ts")).FILMS.map((f) => ({ id: f.id, name: f.name })));

for (const film of films) {
  if (only && !only.has(film.id)) continue;
  // Step along the deck until this film is on the live card.
  for (let i = 0; i < films.length && (await page.locator(".deck-name").textContent()) !== film.name; i++) {
    // the side card tucks behind the live window: tap the part of it that shows
    const card = page.locator('.deck-card.is-near[data-side="right"]');
    const box = await card.boundingBox();
    await card.click({ position: { x: box.width * 0.86, y: box.height / 2 } });
    await page.waitForTimeout(150);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  // A film made of pictures keeps its still in the window until they have come: wait until the live film shows
  // (the deck says so on the slide hidden above; before any step there is none).
  await page.waitForFunction(() => document.querySelector(".deck-slide")?.classList.contains("is-revealed") ?? true, undefined, { timeout: 60000 });
  // The stage takes the film once the deck has landed, already at rest; its sky and the page's colours fade for 0.7 s.
  await page.waitForTimeout(1800);
  await page.locator(".deck-window").screenshot({ path: `${out}${film.id}.jpg`, type: "jpeg", quality: 70 });
  console.log("captured", film.id);
}
await browser.close();
