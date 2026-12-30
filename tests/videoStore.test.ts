// A greeting's video is made once, however often its page is left and come back to (src/lib/videoStore.ts).
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Film } from "../src/greeting/film.ts";
import type { SceneData } from "../src/greeting/frame.ts";

interface Run {
  progress: (f: number) => void;
  signal: AbortSignal;
  gentle: () => Promise<boolean>;
  finish: (withMusic?: boolean) => void;
  fail: () => void;
}
const runs: Run[] = [];
const events: string[] = [];

vi.mock("../src/lib/analytics.ts", () => ({ track: (name: string) => void events.push(name) }));
vi.mock("../src/lib/sender.ts", () => ({ SEND_PATH: "/send" }));
vi.mock("../src/export/exportVideo.ts", () => {
  class ExportCancelled extends Error {}
  return {
    ExportCancelled,
    exportGreetingVideo: (_data: unknown, progress: Run["progress"], signal: AbortSignal, _film: unknown, gentle: Run["gentle"]) =>
      new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new ExportCancelled()));
        runs.push({
          progress,
          signal,
          gentle,
          finish: (withMusic = true) => resolve({ blob: new Blob(["mp4 bytes"], { type: "video/mp4" }), withMusic, width: 1080, height: 1920, seconds: 14 }),
          fail: () => reject(new Error("no encoder")),
        });
      }),
  };
});

/** Cache Storage, as far as the store uses it. */
function fakeCaches() {
  const kept = new Map<string, Response>();
  const cache = {
    put: async (key: string, res: Response) => void kept.set(key, res),
    match: async (key: string) => kept.get(key)?.clone(),
    keys: async () => [...kept.keys()],
    delete: async (key: string) => kept.delete(key),
  };
  const dropped: string[] = [];
  return { kept, dropped, open: async () => cache, delete: async (name: string) => void dropped.push(name) };
}

const scene = {} as SceneData;
const film = {} as Film;
const tick = () => new Promise((r) => setTimeout(r, 0));
const at = (pathname: string) => vi.stubGlobal("window", { location: { pathname } });
/** The page as it is after a reload: nothing in memory, the browser's storage as it was. */
const load = async () => {
  vi.resetModules();
  return import("../src/lib/videoStore.ts");
};
let disk: ReturnType<typeof fakeCaches>;

beforeEach(() => {
  runs.length = events.length = 0;
  disk = fakeCaches();
  vi.stubGlobal("caches", disk);
  at("/g/one");
});

