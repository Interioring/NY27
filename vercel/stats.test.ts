// The stats page's numbers, checked against an independent tally: the real backend
// (worker/index.ts) on a temporary libSQL file, fed the requests the pages send.
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient, type Client } from "@libsql/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../worker/index.ts";
import { adaptRequest, installHTMLRewriter, makeEnv } from "./adapters.ts";

const ORIGIN = "https://ny27.interioring.com";
const PHONE = "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const LAPTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0";

let client: Client;
let env: ReturnType<typeof makeEnv>;

interface Who {
  ip?: string;
  ua?: string;
  city?: string;
  country?: string;
}
const call = (path: string, init: RequestInit & Who = {}) => {
  const headers = new Headers(init.headers);
  headers.set("x-real-ip", init.ip ?? "203.0.113.7");
  headers.set("x-vercel-ip-country", init.country ?? "IN");
  headers.set("x-vercel-ip-city", init.city ?? "Hyderabad");
  headers.set("user-agent", init.ua ?? PHONE);
  return worker.fetch(adaptRequest(new Request(ORIGIN + path, { method: init.method, body: init.body, headers })), env);
};
const post = (path: string, body: unknown, who: Who = {}, headers?: Record<string, string>) => call(path, { method: "POST", body: JSON.stringify(body), headers, ...who });
const visit = (body: Record<string, unknown>, who?: Who) => post("/api/visit", body, who);
const event = (name: string, who?: Who) => post("/api/events", { name }, who);
const greet = async (extra: Record<string, unknown> = {}, who?: Who) => {
  const res = await post("/api/greetings", { recipientName: "Asha", message: "Peace at home.", style: "warm", seed: 7, occasion: "newyear", look: "sky:drawing", ...extra }, who);
  expect(res.status).toBe(201);
  return (await res.json()) as { id: string };
};
const lead = async (businessName: string, who?: Who) => {
  const res = await post("/api/business-leads", { businessName, email: "hi@example.com", phone: "9876543210" }, who);
  expect(res.status).toBe(201);
  return (await res.json()) as { token: string };
};

type Row = { key: string | null; visits: number; visitors: number };
interface Stats {
  days: number;
  since: string;
  today: string;
  totals: Record<string, number>;
  funnel: Array<[string, number]>;
  business: Array<[string, number]>;
  series: Array<{ day: string } & Record<string, number>>;
  breakdowns: Record<string, Row[]>;
}
const stats = async (days: number) => {
  const res = await call(`/api/stats?days=${days}`, { headers: { authorization: "Bearer s3cret" } });
  expect(res.status).toBe(200);
  return (await res.json()) as Stats;
};
const at = (rows: Row[], key: string | null) => rows.find((r) => r.key === key)?.visits ?? 0;
const step = (rows: Array<[string, number]>, label: RegExp) => rows.find(([k]) => label.test(k))?.[1];

/** 24 Dec 2026, 21:00 in India. */
const NOW = Date.UTC(2026, 11, 24, 15, 30);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  client = createClient({ url: `file:${join(mkdtempSync(join(tmpdir(), "ny-stats-")), "db.sqlite")}` });
  for (const name of readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort()) {
    await client.executeMultiple(readFileSync(join("migrations", name), "utf8"));
  }
  installHTMLRewriter();
  env = makeEnv({ client, indexHtml: "<!doctype html><title>x</title>", vars: { STATS_KEY: "s3cret" } });
});
afterEach(() => {
  vi.useRealTimers();
  client.close();
});

