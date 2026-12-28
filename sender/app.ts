// The bulk sender's HTTP API (see docs/sender.md). The browser makes each video and
// this server only sends it, from the WhatsApp the person linked. It keeps no
// database, and no contact, caption or video is stored or logged: a video goes straight
// through to WhatsApp's library, which holds it encrypted in a temporary file while it uploads.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { Readable } from "node:stream";
import QRCode from "qrcode";
import { MAX_CONTACTS, normalizePhone } from "../shared/contacts.ts";
import type { Link, OpenLink, VideoShape } from "./link.ts";

export interface SenderOptions {
  open: OpenLink;
  /** Sites allowed to call this server. "local" also allows any page opened from this computer or its network (isLocalOrigin). */
  origins: string[];
  /** Seconds between two videos from one WhatsApp, picked at random in this range. */
  gap?: [number, number];
  /** Videos one WhatsApp number may send in a day. */
  dailyLimit?: number;
  /** Places: people linking or linked at once. Whoever comes after them waits in line. */
  maxSessions?: number;
  /** People the line holds. */
  maxWaiting?: number;
  /** Someone in line whose page hasn't called for this long is passed over, and keeps their place. */
  callMs?: number;
  /** Someone in line whose page hasn't called for this long leaves it. */
  awayMs?: number;
  /** Links open one at a time, this far apart, so a full house doesn't reach WhatsApp in the same second. */
  openEveryMs?: number;
  /** New links one address may start in an hour. Mobile customers in India often share one, and so does an office. */
  startsPerHour?: number;
  /** Linking codes one phone number may be asked for in an hour: WhatsApp shows each one on that phone. */
  codesPerHour?: number;
  /** Room for videos on their way through, in bytes: a send that doesn't fit waits for it. Keep it under the size of /tmp. */
  videoRoom?: number;
  /** A link nobody has called for this long is unlinked. */
  idleMs?: number;
  /** Behind a proxy that sets X-Forwarded-For. */
  trustProxy?: boolean;
}

interface Session {
  key: Buffer;
  /** Their number, for a linking code; kept only until the code is asked for. */
  phone: string | null;
  /** When their code was counted against that number, to give it back if it is never asked for. */
  code: { who: string; at: number } | null;
  /** In line until they have a place. */
  placed: boolean;
  /** Null in line, and while waiting to be opened. */
  link: Link | null;
  /** The last QR code, as a picture. */
  qr: { text: string; picture: Promise<string> } | null;
  /** Numbers found on WhatsApp, and their ids. Only these can be sent to. */
  found: Map<string, string>;
  checked: Set<string>;
  sent: Set<string>;
  /** Sends run one at a time. */
  queue: Promise<unknown>;
  nextAt: number;
  failures: number;
  seen: number;
  busy: number;
}

const MAX_VIDEO = 16 * 1024 * 1024; // WhatsApp's own limit for a video
const MAX_AWAY = 2 * MAX_VIDEO; // the most of an unwanted body that is read away before answering
const MAX_CAPTION = 1500;
const HOUR = 3_600_000;
const sha = (s: string) => createHash("sha256").update(s).digest();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const today = () => new Date().toISOString().slice(0, 10);

class Refused extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function readBody(req: IncomingMessage, max: number): Promise<Buffer> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req as AsyncIterable<Buffer>) {
    size += part.length;
    if (size > max) throw new Refused(413, "That file is too large.");
    parts.push(part);
  }
  return Buffer.concat(parts);
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  try {
    const value: unknown = JSON.parse((await readBody(req, 64 * 1024)).toString("utf8") || "{}");
    if (value && typeof value === "object") return value as Record<string, unknown>;
  } catch (err) {
    if (err instanceof Refused) throw err;
  }
  throw new Refused(400, "Expected a JSON object.");
}

/**
 * Read what is left of a request and forget it. A browser that is still uploading when the answer
 * comes sees a broken connection instead of the answer.
 */
