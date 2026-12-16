// The bulk sender's HTTP API (see docs/sender.md). The browser makes each video and
// this server only sends it, from the WhatsApp the person linked. It keeps no
// database and writes no contact, caption or video to disk or to the log.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join } from "node:path";
import QRCode from "qrcode";
import { MAX_CONTACTS, normalizePhone } from "../shared/contacts.ts";
import type { Link, OpenLink } from "./link.ts";

export interface SenderOptions {
  open: OpenLink;
  /** Where sign-in keys live while a link is open. */
  dir: string;
  /** Sites allowed to call this server. "local" also allows any page opened from this computer or its network (isLocalOrigin). */
  origins: string[];
  /** Seconds between two videos from one WhatsApp, picked at random in this range. */
  gap?: [number, number];
  /** Videos one WhatsApp number may send in a day. */
  dailyLimit?: number;
  maxSessions?: number;
  /** New links one address may start in an hour. */
  startsPerHour?: number;
  /** A link nobody has called for this long is unlinked. */
  idleMs?: number;
  /** Behind a proxy that sets X-Forwarded-For. */
  trustProxy?: boolean;
}

interface Session {
  key: Buffer;
  link: Link;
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
const MAX_CAPTION = 1500;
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

export function createSender(options: SenderOptions) {
  const { open, dir, origins, gap = [8, 15], dailyLimit = MAX_CONTACTS, maxSessions = 20, startsPerHour = 6, idleMs = 15 * 60_000, trustProxy = false } = options;
  const sessions = new Map<string, Session>();
  const starts = new Map<string, number[]>();
  // Videos sent today, by the WhatsApp number they were sent from: hashes only.
  let day = today();
  const counts = new Map<string, number>();

  async function drop(id: string) {
    const s = sessions.get(id);
    if (!s) return;
    sessions.delete(id);
    await s.link.close().catch(() => {});
  }

  const sweeper = setInterval(() => {
    for (const [id, s] of sessions) if (!s.busy && Date.now() - s.seen > idleMs) void drop(id);
    for (const [ip, times] of starts) if (!times.some((t) => Date.now() - t < 3_600_000)) starts.delete(ip);
  }, 30_000);
  sweeper.unref();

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
    const recent = (starts.get(ip) ?? []).filter((t) => Date.now() - t < 3_600_000);
    if (recent.length >= startsPerHour) throw new Refused(429, "Too many tries from here. Wait a while and try again.");
    if (sessions.size >= maxSessions) throw new Refused(503, "The sender is busy just now. Try again in a few minutes.");
    starts.set(ip, [...recent, Date.now()]);
    const id = randomBytes(9).toString("base64url");
    const token = randomBytes(24).toString("base64url");
    const link = await open(join(dir, id), phone);
    sessions.set(id, { key: sha(token), link, found: new Map(), checked: new Set(), sent: new Set(), queue: Promise.resolve(), nextAt: 0, failures: 0, seen: Date.now(), busy: 0 });
    return { id, token };
  }

  async function state(s: Session) {
    const now = s.link.status();
    if (now.state !== "qr") return now;
    return { state: "qr", qr: await QRCode.toDataURL(now.qr, { margin: 1, width: 320 }) };
  }

  const linked = (s: Session) => {
    if (s.link.status().state !== "linked") throw new Refused(409, "WhatsApp isn't linked.");
  };

  async function check(s: Session, req: IncomingMessage) {
    const body = await readJson(req);
    linked(s);
    const phones = Array.isArray(body.phones) ? body.phones.filter((p): p is string => typeof p === "string" && /^\d{8,15}$/.test(p)) : [];
    const fresh = [...new Set(phones)].filter((p) => !s.checked.has(p));
    if (s.checked.size + fresh.length > MAX_CONTACTS) throw new Refused(400, `One send goes to at most ${MAX_CONTACTS} people.`);
    s.busy++;
    try {
      for (const phone of fresh) {
        const jid = await s.link.find(phone);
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

  async function send(s: Session, req: IncomingMessage, phone: string) {
    const video = await readBody(req, MAX_VIDEO);
    let caption = "";
    try {
      caption = decodeURIComponent(String(req.headers["x-caption"] ?? ""));
    } catch {
      throw new Refused(400, "The caption couldn't be read.");
    }
    if (caption.length > MAX_CAPTION) throw new Refused(400, "The caption is too long.");
    if (video.subarray(4, 8).toString("latin1") !== "ftyp") throw new Refused(400, "That isn't an MP4.");

    const turn = s.queue.then(async () => {
      linked(s);
      if (!s.checked.has(phone)) throw new Refused(400, "Check the number first.");
      const jid = s.found.get(phone);
      if (!jid) return { status: "skipped", note: "Not on WhatsApp." };
      if (s.sent.has(phone)) return { status: "skipped", note: "Already sent." };
      if (day !== today()) {
        day = today();
        counts.clear();
      }
      // The linked number, when the link knows it; otherwise this link.
      const who = sha(s.link.owner() ?? s.key.toString("hex")).toString("hex");
      if ((counts.get(who) ?? 0) >= dailyLimit) throw new Refused(429, `That's ${dailyLimit} videos from this WhatsApp today. Carry on tomorrow.`);
      if (s.failures >= 3) throw new Refused(409, "Three sends failed in a row, so sending has stopped. Disconnect and link again.");
      await sleep(Math.max(0, s.nextAt - Date.now()));
      linked(s);
      try {
        await s.link.sendVideo(jid, video, caption);
      } catch {
        s.failures++;
        return { status: "failed", note: "WhatsApp didn't take the video." };
      } finally {
        s.nextAt = Date.now() + (gap[0] + Math.random() * (gap[1] - gap[0])) * 1000;
        s.seen = Date.now();
      }
      s.failures = 0;
      s.sent.add(phone);
      counts.set(who, (counts.get(who) ?? 0) + 1);
      return { status: "sent", note: "" };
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
    const reply = (body: unknown, status = 200) => {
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
    if (action === "send" && req.method === "POST") return reply(await send(s, req, url.searchParams.get("phone") ?? ""));
    throw new Refused(404, "Not found.");
  }

  const server = createServer((req, res) => {
    route(req, res).catch((err: unknown) => {
      // Errors are logged by name only: a message could carry a number or a name.
      if (!(err instanceof Refused)) console.error(`sender: ${(err as Error)?.name ?? "error"} on ${req.method}`);
      if (res.headersSent) return res.end();
      res.writeHead(err instanceof Refused ? err.status : 500, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: err instanceof Refused ? err.message : "Something went wrong. Try again." }));
    });
  });

  return {
    server,
    /** Unlink everyone: on shutdown, no phone is left with this server still linked. */
    async close() {
      clearInterval(sweeper);
      await Promise.all([...sessions.keys()].map(drop));
      server.closeAllConnections();
      server.close();
    },
  };
}
