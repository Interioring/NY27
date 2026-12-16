import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createSender } from "../sender/app.ts";
import type { Link, OpenLink } from "../sender/link.ts";

const sent: string[] = [];
const open: OpenLink = async (): Promise<Link> => ({
  status: () => ({ state: "linked" }),
  owner: () => "919999999999",
  find: async (n) => (n.endsWith("0000") ? null : `${n}@s.whatsapp.net`),
  sendVideo: async (jid) => void sent.push(jid),
  close: async () => {},
});

const sender = createSender({ open, dir: join(tmpdir(), "sender-test"), origins: ["http://site.test"], gap: [0, 0], dailyLimit: 2 });
let base = "";
beforeAll(async () => {
  await new Promise<void>((r) => sender.server.listen(0, r));
  base = `http://localhost:${(sender.server.address() as AddressInfo).port}`;
});
afterAll(() => sender.close());

const mp4 = new Uint8Array([0, 0, 0, 24, ...Buffer.from("ftypisom")]);
const start = async () => (await (await fetch(`${base}/sessions`, { method: "POST", body: "{}" })).json()) as { id: string; token: string };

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

  it("refuses a wrong token, another site and a file that isn't an MP4", async () => {
    const { id, token } = await start();
    expect((await fetch(`${base}/sessions/${id}`, { headers: { authorization: "Bearer nope" } })).status).toBe(404);
    expect((await fetch(`${base}/health`, { headers: { origin: "http://evil.test" } })).status).toBe(403);
    const res = await fetch(`${base}/sessions/${id}/send?phone=919000000001`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: "not a video" });
    expect(res.status).toBe(400);
  });
});
