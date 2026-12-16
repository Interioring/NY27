import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createSender, isLocalOrigin } from "../sender/app.ts";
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
    const local = createSender({ open, dir: join(tmpdir(), "sender-test-local"), origins: ["local"], gap: [0, 0] });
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
