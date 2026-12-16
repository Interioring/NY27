import { describe, expect, it } from "vitest";
import { probeSender } from "../src/lib/senderProbe.ts";

const answer = (status: number, body: unknown): typeof fetch => async () => new Response(JSON.stringify(body), { status });

describe("probeSender: Send to many shows only when the sender is up", () => {
  it("is online when /health answers ok", async () => {
    let asked = "";
    const fetcher: typeof fetch = async (url) => {
      asked = String(url);
      return new Response(JSON.stringify({ ok: true }));
    };
    expect(await probeSender("https://ny27.example", fetcher)).toBe(true);
    expect(asked).toBe("https://ny27.example/health");
  });
  it("is offline without a sender URL", async () => {
    expect(await probeSender("", answer(200, { ok: true }))).toBe(false);
  });
  it("is offline on an error status, a refused origin or a body that isn't ok", async () => {
    expect(await probeSender("https://s", answer(502, { ok: true }))).toBe(false);
    expect(await probeSender("https://s", answer(403, { error: "This site can't use the sender." }))).toBe(false);
    expect(await probeSender("https://s", answer(200, { ok: false }))).toBe(false);
    expect(await probeSender("https://s", async () => new Response("<html>"))).toBe(false);
  });
  it("is offline when the network fails", async () => {
    expect(await probeSender("https://s", async () => Promise.reject(new TypeError("Failed to fetch")))).toBe(false);
  });
  it("is offline when the sender doesn't answer in time", async () => {
    const hang: typeof fetch = (_url, init) =>
      new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));
    expect(await probeSender("https://s", hang, 20)).toBe(false);
  });
});
