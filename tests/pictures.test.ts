/**
 * A film made of pictures (Handover Day's room, about 1 MB): how they are fetched
 * (src/midnight/project/pictures.ts), and what the film, its pages and its video do until they
 * are here, or when they can't be had (src/midnight/roomLoader.ts, src/midnight/film.ts).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Room } from "../src/midnight/rooms/kit.ts";

const HANDOVER = "../src/midnight/project/handover.ts";
const SCENE = { recipientName: "Meera", message: "May your home be warm.", seed: 7, look: "sky:handover" };
/** Lets everything already settled run on, without moving the clock. */
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
});
afterEach(() => {
  vi.doUnmock(HANDOVER);
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("loadPictures", () => {
  /** A browser's worth of globals, and a line whose answers each test decides. */
  async function browser(answer: (url: string, signal: AbortSignal) => Promise<Response> | Response) {
    const drawn: string[] = [];
    const asked: string[] = [];
    vi.stubGlobal("window", {});
    vi.stubGlobal("navigator", { vendor: "Google Inc." });
    vi.stubGlobal("document", {
      createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage: (image: { file?: string }) => image.file && drawn.push(image.file) }) }),
    });
    vi.stubGlobal("createImageBitmap", async (file: Blob) => ({ width: 40, height: 30, file: await file.text(), close: () => undefined }));
    vi.stubGlobal("fetch", (url: string, { signal }: { signal: AbortSignal }) => {
      asked.push(url);
      return Promise.resolve(answer(url, signal));
    });
    const { loadPictures } = await import("../src/midnight/project/pictures.ts");
    return { loadPictures, drawn, asked };
  }

  it("resolves to nothing at once without a page to draw on", async () => {
    const { loadPictures } = await import("../src/midnight/project/pictures.ts");
    expect(await loadPictures({ room: "/room.webp" })).toEqual({});
    // the other tests' recording canvas is not a page either
    vi.stubGlobal("document", { createElement: () => ({}) });
    expect(await loadPictures({ room: "/room.webp" })).toEqual({});
  });

  it("fetches side by side, and gives every picture at its own size", async () => {
    const { loadPictures, drawn, asked } = await browser((url) => new Response(url));
    vi.useRealTimers(); // the hand-overs to the GPU are tasks of their own
    const pictures = await loadPictures({ room: "/room.webp", year: "/year.webp" });
    expect(asked).toEqual(["/room.webp", "/year.webp"]);
    expect(drawn.sort()).toEqual(["/room.webp", "/year.webp"]);
    expect(pictures.room).toMatchObject({ width: 40, height: 30 });
    expect(Object.keys(pictures)).toEqual(["room", "year"]);
  });

  it("reads a picture the build put inside the code without fetching it (a page's own rules may forbid that)", async () => {
    const { loadPictures, drawn, asked } = await browser(() => Response.error());
    vi.useRealTimers();
    await loadPictures({ dot: `data:image/webp;base64,${btoa("a dot")}` });
    expect(asked).toEqual([]);
    expect(drawn).toEqual(["a dot"]);
  });

  it("asks once more by itself, then rejects, and the next ask fetches only what is missing", async () => {
    let broken = true;
    const { loadPictures, asked } = await browser((url) => (broken && url === "/year.webp" ? new Response("", { status: 503 }) : new Response(url)));
    vi.useRealTimers();
    await expect(loadPictures({ room: "/room.webp", year: "/year.webp" })).rejects.toThrow(/year\.webp/);
    expect(asked).toEqual(["/room.webp", "/year.webp", "/year.webp"]);
    broken = false;
    const pictures = await loadPictures({ room: "/room.webp", year: "/year.webp" });
    expect(asked.slice(3)).toEqual(["/year.webp"]);
    expect(Object.keys(pictures)).toEqual(["room", "year"]);
  });

  it("gives up a line that goes quiet, once, however long the page would wait", async () => {
    const { loadPictures, asked } = await browser(
      (_url, signal) =>
        new Response(
          new ReadableStream({
            start(body) {
              body.enqueue(new Uint8Array(8));
              signal.addEventListener("abort", () => body.error(new Error("gone quiet")));
            },
          }),
        ),
    );
    const outcome = loadPictures({ room: "/room.webp" }).then(
      () => "came",
      () => "gave up",
    );
    let known = "";
    void outcome.then((o) => (known = o));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(known).toBe("");
    await vi.advanceTimersByTimeAsync(9_000);
    expect(known).toBe("gave up");
    expect(asked).toEqual(["/room.webp"]);
  });
});

