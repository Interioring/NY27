import { createHash, randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import type { AddressInfo } from "node:net";
import makeWASocket, { prepareWAMessageMedia, type SignalDataTypeMap } from "baileys";
import pino from "pino";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createSender, isLocalOrigin, type SenderOptions } from "../sender/app.ts";
import { memoryAuth, videoMessage, type Link, type LinkState, type OpenLink, type OutgoingVideo } from "../sender/link.ts";

/** Read a video to its end, as the library does: its hash and size. */
async function digest({ stream }: OutgoingVideo) {
  const hash = createHash("sha256");
  let size = 0;
  for await (const part of stream as AsyncIterable<Buffer>) {
    hash.update(part);
    size += part.length;
  }
  return { hash: hash.digest("hex"), size };
}

const sent: string[] = [];
const open: OpenLink = async (): Promise<Link> => ({
  status: () => ({ state: "linked" }),
  owner: () => "919999999999",
  find: async (n) => (n.endsWith("0000") ? null : `${n}@s.whatsapp.net`),
  async sendVideo(jid, video) {
    await digest(video);
    sent.push(jid);
  },
  close: async () => {},
});

const sender = createSender({ open, origins: ["http://site.test"], gap: [0, 0], openEveryMs: 0, dailyLimit: 2 });
let base = "";
beforeAll(async () => {
  await new Promise<void>((r) => sender.server.listen(0, r));
  base = `http://localhost:${(sender.server.address() as AddressInfo).port}`;
});
afterAll(() => sender.close());

const mp4 = new Uint8Array([0, 0, 0, 24, ...Buffer.from("ftypisom")]);
const start = async () => {
  const session = (await (await fetch(`${base}/sessions`, { method: "POST", body: "{}" })).json()) as { id: string; token: string };
  await linkedSoon(async () => (await (await fetch(`${base}/sessions/${session.id}`, { headers: { authorization: `Bearer ${session.token}` } })).json()) as { state?: string });
  return session;
};
/** Links open one after another, so a new one is linked a moment later. */
async function linkedSoon(poll: () => Promise<{ state?: string }>) {
  for (let i = 0; i < 100; i++) {
    if ((await poll()).state === "linked") return;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error("never linked");
}
/** What a poll says once a link that is just opening ("starting") has opened. */
async function settled<T extends { state?: string }>(poll: () => Promise<T>): Promise<T> {
  for (let i = 0; i < 100; i++) {
    const now = await poll();
    if (now.state !== "starting") return now;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error("never opened");
}

describe("sender", () => {
  it("sends once to numbers on WhatsApp, skips the rest and stops at the daily limit", async () => {
    const { id, token } = await start();
    const auth = { authorization: `Bearer ${token}` };
    const check = await fetch(`${base}/sessions/${id}/check`, {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ phones: ["919000000001", "919000000000", "919000000002", "919000000003"] }),
    });
    expect((await check.json()) as object).toEqual({ found: { "919000000001": true, "919000000000": false, "919000000002": true, "919000000003": true } });
    const send = async (phone: string) => {
      const res = await fetch(`${base}/sessions/${id}/send?phone=${phone}`, { method: "POST", headers: { ...auth, "x-caption": encodeURIComponent("Happy New Year ✨") }, body: mp4 });
      return { code: res.status, ...((await res.json()) as { status?: string }) };
    };
    expect((await send("919000000001")).status).toBe("sent");
    expect((await send("919000000001")).status).toBe("skipped");
    expect((await send("919000000000")).status).toBe("skipped");
    expect((await send("919111111111")).code).toBe(400); // never checked
    expect((await send("919000000002")).status).toBe("sent");
    expect((await send("919000000003")).code).toBe(429);
    expect(sent).toHaveLength(2);
  });

  it("refuses a wrong token and another site", async () => {
    const { id } = await start();
    expect((await fetch(`${base}/sessions/${id}`, { headers: { authorization: "Bearer nope" } })).status).toBe(404);
    expect((await fetch(`${base}/health`, { headers: { origin: "http://evil.test" } })).status).toBe(403);
  });
});