describe("the stats", () => {
  it("add up to an independent tally of random traffic, over every period", async () => {
    let seed = 20261224;
    const rnd = (n: number) => ((seed = (seed * 48271) % 2147483647), seed % n);
    const DAY = 86_400_000;
    const pages = ["home", "greeting", "business"] as const;
    const uas = [
      [PHONE, "mobile", "Chrome", "Android"],
      [IPHONE, "mobile", "Safari", "iOS"],
      [LAPTOP, "desktop", "Edge", "Windows"],
    ] as const;
    const log: Array<{ day: string; page: string; who: string; device: string; browser: string; city: string; utm: string | null }> = [];
    const made: string[] = [];
    // Times all round the clock, the hours either side of midnight in India included, inside the last 40 days.
    const times = Array.from({ length: 260 }, () => NOW - rnd(40) * DAY - rnd(DAY)).sort((a, b) => a - b);
    for (const t of times) {
      vi.setSystemTime(t);
      const day = new Date(t + 19_800_000).toISOString().slice(0, 10);
      const [ua, device, browser] = uas[rnd(3)];
      const ip = `203.0.113.${rnd(6)}`;
      const city = ["Hyderabad", "Pune", "Delhi"][rnd(3)];
      const page = pages[rnd(3)];
      const utm = [null, "whatsapp", "copy"][rnd(3)];
      await visit({ page, ...(page === "greeting" ? { role: "recipient" } : {}), utm: utm ?? "", screen: "390x844" }, { ip, ua, city });
      log.push({ day, page, who: `${ip}|${ua}`, device, browser, city, utm });
      if (rnd(4) === 0) {
        await greet({}, { ip: `198.51.100.${made.length}` });
        made.push(day);
      }
    }
    vi.setSystemTime(NOW);
    for (const days of [1, 7, 30, 90]) {
      const s = await stats(days);
      const since = new Date(NOW - (days - 1) * DAY + 19_800_000).toISOString().slice(0, 10);
      const mine = log.filter((v) => v.day >= since);
      const count = (f: (v: (typeof log)[number]) => boolean) => mine.filter(f).length;
      expect(s).toMatchObject({ days, since, today: "2026-12-24" });
      expect(s.series.length).toBe(days);
      expect(s.totals.visits).toBe(mine.length);
      expect(s.totals.visitors).toBe(new Set(mine.map((v) => v.day + v.who)).size);
      expect(s.totals.greetings).toBe(made.filter((d) => d >= since).length);
      expect(s.totals.visits_all).toBe(log.length);
      expect(s.totals.greetings_all).toBe(made.length);
      for (const row of s.series) {
        expect([row.day, row.visits]).toEqual([row.day, count((v) => v.day === row.day)]);
        expect(row.greetings).toBe(made.filter((d) => d === row.day).length);
        expect(row.home).toBe(count((v) => v.day === row.day && v.page === "home"));
        expect(row.greeting).toBe(count((v) => v.day === row.day && v.page === "greeting"));
      }
      for (const c of ["Hyderabad", "Pune", "Delhi"]) expect(at(s.breakdowns.cities, `${c}, IN`)).toBe(count((v) => v.city === c));
      for (const d of ["mobile", "desktop"]) expect(at(s.breakdowns.devices, d)).toBe(count((v) => v.device === d));
      for (const b of ["Chrome", "Safari", "Edge"]) expect(at(s.breakdowns.browsers, b)).toBe(count((v) => v.browser === b));
      for (const u of [null, "whatsapp", "copy"]) expect(at(s.breakdowns.sources, u)).toBe(count((v) => v.utm === u));
      for (const k of ["devices", "browsers", "systems", "pages", "countries", "languages", "sources", "senders"])
        expect([k, s.breakdowns[k].reduce((a, r) => a + r.visits, 0)]).toEqual([k, mine.length]);
    }
  });

  it("put a visit just before and just after midnight in India on their own days", async () => {
    vi.setSystemTime(Date.UTC(2026, 11, 23, 18, 29, 59)); // 23:59:59 on the 23rd
    await visit({ page: "home" });
    await greet();
    await event("greeting_created");
    vi.setSystemTime(Date.UTC(2026, 11, 23, 18, 30, 0)); // 00:00:00 on the 24th
    await visit({ page: "home" });
    await greet();
    await event("greeting_created");
    vi.setSystemTime(NOW);
    const s = await stats(7);
    expect(s.series.slice(-2)).toMatchObject([
      { day: "2026-12-23", visits: 1, visitors: 1, greetings: 1 },
      { day: "2026-12-24", visits: 1, visitors: 1, greetings: 1 },
    ]);
    expect((await stats(1)).totals).toMatchObject({ visits: 1, greetings: 1, visits_all: 2, greetings_all: 2 });
  });

  it("show the business studio as itself, not as the maker", async () => {
    await visit({ page: "home" });
    await visit({ page: "business" });
    await visit({ page: "business" });
    await visit({ page: "greeting", role: "sender" });
    const s = await stats(7);
    expect(at(s.breakdowns.pages, "Home / maker")).toBe(1);
    expect(at(s.breakdowns.pages, "Business studio")).toBe(2);
    expect(at(s.breakdowns.pages, "Greeting page (sender)")).toBe(1);
    const row = s.series.at(-1)!;
    expect(row).toMatchObject({ visits: 4, home: 1, business: 2, greeting: 1 });
  });

  it("show everyone who made a greeting: signed, unsigned and a business", async () => {
    await greet({ senderName: "Srini" });
    await greet({ senderName: "srini" });
    await greet();
    const { token } = await lead("Apex Studio");
    const branding = { leadToken: token, businessName: "Apex Studio" };
    await greet({ branding });
    await event("business_view");
    await event("business_lead");
    await event("business_created");
    // The team makes one for a business: a greeting, but not a business that left its details.
    const byTeam = await post("/api/business-leads", { businessName: "Lumen Homes" }, {}, { authorization: "Bearer s3cret" });
    await greet({ branding: { leadToken: ((await byTeam.json()) as { token: string }).token, businessName: "Lumen Homes" } });
    const s = await stats(7);
    const makers = s.breakdowns.senderGreetings;
    expect(makers.reduce((a, r) => a + r.visits, 0)).toBe(s.totals.greetings);
    expect(makers.find((r) => r.key?.toLowerCase() === "srini")?.visits).toBe(2);
    expect(at(makers, "Apex Studio")).toBe(1);
    expect(at(makers, null)).toBe(1);
    expect(s.totals).toMatchObject({ greetings: 5, greetings_site: 1 });
    expect(step(s.business, /^Opened the studio/)).toBe(1);
    expect(step(s.business, /^Left their details/)).toBe(1);
    expect(step(s.business, /^Made a greeting/)).toBe(1);
    expect(step(s.business, /by our team/)).toBe(1);
    expect(step(s.funnel, /^Made a greeting/)).toBe(1);
  });

  it("name every maker, however many there are, the newest first among equals", async () => {
    const names = Array.from({ length: 40 }, (_, i) => `Maker ${i + 1}`);
    for (const [i, senderName] of names.entries()) {
      vi.setSystemTime(NOW - (40 - i) * 60_000);
      await greet({ senderName }, { ip: `198.51.100.${i}` });
    }
    await greet({ senderName: "Maker 1" }, { ip: "198.51.100.99" });
    vi.setSystemTime(NOW);
    const s = await stats(7);
    const makers = s.breakdowns.senderGreetings;
    expect(makers.map((r) => r.key)).toEqual(["Maker 1", ...names.slice(1).reverse()]);
    expect(makers.reduce((a, r) => a + r.visits, 0)).toBe(41);
    expect(s.totals.greetings).toBe(41);
  });

  it("count a recipient who sends one back once", async () => {
    // What the greeting page sends for one tap on "Send one back".
    await event("recipient_view");
    await event("send_back");
    await event("recipient_create_start");
    const s = await stats(7);
    expect(step(s.funnel, /^Recipients who (made|started)/)).toBe(1);
  });

  it("don't list the site's own other address as a referring site", async () => {
    await visit({ page: "home", ref: "https://diwali2026.interioring.com/" });
    await visit({ page: "home", ref: "https://ny27.interioring.com/g/abc" });
    await visit({ page: "home", ref: "https://www.instagram.com/x" });
    const s = await stats(7);
    expect(s.breakdowns.referrers.map((r) => [r.key, r.visits])).toEqual([[null, 2], ["instagram.com", 1]]);
  });

  it("name an app's own browser on an iPhone, in visits kept before it had a name too", async () => {
    await visit({ page: "home" }, { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148" });
    await client.execute("UPDATE visits SET browser = 'Other'");
    await visit({ page: "home" }, { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148" });
    await visit({ page: "home" }, { ua: "Mozilla/5.0 (Mobile; rv:48.0) Gecko/48.0 KAIOS/2.5" });
    expect((await stats(7)).breakdowns.browsers.map((r) => [r.key, r.visits])).toEqual([["In-app browser", 2], ["Other", 1]]);
  });

  it("leave out bots and nonsense, and ask for the key", async () => {
    await visit({ page: "home" }, { ua: "Mozilla/5.0 (compatible; Googlebot/2.1)" });
    await event("landing_view", { ua: "Mozilla/5.0 HeadlessChrome/131.0.0.0" });
    await visit({ page: "nonsense" });
    await event("nonsense");
    await call("/api/visit", { method: "POST", body: "{broken" });
    // A real phone whose name happens to end in "bot".
    await visit({ page: "home" }, { ua: "Mozilla/5.0 (Linux; Android 13; CUBOT P80) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36" });
    const s = await stats(7);
    expect(s.totals.visits).toBe(1);
    expect(s.funnel[0][1]).toBe(0);
    expect((await call("/api/stats?days=7")).status).toBe(401);
    expect((await call("/api/stats?days=7", { headers: { authorization: "Bearer wrong" } })).status).toBe(401);
  });

  it("stay sane for odd periods", async () => {
    for (const [asked, got] of [["0", 30], ["-5", 1], ["abc", 30], ["9999", 366], ["7.9", 7]] as const) {
      const res = await call(`/api/stats?days=${asked}`, { headers: { authorization: "Bearer s3cret" } });
      expect([asked, ((await res.json()) as Stats).days]).toEqual([asked, got]);
    }
  });
});