describe("a film made of pictures", () => {
  const room: Room = { stars: { share: 0, to: 0 }, draw: () => undefined };
  /** The film's module, its pictures arriving (or not) as the test says. */
  async function film() {
    const waiting: Array<{ come: () => void; fail: () => void }> = [];
    vi.doMock(HANDOVER, () => ({
      handover: room,
      load: () => new Promise<void>((come, fail) => waiting.push({ come, fail: () => fail(new Error("offline")) })),
    }));
    const loader = await import("../src/midnight/roomLoader.ts");
    const { midnightFilm } = await import("../src/midnight/film.ts");
    return { waiting, midnightFilm, ...loader };
  }
  const state = (p: Promise<unknown>) => {
    const s = { is: "waiting" };
    void p.then(
      () => (s.is = "ready"),
      () => (s.is = "failed"),
    );
    return s;
  };
  /** The module's own import takes real turns of the loop: wait for its pictures to be asked for. */
  const until = async (ready: () => boolean) => {
    for (let i = 0; i < 400 && !ready(); i++) {
      await settle();
      await new Promise((go) => setImmediate(go));
    }
    expect(ready()).toBe(true);
  };
  beforeEach(() => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  it("is not there until its pictures are, and then it is whole", async () => {
    const { waiting, loadRoom, roomNow, awaitsPictures, isWhole } = await film();
    expect(awaitsPictures("handover")).toBe(true);
    const asked = state(loadRoom("handover"));
    await until(() => waiting.length === 1);
    expect(roomNow("handover")).toBeNull();
    expect(asked.is).toBe("waiting");
    waiting[0]!.come();
    await settle();
    expect(asked.is).toBe("ready");
    expect(roomNow("handover")).toBe(room);
    expect(isWhole("handover")).toBe(true);
    expect(awaitsPictures("handover")).toBe(false);
  });

  it("without them it is drawn plain, asked for again no sooner than a few seconds later, and whole once they come", async () => {
    const { waiting, loadRoom, roomNow, isWhole, whenWhole } = await film();
    const first = state(loadRoom("handover"));
    await until(() => waiting.length === 1);
    waiting[0]!.fail();
    await settle();
    expect(first.is).toBe("failed");
    expect(roomNow("handover")).toBe(room);
    expect(isWhole("handover")).toBe(false);
    // the stage asks on every frame: that must not become a storm of downloads
    for (let i = 0; i < 50; i++) await loadRoom("handover").catch(() => undefined);
    expect(waiting).toHaveLength(1);
    // the deck keeps its still up and goes on asking for as long as the film is on it
    let onDeck = true;
    const shown = state(whenWhole("handover", () => onDeck));
    await vi.advanceTimersByTimeAsync(5000);
    await until(() => waiting.length === 2);
    expect(shown.is).toBe("waiting");
    waiting[1]!.come();
    await settle();
    expect(shown.is).toBe("ready");
    expect(isWhole("handover")).toBe(true);
    onDeck = false;
  });

  it("is fetched ahead only for a visitor who is stepping along the films, and never on a phone saving data", async () => {
    const { mayWarm } = await film();
    vi.stubGlobal("navigator", {});
    expect(mayWarm("handover", false)).toBe(false);
    expect(mayWarm("handover", true)).toBe(true);
    vi.stubGlobal("navigator", { connection: { saveData: true } });
    expect(mayWarm("handover", true)).toBe(false);
    // the films drawn by code are small: always
    for (const id of ["drawing", "kitchen", "model", "toast"] as const) expect(mayWarm(id, false), id).toBe(true);
  });

  it("holds a greeting and a video until they come, but not the maker's stage, whose deck shows the still", async () => {
    const { waiting, midnightFilm } = await film();
    const stage = state(midnightFilm.loadFonts(SCENE, "stage"));
    await settle();
    expect(stage.is).toBe("ready");
    const page = state(midnightFilm.loadFonts(SCENE));
    const video = state(midnightFilm.loadFonts(SCENE, "video"));
    await until(() => waiting.length === 1);
    await settle();
    expect([page.is, video.is]).toEqual(["waiting", "waiting"]);
    waiting[0]!.come();
    await settle();
    expect([page.is, video.is]).toEqual(["ready", "ready"]);
  });

  it("plays a greeting without them when they can't be had, but makes no video of an empty room", async () => {
    const { waiting, midnightFilm } = await film();
    const page = state(midnightFilm.loadFonts(SCENE));
    const video = state(midnightFilm.loadFonts(SCENE, "video"));
    await until(() => waiting.length === 1);
    waiting[0]!.fail();
    await settle();
    expect(page.is).toBe("ready");
    expect(video.is).toBe("failed");
    // played again a while later, it asks again, and doesn't hold the film long for the answer
    await vi.advanceTimersByTimeAsync(5000);
    const again = state(midnightFilm.loadFonts(SCENE));
    await until(() => waiting.length === 2);
    expect(again.is).toBe("waiting");
    await vi.advanceTimersByTimeAsync(1600);
    expect(again.is).toBe("ready");
  });
});