describe("origins", () => {
  it('"local" means this computer and its network, never a site on the internet', () => {
    for (const o of ["http://localhost:5173", "http://127.0.0.1:5199", "http://[::1]:5173", "http://192.168.1.20:5173", "http://10.0.0.7", "http://172.20.1.1:8080", "http://DESKTOP-ABC:5173", "http://boss-mac.local:5173"]) {
      expect(isLocalOrigin(o), o).toBe(true);
    }
    for (const o of ["http://evil.test", "https://example.com", "http://172.32.0.1", "http://8.8.8.8", "http://192.169.1.1", "http://127.0.0.1.evil.com", "null", "file://localhost/x", ""]) {
      expect(isLocalOrigin(o), o).toBe(false);
    }
  });

  it("lets a local page in only when the server is told to", async () => {
    const local = createSender({ open, origins: ["local"], gap: [0, 0] });
    await new Promise<void>((r) => local.server.listen(0, r));
    const at = `http://localhost:${(local.server.address() as AddressInfo).port}`;
    try {
      expect((await fetch(`${at}/health`, { headers: { origin: "http://192.168.1.20:5173" } })).status).toBe(200);
      expect((await fetch(`${at}/health`, { headers: { origin: "http://evil.test" } })).status).toBe(403);
    } finally {
      await local.close();
    }
    // Without "local" in the list, the same page is refused.
    expect((await fetch(`${base}/health`, { headers: { origin: "http://192.168.1.20:5173" } })).status).toBe(403);
  });
});

// ---- A hundred at once, the line, and videos that pass straight through ----

const running: { close(): Promise<void> }[] = [];
afterEach(async () => void (await Promise.all(running.splice(0).map((s) => s.close()))));

interface Fake extends Link {
  phone: string | null;
  now: LinkState;
  got: { jid: string; hash: string; size: number; video: OutgoingVideo }[];
}

/** A sender with stand-in links, and customers with their own addresses. */
async function house(options: Partial<SenderOptions> = {}, take?: (video: OutgoingVideo) => Promise<unknown>) {
  const links: Fake[] = [];
  const sender = createSender({
    origins: ["http://site.test"],
    gap: [0, 0],
    openEveryMs: 0,
    trustProxy: true,
    async open(phone) {
      const n = links.length;
      const link: Fake = {
        phone,
        now: { state: "linked" },
        got: [],
        status: () => link.now,
        owner: () => `9190000${n}`,
        find: async (number) => `${number}@s.whatsapp.net`,
        async sendVideo(jid, video) {
          await take?.(video);
          link.got.push({ jid, video, ...(await digest(video)) });
        },
        close: async () => void (link.now = { state: "closed", note: "Disconnected." }),
      };
      links.push(link);
      return link;
    },
    ...options,
  });
  running.push(sender);
  await new Promise<void>((r) => sender.server.listen(0, r));
  const at = `http://localhost:${(sender.server.address() as AddressInfo).port}`;
  let visitors = 0;
  const join = async (body: object = {}, from = `10.0.${visitors >> 8}.${visitors++ & 255}`) => {
    const res = await fetch(`${at}/sessions`, { method: "POST", headers: { "x-forwarded-for": from }, body: JSON.stringify(body) });
    const { id, token, error } = (await res.json()) as { id: string; token: string; error?: string };
    const headers = { authorization: `Bearer ${token}` };
    const answer = async (r: Response) => ({ code: r.status, ...((await r.json()) as { status?: string; state?: string; ahead?: number; error?: string }) });
    return {
      code: res.status,
      error,
      id,
      headers,
      poll: async () => answer(await fetch(`${at}/sessions/${id}`, { headers })),
      leave: async () => answer(await fetch(`${at}/sessions/${id}`, { method: "DELETE", headers })),
      check: async (...phones: string[]) => answer(await fetch(`${at}/sessions/${id}/check`, { method: "POST", headers, body: JSON.stringify({ phones }) })),
      send: async (phone: string, video: Uint8Array, query = "&seconds=14&width=1080&height=1920") =>
        answer(await fetch(`${at}/sessions/${id}/send?phone=${phone}${query}`, { method: "POST", headers, body: video as Uint8Array<ArrayBuffer> })),
    };
  };
  /** Someone who comes in and links. */
  const come = async () => {
    const c = await join();
    await linkedSoon(c.poll);
    return c;
  };
  return { links, join, come, at };
}