async function readAway(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.complete || req.destroyed) return;
  await new Promise<void>((done) => {
    let size = 0;
    req.on("data", (part: Buffer) => {
      size += part.length;
      if (size <= MAX_AWAY) return;
      res.shouldKeepAlive = false; // enough: answer, and hang up
      done();
    });
    for (const event of ["end", "close", "error"]) req.once(event, () => done());
  });
}

/**
 * The request's video, for the library. `start` looks at its first bytes before anything else
 * happens; the size is checked as it passes. The stream is one of our own, because the library
 * destroys what it is given, and the request's connection still has to carry the answer.
 */
function incoming(req: IncomingMessage) {
  const parts = req.iterator({ destroyOnReturn: false }) as AsyncIterableIterator<Buffer>;
  // Why the video is no good, if it isn't: a problem with the file or the browser, never with WhatsApp.
  let refused: Refused | null = null;
  const refuse = (status: number, message: string) => (refused = new Refused(status, message));
  const next = async (): Promise<Buffer | null> => {
    try {
      const part = await parts.next();
      return part.done ? null : part.value;
    } catch {
      throw refuse(400, "The video didn't arrive whole. Try again."); // the browser went away
    }
  };
  let head = Buffer.alloc(0);
  async function* pass() {
    let size = 0;
    for (let part: Buffer | null = head; part; part = await next()) {
      size += part.length;
      if (size > MAX_VIDEO) throw refuse(413, "That file is too large.");
      yield part;
    }
  }
  return {
    async start() {
      for (let part; head.length < 8 && (part = await next()); ) head = Buffer.concat([head, part]);
      if (head.subarray(4, 8).toString("latin1") !== "ftyp") throw refuse(400, "That isn't an MP4.");
    },
    stream: () => Readable.from(pass(), { highWaterMark: 1 }),
    refused: () => refused,
    /** Stop reading the request here, so what is left of it can be read away. */
    letGo: () => void parts.return?.().catch(() => {}),
  };
}

/** A video's length and size, as the page gives them; all three or none. */
function shapeOf(query: URLSearchParams): VideoShape | null {
  const [seconds = 0, width = 0, height = 0] = ["seconds", "width", "height"].map((k) => Number(query.get(k)));
  const whole = (n: number, max: number) => Number.isInteger(n) && n > 0 && n <= max;
  return whole(seconds, 600) && whole(width, 4096) && whole(height, 4096) ? { seconds, width, height } : null;
}

/** Room shared by everyone's videos: who asks first is served first. */
function makeRoom(total: number) {
  let free = total;
  const line: { size: number; go: () => void }[] = [];
  const serve = () => {
    while (line[0] && line[0].size <= free) {
      const first = line.shift()!;
      free -= first.size;
      first.go();
    }
  };
  /** Waits for `size`, and gives back how to return it. */
  return async (size: number): Promise<() => void> => {
    size = Math.min(size, total);
    await new Promise<void>((go) => {
      line.push({ size, go });
      serve();
    });
    return () => {
      free += size;
      serve();
    };
  };
}

/**
 * A page opened from this computer or its own network: localhost, 127.x, a private address
 * (10.x, 172.16-31.x, 192.168.x) or a machine name on the network. A site on the internet
 * (or a page that rebinds its name to one of these) always has a dotted public name, so it never matches.
 */
