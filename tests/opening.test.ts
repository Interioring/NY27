/**
 * What keeps a page quick to open: the film's first frame made in short pieces, which must end and
 * must come to the same picture as one made in one go, and a robots.txt that crawlers can read.
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Canvases that record what is drawn on them, in the order they were made. */
function fakeDocument() {
  const canvases: Array<{ calls: unknown[] }> = [];
  const createElement = () => {
    const calls: unknown[] = [];
    const canvas = { width: 300, height: 150, calls, getContext: (): unknown => ctx };
    const ctx = new Proxy({ canvas } as Record<string, unknown>, {
      get(target, key: string) {
        if (key in target) return target[key];
        return (...args: unknown[]) => {
          if (key === "getImageData") return { data: new Uint8ClampedArray(64).fill(128) };
          calls.push([key, ...args.map((a) => (typeof a === "object" ? "object" : a))]);
          if (key === "measureText") return { width: String(args[0]).length * 40 };
          return key.startsWith("create") ? { addColorStop: () => undefined } : undefined;
        };
      },
      set(target, key: string, value) {
        target[key] = value;
        calls.push(["set", key, typeof value === "object" ? "object" : value]);
        return true;
      },
    });
    canvases.push(canvas);
    return canvas;
  };
  return { canvases, document: { createElement } };
}

const drawn = (canvases: Array<{ calls: unknown[] }>) => canvases.map((c) => JSON.stringify(c.calls)).filter((c) => c !== "[]").sort();

describe("a page that has just opened", () => {
  beforeEach(() => void vi.resetModules());
  afterEach(() => void vi.unstubAllGlobals());

  it("paints the studio's first film a piece at a time, to the same textures as in one go", async () => {
    const pieces = fakeDocument();
    vi.stubGlobal("document", pieces.document);
    const { threshold } = await import("../src/midnight/rooms/threshold.ts");
    let steps = 0;
    while (threshold.prepare!() && steps < 100) steps++;
    expect(steps).toBeGreaterThan(8);
    expect(steps).toBeLessThan(40);
    // all made: asking again paints nothing
    const made = pieces.canvases.length;
    expect(threshold.prepare!()).toBe(false);
    expect(pieces.canvases.length).toBe(made);

    vi.resetModules();
    const whole = fakeDocument();
    vi.stubGlobal("document", whole.document);
    const kit = await import("../src/midnight/rooms/kit.ts");
    kit.wall("threshold", () => kit.travertine("t:trav", kit.W, 970, "#8d6f4e"), 130, 1100);
    kit.wood("t:door", 300, 640, "#4a2c18", 12);
    expect(drawn(pieces.canvases)).toEqual(drawn(whole.canvases));
  });

  it("makes the film's sky and words in steps that leave nothing for the first frame to build", async () => {
    const fake = fakeDocument();
    vi.stubGlobal("document", fake.document);
    const { MidnightRenderer } = await import("../src/midnight/renderer.ts");
    const data = { recipientName: "Our Clients", message: "A bright new year to you.", seed: 3, look: "sky:mandala" };
    const canvas = fake.document.createElement() as unknown as HTMLCanvasElement;
    const film = new MidnightRenderer(canvas, "play");
    film.resize(54, 96);
    const steps = film.opening(data);
    expect(steps.length).toBeGreaterThan(5);
    for (const step of steps) step();
    const skies = fake.canvases.filter((c) => (c as unknown as { width: number }).width === 54).length;
    film.draw(0);
    expect(fake.canvases.filter((c) => (c as unknown as { width: number }).width === 54).length).toBe(skies);
  });
});

describe("robots.txt", () => {
  const lines = readFileSync(new URL("../public/robots.txt", import.meta.url), "utf8").split(/\r?\n/);

  it("is a robots file, not the app's page", () => {
    for (const line of lines.filter(Boolean)) expect(line).toMatch(/^(#.*|(User-agent|Allow|Disallow|Sitemap): .+)$/);
    expect(lines).toContain("User-agent: *");
  });

  it("lets link-preview crawlers read the greetings", () => {
    expect(lines.filter((l) => /^Disallow:/i.test(l))).toEqual([]);
  });
});