const film = (bytes = 4_600_000) => {
  const video = randomBytes(bytes);
  video.write("ftypisom", 4, "latin1");
  return video;
};
const sha = (video: Uint8Array) => createHash("sha256").update(video).digest("hex");
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("a hundred at once", () => {
  it("links 100 people who send at the same time, each byte arriving as it was sent; the 101st waits and gets in", async () => {
    const { links, join } = await house();
    const crowd = await Promise.all(Array.from({ length: 100 }, () => join()));
    await Promise.all(crowd.map((c) => linkedSoon(c.poll)));
    const late = await join();
    expect(late.code).toBe(201);
    expect(await late.poll()).toMatchObject({ state: "waiting", ahead: 0 });

    // All 100 are inside WhatsApp's library at the same moment, or this never ends.
    const films = crowd.map(() => film(300_000));
    let inside = 0;
    let open = () => {};
    const together = new Promise<void>((r) => (open = r));
    for (const link of links) {
      const send = link.sendVideo;
      link.sendVideo = async (...given) => {
        if (++inside === 100) open();
        await together;
        return send(...given);
      };
    }
    await Promise.all(crowd.map((c, i) => c.check(`9198000${1000 + i}`)));
    const results = await Promise.all(crowd.map((c, i) => c.send(`9198000${1000 + i}`, films[i]!)));
    expect(results.every((r) => r.status === "sent")).toBe(true);
    const arrived = new Map(links.flatMap((l) => l.got).map((g) => [g.jid, g.hash]));
    films.forEach((f, i) => expect(arrived.get(`9198000${1000 + i}@s.whatsapp.net`)).toBe(sha(f)));

    await crowd[40]!.leave();
    expect(await settled(late.poll)).toMatchObject({ state: "linked" });
  }, 30_000);

  it("keeps the order, says how many are ahead, and never lets in someone who left", async () => {
    const { links, join } = await house({ maxSessions: 1 });
    const first = await join();
    const [a, b, c] = [await join(), await join(), await join()];
    expect([(await a.poll()).ahead, (await b.poll()).ahead, (await c.poll()).ahead]).toEqual([0, 1, 2]);
    await b.leave();
    expect((await c.poll()).ahead).toBe(1);
    expect((await b.poll()).code).toBe(404);
    await first.leave();
    expect((await c.poll()).state).toBe("waiting"); // it polled first, but it isn't its turn
    expect((await settled(a.poll)).state).toBe("linked");
    await a.leave();
    expect((await settled(c.poll)).state).toBe("linked");
    expect(links).toHaveLength(3); // nobody opened a link for the one who left
  });

  it("frees the place of a QR code that ran out, without anyone asking", async () => {
    const { links, join } = await house({ maxSessions: 1 });
    await join();
    const next = await join();
    links[0]!.now = { state: "closed", note: "The code ran out." };
    for (let i = 0; i < 30 && links.length < 2; i++) await wait(100);
    expect(links).toHaveLength(2);
    expect((await settled(next.poll)).state).toBe("linked");
  });

  it("passes over someone who is away, keeps their place, and forgets them in the end", async () => {
    const { join } = await house({ maxSessions: 1, callMs: 300, awayMs: 3000 });
    const first = await join();
    const away = await join();
    const here = await join();
    await wait(400);
    expect((await here.poll()).ahead).toBe(1);
    await first.leave();
    expect((await settled(here.poll)).state).toBe("linked");
    const last = await join();
    expect(await away.poll()).toMatchObject({ state: "waiting", ahead: 0 }); // still before anyone who came later
    expect((await last.poll()).ahead).toBe(1);
    await here.leave();
    expect((await settled(away.poll)).state).toBe("linked");
    await wait(4300);
    expect((await last.poll()).code).toBe(404);
  }, 15_000);

  it("holds a line of a set length, then says it is busy", async () => {
    const { join } = await house({ maxSessions: 1, maxWaiting: 2 });
    expect([(await join()).code, (await join()).code, (await join()).code, (await join()).code]).toEqual([201, 201, 201, 503]);
  });

  it("opens links one at a time, apart", async () => {
    const times: number[] = [];
    const { join } = await house({ openEveryMs: 100, open: async (phone) => (times.push(Date.now()), open(phone)) });
    const crowd = await Promise.all([join(), join(), join()]);
    expect((await crowd[2]!.poll()).state).toBe("starting");
    await wait(400);
    expect(times).toHaveLength(3);
    expect(times[2]! - times[0]!).toBeGreaterThanOrEqual(190);
  });

  it("asks for at most five codes an hour for one number, from any address, and gives back those never asked for", async () => {
    const { links, join } = await house({ maxSessions: 6 });
    const phone = "+919876543210";
    for (let i = 0; i < 5; i++) expect((await join({ phone })).code).toBe(201);
    expect(links[0]!.phone).toBe("919876543210");
    expect((await join({ phone })).code).toBe(429);
    expect((await join({ phone: "+919876543211" })).code).toBe(201);
    expect((await join()).code).toBe(201); // a QR code is still fine
    // In line, no code has been asked for yet: leaving gives it back.
    for (let i = 0; i < 6; i++) {
      const waiting = await join({ phone: "+919876543212" });
      expect(waiting.code).toBe(201);
      await waiting.leave();
    }
  });

  it("limits new links by address", async () => {
    const { join } = await house({ startsPerHour: 2 });
    expect([(await join({}, "1.1.1.1")).code, (await join({}, "1.1.1.1")).code, (await join({}, "1.1.1.1")).code, (await join({}, "2.2.2.2")).code]).toEqual([201, 201, 429, 201]);
  });
});