describe("a greeting's video", () => {
  it("is made once, and is there on coming back and after a reload", async () => {
    let s = await load();
    const job = s.makeVideo("one", scene, film);
    await tick();
    runs[0].finish();
    await job.result;
    await tick();
    expect(s.madeVideo("one")).toMatchObject({ id: "one", withMusic: true, counted: false });
    expect(s.videoJob("one")).toBeUndefined();

    s = await load();
    expect(s.madeVideo("one")).toBeUndefined();
    const kept = await s.recallVideo("one");
    expect(kept).toMatchObject({ withMusic: true, counted: false });
    expect(await kept!.blob.text()).toBe("mp4 bytes");
    expect(await s.recallVideo("two")).toBeUndefined();
    expect(runs).toHaveLength(1);
  });

  it("goes on over Send to many, and is picked up where it is", async () => {
    const s = await load();
    const job = s.makeVideo("one", scene, film);
    await tick();
    const leave = job.watch({ onProgress: () => undefined, gentle: () => false });
    expect(await runs[0].gentle()).toBe(false);
    runs[0].progress(0.31);
    leave();
    at("/send");
    expect(await runs[0].gentle()).toBe(true); // nobody is waiting for it: it gives way
    runs[0].progress(0.6);

    at("/g/one");
    expect(s.videoJob("one")).toBe(job);
    expect(s.makeVideo("one", scene, film)).toBe(job);
    expect(job.progress).toBe(0.6);
    expect(runs).toHaveLength(1);
  });

  it("waits while another page is open, and gives up after a few minutes", async () => {
    const s = await load();
    const job = s.makeVideo("one", scene, film);
    await tick();
    at("/");
    vi.useFakeTimers();
    try {
      let answered = false;
      void runs[0].gentle().then(() => (answered = true));
      await vi.advanceTimersByTimeAsync(5000);
      expect(answered).toBe(false);
      job.watch({ onProgress: () => undefined, gentle: () => false });
      await vi.advanceTimersByTimeAsync(300);
      expect(answered).toBe(true);
    } finally {
      vi.useRealTimers();
    }

    const other = s.makeVideo("two", scene, film);
    await tick();
    expect(runs[0].signal.aborted).toBe(true); // one at a time: the greeting now open comes first
    vi.useFakeTimers();
    try {
      void runs[1].gentle();
      await vi.advanceTimersByTimeAsync(3 * 60_000 + 1000);
      expect(runs[1].signal.aborted).toBe(true);
      expect(s.videoJob("two")).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
    await expect(other.result).rejects.toThrow();
  });

  it("counts once, when someone wants it", async () => {
    let s = await load();
    const job = s.makeVideo("one", scene, film);
    await tick();
    runs[0].finish();
    await job.result;
    expect(events).toEqual([]); // made ahead: nobody has asked for it
    s.videoWanted("one");
    s.videoWanted("one");
    expect(events).toEqual(["export_started", "export_completed"]);
    await tick();
    s = await load();
    await s.recallVideo("one");
    s.videoWanted("one"); // sent again after a reload
    expect(events).toHaveLength(2);

    const asked = s.makeVideo("two", scene, film);
    s.videoWanted("two");
    s.videoWanted("two");
    await tick();
    runs[1].finish();
    await asked.result;
    s.videoWanted("two");
    expect(events.slice(2)).toEqual(["export_started", "export_completed"]);
  });

  it("can be tried again after it failed", async () => {
    const s = await load();
    const job = s.makeVideo("one", scene, film);
    s.videoWanted("one");
    await tick();
    runs[0].fail();
    await expect(job.result).rejects.toThrow("no encoder");
    expect(events).toEqual(["export_started", "export_failed"]);
    expect(s.videoJob("one")).toBeUndefined();
    expect(s.makeVideo("one", scene, film)).not.toBe(job);
  });

  it("doesn't keep a silent one past this page, nor the ones kept when phones made them silent", async () => {
    let s = await load();
    const job = s.makeVideo("one", scene, film);
    await tick();
    runs[0].finish(false);
    await job.result;
    await tick();
    expect(s.madeVideo("one")).toMatchObject({ withMusic: false });
    expect(disk.kept.size).toBe(0);
    s = await load();
    expect(await s.recallVideo("one")).toBeUndefined();

    const again = s.makeVideo("one", scene, film);
    await tick();
    runs[1].finish();
    await again.result;
    await tick();
    expect(disk.kept.size).toBe(1);
    expect(disk.dropped).toContain("ny27-videos");
  });

  it("keeps only the newest three, for a week, and works without storage", async () => {
    let s = await load();
    for (const [i, id] of ["a", "b", "c", "d"].entries()) {
      vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000 + i);
      const job = s.makeVideo(id, scene, film);
      await tick();
      runs[i].finish();
      await job.result;
      await tick();
      await tick();
    }
    expect(s.madeVideo("a")).toBeUndefined();
    expect([...disk.kept.keys()].sort()).toEqual(["/kept-videos/b.mp4", "/kept-videos/c.mp4", "/kept-videos/d.mp4"]);
    s = await load();
    expect(await s.recallVideo("d")).toMatchObject({ withMusic: true });
    vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000 + 8 * 86_400_000);
    expect(await s.recallVideo("c")).toBeUndefined();
    vi.restoreAllMocks();

    vi.stubGlobal("caches", { open: () => Promise.reject(new Error("storage is off")) });
    s = await load();
    expect(await s.recallVideo("e")).toBeUndefined();
    const job = s.makeVideo("e", scene, film);
    await tick();
    runs.at(-1)!.finish();
    await job.result;
    expect(s.madeVideo("e")).toBeDefined();
  });

  it("lets Send to many wait for it, or stop waiting", async () => {
    const s = await load();
    await s.videosSettled(new AbortController().signal); // nothing being made: no wait
    const job = s.makeVideo("one", scene, film);
    await tick();
    let done = 0;
    const stop = new AbortController();
    void s.videosSettled(stop.signal).then(() => done++);
    void s.videosSettled(new AbortController().signal).then(() => done++);
    await tick();
    expect(done).toBe(0);
    stop.abort();
    await tick();
    expect(done).toBe(1);
    runs[0].finish();
    await job.result;
    await tick();
    expect(done).toBe(2);
  });
});