export function isLocalOrigin(origin: string): boolean {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  const host = url.hostname;
  if (host === "localhost" || host === "[::1]" || host.endsWith(".localhost") || host.endsWith(".local")) return true;
  if (!host.includes(".") && !host.includes(":")) return true;
  const octets = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(host);
  if (!octets) return false;
  const [a, b] = [Number(octets[1]), Number(octets[2])];
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

/** What a link that couldn't even be opened looks like. */
const failed: Link = {
  status: () => ({ state: "closed", note: "WhatsApp couldn't be reached. Try again." }),
  owner: () => null,
  find: async () => null,
  sendVideo: async () => {
    throw new Error("closed");
  },
  close: async () => {},
};

export function createSender(options: SenderOptions) {
  const { open, origins, gap = [8, 15], dailyLimit = MAX_CONTACTS, maxSessions = 100, maxWaiting = 500, callMs = 15_000, awayMs = 10 * 60_000 } = options;
  const { openEveryMs = 300, startsPerHour = 150, codesPerHour = 5, videoRoom = 320 * 1024 * 1024, idleMs = 15 * 60_000, trustProxy = false } = options;
  // In the order they came, so it is the line too.
  const sessions = new Map<string, Session>();
  const starts = new Map<string, number[]>();
  // Phone numbers are kept only as hashes, and with a secret of this run's own: a bare hash of a number can be guessed back.
  const secret = randomBytes(32);
  const hashed = (s: string) => createHmac("sha256", secret).update(s).digest("base64url");
  // Linking codes lately, by the number they were asked for.
  const codes = new Map<string, number[]>();
  // Videos sent today, by the WhatsApp number they were sent from.
  let day = today();
  let counts = new Map<string, number>();
  const room = makeRoom(videoRoom);
  let closing = false;

  const lately = (times: Map<string, number[]>, who: string) => (times.get(who) ?? []).filter((t) => Date.now() - t < HOUR);

  async function drop(id: string) {
    const s = sessions.get(id);
    if (!s) return;
    sessions.delete(id);
    if (s.code) codes.set(s.code.who, lately(codes, s.code.who).filter((t) => t !== s.code?.at));
    letIn();
    await s.link?.close().catch(() => {});
  }

  /** A place is any link that is opening or open: a QR code that ran out frees its place at once. */
  const holdsPlace = (s: Session) => s.placed && s.link?.status().state !== "closed";
  const freePlaces = () => {
    let free = maxSessions;
    for (const s of sessions.values()) if (holdsPlace(s)) free--;
    return free;
  };

  // People with a place whose link isn't open yet.
  const toOpen: { id: string; s: Session }[] = [];
  let opening = false;

  /** Give free places to the first in line whose page is there. */
  function letIn() {
    if (closing) return;
    let free = freePlaces();
    for (const [id, s] of sessions) {
      if (free <= 0) break;
      if (s.placed || Date.now() - s.seen > callMs) continue;
      s.placed = true;
      free--;
      toOpen.push({ id, s });
    }
    void openLinks();
  }

  async function openLinks() {
    if (opening) return;
    opening = true;
    for (let next; (next = toOpen.shift()); ) {
      const { id, s } = next;
      if (sessions.get(id) !== s) continue;
      const phone = s.phone;
      s.phone = null;
      s.code = null;
      const link = await open(phone).catch((): Link => failed);
      s.link = link;
      if (sessions.get(id) !== s) void link.close().catch(() => {}); // they left meanwhile
      await sleep(openEveryMs);
    }
    opening = false;
  }

  const ticker = setInterval(() => {
    for (const [id, s] of sessions) if (!s.busy && Date.now() - s.seen > (s.placed ? idleMs : awayMs)) void drop(id);
    for (const times of [starts, codes]) for (const who of times.keys()) if (!lately(times, who).length) times.delete(who);
    letIn(); // a link can end by itself
  }, 1000);
  ticker.unref();

  const address = (req: IncomingMessage) =>
    (trustProxy && String(req.headers["x-forwarded-for"] ?? "").split(",").at(-1)?.trim()) || req.socket.remoteAddress || "";

  function sessionFor(req: IncomingMessage, id: string): Session {
    const s = sessions.get(id);
    const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? "")?.[1] ?? "";
    if (!s || !timingSafeEqual(s.key, sha(token))) throw new Refused(404, "This WhatsApp link has ended. Link again.");
    s.seen = Date.now();
    return s;
  }

  async function start(req: IncomingMessage) {
    const body = await readJson(req);
    let phone: string | null = null;
    if (body.phone) {
      const given = normalizePhone(body.phone);
      if (given.problem) throw new Refused(400, "That doesn't look like a WhatsApp number.");
      phone = given.phone;
    }
    const ip = address(req);
    const recent = lately(starts, ip);
    if (recent.length >= startsPerHour) throw new Refused(429, "Too many tries from here. Wait a while and try again.");
    const who = phone && hashed(phone);
    const asked = who ? lately(codes, who) : [];
    if (asked.length >= codesPerHour) throw new Refused(429, "Too many codes were asked for that number. Wait an hour, or scan a QR code instead.");
    let waiting = 0;
    for (const s of sessions.values()) if (!s.placed) waiting++;
    if (waiting >= maxWaiting && freePlaces() <= 0) throw new Refused(503, "The sender is busy just now. Try again in a few minutes.");
    const at = Date.now();
    starts.set(ip, [...recent, at]);
    if (who) codes.set(who, [...asked, at]);
    const id = randomBytes(9).toString("base64url");
    const token = randomBytes(24).toString("base64url");
    sessions.set(id, {
      key: sha(token), phone, code: who ? { who, at } : null, placed: false, link: null, qr: null,
      found: new Map(), checked: new Set(), sent: new Set(), queue: Promise.resolve(), nextAt: 0, failures: 0, seen: at, busy: 0,
    });
    letIn();
    return { id, token };
  }

  async function state(s: Session) {
    letIn(); // a hidden tab calls only about once a minute: this may be its moment
    if (!s.placed) {
      let ahead = 0;
      for (const other of sessions.values()) {
        if (other === s) break;
        if (!other.placed) ahead++;
      }
      return { state: "waiting", ahead };
    }
    const now = s.link?.status() ?? { state: "starting" };
    if (now.state !== "qr") return now;
    if (s.qr?.text !== now.qr) s.qr = { text: now.qr, picture: QRCode.toDataURL(now.qr, { margin: 1, width: 320 }) };
    return { state: "qr", qr: await s.qr.picture };
  }

  /** Their WhatsApp, if it is linked. */
  const linked = (s: Session): Link => {
    if (s.link?.status().state !== "linked") throw new Refused(409, "WhatsApp isn't linked.");
    return s.link;
  };

  async function check(s: Session, req: IncomingMessage) {
    const body = await readJson(req);
    const link = linked(s);
    const phones = Array.isArray(body.phones) ? body.phones.filter((p): p is string => typeof p === "string" && /^\d{8,15}$/.test(p)) : [];
    const fresh = [...new Set(phones)].filter((p) => !s.checked.has(p));
    if (s.checked.size + fresh.length > MAX_CONTACTS) throw new Refused(400, `One send goes to at most ${MAX_CONTACTS} people.`);
    s.busy++;
    try {
      for (const phone of fresh) {
        const jid = await link.find(phone);
        s.checked.add(phone);
        if (jid) s.found.set(phone, jid);
        await sleep(gap[0] ? 250 : 0);
      }
    } finally {
      s.busy--;
      s.seen = Date.now();
    }
    return { found: Object.fromEntries(phones.map((p) => [p, s.found.has(p)])) };
  }

  async function send(s: Session, req: IncomingMessage, query: URLSearchParams) {
    const phone = query.get("phone") ?? "";
    const shape = shapeOf(query);
    let caption = "";
    try {
      caption = decodeURIComponent(String(req.headers["x-caption"] ?? ""));
    } catch {
      throw new Refused(400, "The caption couldn't be read.");
    }
    if (caption.length > MAX_CAPTION) throw new Refused(400, "The caption is too long.");
    const size = Number(req.headers["content-length"]) || MAX_VIDEO;
    if (size > MAX_VIDEO) throw new Refused(413, "That file is too large.");

    /** Everything that can be known without the video: a reason not to send, or how to. */
    const ready = () => {
      const link = linked(s);
      if (!s.checked.has(phone)) throw new Refused(400, "Check the number first.");
      const jid = s.found.get(phone);
      if (!jid) return { status: "skipped", note: "Not on WhatsApp." };
      if (s.sent.has(phone)) return { status: "skipped", note: "Already sent." };
      if (day !== today()) {
        day = today();
        counts = new Map();
      }
      // The linked number, when the link knows it; otherwise this link.
      const who = hashed(link.owner() ?? s.key.toString("hex"));
      if ((counts.get(who) ?? 0) >= dailyLimit) throw new Refused(429, `That's ${dailyLimit} videos from this WhatsApp today. Carry on tomorrow.`);
      if (s.failures >= 3) throw new Refused(409, "Three sends failed in a row, so sending has stopped. Disconnect and link again.");
      return { link, jid, who };
    };
    const early = ready();
    if ("status" in early) return early;

    // The video is read only when its turn has come, so nobody's video waits in memory here.
    const turn = s.queue.then(async () => {
      if (!("status" in ready())) await sleep(Math.max(0, s.nextAt - Date.now()));
      // Without its shape the library keeps a second copy, to read it from.
      const leave = await room(shape ? size : 2 * size);
      try {
        const now = ready();
        if ("status" in now) return now;
        const { link, jid, who } = now;
        // Counted before it goes: the same number can be linked twice, and sending from both.
        const book = counts;
        const count = (n: number) => book.set(who, (book.get(who) ?? 0) + n);
        count(1);
        const video = incoming(req);
        try {
          await video.start();
          await link.sendVideo(jid, { stream: video.stream(), ...shape }, caption);
        } catch {
          count(-1);
          const refused = video.refused();
          if (refused) throw refused;
          s.failures++;
          s.nextAt = nextSend();
          return { status: "failed", note: "WhatsApp didn't take the video." };
        } finally {
          video.letGo();
        }
        s.nextAt = nextSend();
        s.failures = 0;
        s.sent.add(phone);
        return { status: "sent", note: "" };
      } finally {
        leave();
      }
    });
    s.queue = turn.catch(() => {});
    s.busy++;
    try {
      return await turn;
    } finally {
      s.busy--;
      s.seen = Date.now();
    }
  }
  const nextSend = () => Date.now() + (gap[0] + Math.random() * (gap[1] - gap[0])) * 1000;

  async function route(req: IncomingMessage, res: ServerResponse) {
    const origin = req.headers.origin;
    if (origin) {
      if (!origins.includes(origin) && !(origins.includes("local") && isLocalOrigin(origin))) throw new Refused(403, "This site can't use the sender.");
      res.setHeader("access-control-allow-origin", origin);
      res.setHeader("vary", "Origin");
    }
    if (req.method === "OPTIONS") {
      res.setHeader("access-control-allow-methods", "GET, POST, DELETE");
      res.setHeader("access-control-allow-headers", "authorization, content-type, x-caption");
      res.setHeader("access-control-max-age", "600");
      return res.writeHead(204).end();
    }
    const url = new URL(req.url ?? "/", "http://sender");
    const reply = async (body: unknown, status = 200) => {
      await readAway(req, res);
      res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(JSON.stringify(body));
    };
    if (url.pathname === "/health") return reply({ ok: true });
    if (url.pathname === "/sessions" && req.method === "POST") return reply(await start(req), 201);
    const match = /^\/sessions\/([\w-]+)(?:\/(check|send))?$/.exec(url.pathname);
    if (!match) throw new Refused(404, "Not found.");
    const [, id = "", action] = match;
    const s = sessionFor(req, id);
    if (!action && req.method === "GET") return reply(await state(s));
    if (!action && req.method === "DELETE") {
      await drop(id);
      return reply({ ok: true });
    }
    if (action === "check" && req.method === "POST") return reply(await check(s, req));
    if (action === "send" && req.method === "POST") return reply(await send(s, req, url.searchParams));
    throw new Refused(404, "Not found.");
  }

  const server = createServer((req, res) => {
    route(req, res).catch(async (err: unknown) => {
      await readAway(req, res);
      // Errors are logged by name only: a message could carry a number or a name.
      if (!(err instanceof Refused)) console.error(`sender: ${(err as Error)?.name ?? "error"} on ${req.method}`);
      if (res.headersSent) return res.end();
      res.writeHead(err instanceof Refused ? err.status : 500, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: err instanceof Refused ? err.message : "Something went wrong. Try again." }));
    });
  });

  // Longer than a proxy keeps an unused connection (Caddy: 2 minutes), so it never sends a request down one just closed here.
  server.keepAliveTimeout = 130_000;

  return {
    server,
    /** Unlink everyone: on shutdown, no phone is left with this server still linked. */
    async close() {
      closing = true;
      clearInterval(ticker);
      await Promise.all([...sessions.keys()].map(drop));
      server.closeAllConnections();
      server.close();
    },
  };
}