describe("videos passing through", () => {
  const to = "919800001000";

  it("answers each refusal with its own status, for a whole-size file", async () => {
    const { links, come } = await house({ dailyLimit: 1 });
    const c = await come();
    await c.check(to, "919800001001");
    const video = film();
    expect(await c.send("919811111111", video)).toMatchObject({ code: 400, error: "Check the number first." });
    expect(await c.send(to, randomBytes(4_600_000))).toMatchObject({ code: 400, error: "That isn't an MP4." });
    expect((await c.send(to, film(17 * 1024 * 1024))).code).toBe(413);
    expect(await c.send(to, video)).toMatchObject({ code: 200, status: "sent" });
    expect(links[0]!.got[0]).toMatchObject({ hash: sha(video), size: video.length, video: { seconds: 14, width: 1080, height: 1920 } });
    expect(await c.send(to, video)).toMatchObject({ code: 200, status: "skipped" });
    expect((await c.send("919800001001", video)).code).toBe(429);
    links[0]!.now = { state: "closed", note: "" };
    expect((await c.send("919800001001", video)).code).toBe(409);
  });

  it("stops a file that turns out too large while it streams, and doesn't call that a WhatsApp failure", async () => {
    const { at, links, come } = await house();
    const c = await come();
    await c.check(to);
    const big = film(17 * 1024 * 1024);
    // No length given, so the size is known only as it comes.
    const stream = () => new ReadableStream({ start: (s) => (s.enqueue(new Uint8Array(big)), s.close()) });
    for (let i = 0; i < 4; i++) {
      const res = await fetch(`${at}/sessions/${c.id}/send?phone=${to}`, { method: "POST", headers: c.headers, body: stream(), duplex: "half" } as RequestInit);
      expect(res.status).toBe(413);
    }
    expect(await c.send(to, film(), "")).toMatchObject({ status: "sent" });
    expect(links[0]!.got[0]!.video.seconds).toBeUndefined(); // the older page gives no shape
  });

  it("a browser that goes away in the middle of an upload is not a WhatsApp failure either", async () => {
    const { at, come } = await house();
    const c = await come();
    await c.check(to);
    const video = film();
    for (let i = 0; i < 4; i++) {
      await new Promise<void>((done) => {
        const req = request(`${at}/sessions/${c.id}/send?phone=${to}`, { method: "POST", headers: { ...c.headers, "content-length": video.length } });
        req.on("error", () => {});
        req.on("close", () => done());
        req.write(video.subarray(0, 1_000_000), () => setTimeout(() => req.destroy(), 30));
      });
    }
    expect(await c.send(to, video)).toMatchObject({ status: "sent" });
  });

  it("three failures of WhatsApp's own in a row do stop the link", async () => {
    const { come } = await house({}, async () => {
      throw new Error("no");
    });
    const c = await come();
    await c.check(to);
    for (let i = 0; i < 3; i++) expect(await c.send(to, film())).toMatchObject({ code: 200, status: "failed" });
    expect((await c.send(to, film())).code).toBe(409);
  });

  it("holds one number to its day's videos even when it is linked twice and sending from both", async () => {
    const { links, come } = await house({ dailyLimit: 1 }, () => wait(50));
    const [a, b] = [await come(), await come()];
    for (const l of links) l.owner = () => "919999999999";
    await Promise.all([a.check(to), b.check(to)]);
    expect((await Promise.all([a.send(to, film()), b.send(to, film())])).map((r) => r.code).sort()).toEqual([200, 429]);
  });

  it("a video waits for room when the rest is taken", async () => {
    let inside = 0;
    let most = 0;
    const { come } = await house({ videoRoom: 10_000_000 }, async () => {
      most = Math.max(most, ++inside);
      await wait(80);
      inside--;
    });
    const crowd = await Promise.all(Array.from({ length: 5 }, () => come()));
    await Promise.all(crowd.map((c) => c.check(to)));
    expect((await Promise.all(crowd.map((c) => c.send(to, film())))).every((r) => r.status === "sent")).toBe(true);
    expect(most).toBe(2);
  });
});

describe("WhatsApp's library", () => {
  const logger = pino({ level: "silent" });

  it("takes the stream, makes one temporary file and no preview, and leaves nothing behind", async () => {
    const files = () => readdirSync(tmpdir()).filter((f) => /^video.*-(enc|original)$/.test(f)).length;
    const before = files();
    let during = 0;
    const { come, links } = await house();
    const c = await come();
    let message: Awaited<ReturnType<typeof prepareWAMessageMedia>> | undefined;
    links[0]!.sendVideo = async (_jid, video, caption) => {
      const upload = async () => ((during = files() - before), { mediaUrl: "https://mmg.whatsapp.net/x", directPath: "/x" });
      message = await prepareWAMessageMedia(videoMessage(video, caption, false), { upload, logger });
    };
    await c.check("919800001000");
    const video = film();
    expect(await c.send("919800001000", video)).toMatchObject({ status: "sent" });
    expect(during).toBe(1);
    expect(files()).toBe(before);
    expect(message?.videoMessage).toMatchObject({ seconds: 14, width: 1080, height: 1920, mimetype: "video/mp4" });
    expect(Buffer.from(message!.videoMessage!.fileSha256!).toString("hex")).toBe(sha(video));
    expect(Object.hasOwn(message!.videoMessage!, "jpegThumbnail")).toBe(false);
  });

  it("keeps the sign-in details up to date in the same object, so a restart after pairing carries on with them", () => {
    const auth = memoryAuth();
    const connect = () => makeWASocket({ auth: auth.state, logger, waWebSocketUrl: "ws://127.0.0.1:9/" });
    const first = connect();
    first.ev.emit("creds.update", { me: { id: "919999999999:1@s.whatsapp.net" }, registered: true });
    void first.end(undefined);
    expect(auth.state.creds.me?.id).toBe("919999999999:1@s.whatsapp.net");
    const second = connect();
    expect(second.user?.id).toBe("919999999999:1@s.whatsapp.net");
    void second.end(undefined);
  });

  it("keeps keys as they were put in, and forgets them", async () => {
    const { state, forget } = memoryAuth();
    const pair = { public: Buffer.from([1, 2]), private: Buffer.from([3, 4]) };
    const sync = { keyData: Buffer.from([5]), timestamp: 7 } as unknown as SignalDataTypeMap["app-state-sync-key"];
    await state.keys.set({ "pre-key": { 1: pair, 2: pair }, "app-state-sync-key": { "a/b=": sync } });
    pair.public[0] = 9; // changed after it was kept
    expect(await state.keys.get("pre-key", ["1", "3"])).toEqual({ 1: { public: Buffer.from([1, 2]), private: Buffer.from([3, 4]) } });
    expect(Buffer.from((await state.keys.get("app-state-sync-key", ["a/b="]))["a/b="]!.keyData!)).toEqual(Buffer.from([5]));
    await state.keys.set({ "pre-key": { 1: null } });
    expect(await state.keys.get("pre-key", ["1", "2"])).toHaveProperty("2");
    expect(await state.keys.get("pre-key", ["1"])).toEqual({});
    forget();
    expect(await state.keys.get("pre-key", ["2"])).toEqual({});
  });
});
