// Shared by scripts/bulk-greetings.mjs and scripts/greeting-bot.mjs:
// reading and writing contact CSVs, cleaning phone numbers, and creating greetings.
// Reading (decodeCsv, parseCsv, normalizePhone) lives in shared/contacts.ts, which the site uses too.
import { decodeCsv, normalizePhone, parseCsv } from "../../shared/contacts.ts";

export { decodeCsv, normalizePhone, parseCsv };

export function toCsv(rows, { delim = ",", bom = false, eol = "\n" } = {}) {
  const cell = (v) => {
    const s = String(v ?? "");
    return s.includes(delim) || /["\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return (bom ? "﻿" : "") + rows.map((r) => r.map(cell).join(delim)).join(eol) + eol;
}

export const HEADERS = {
  name: ["name", "recipient", "recipient name", "their name", "to"],
  phone: ["phone", "mobile", "number", "whatsapp", "phone number", "mobile number", "whatsapp number"],
  wish: ["wish", "message", "greeting"],
  from: ["from", "sender", "your name", "signed"],
};

/** Column index for each known field (-1 when absent), matched case-insensitively. */
export function findColumns(header, fields = HEADERS) {
  const norm = header.map((h) => h.trim().toLowerCase());
  return Object.fromEntries(Object.entries(fields).map(([k, names]) => [k, norm.findIndex((h) => names.includes(h))]));
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** POST /api/greetings. Waits out the site's 12-a-minute limit. Returns the new id. */
export async function createGreeting(base, p, { onWait } = {}) {
  const body = JSON.stringify({
    recipientName: p.recipientName,
    message: p.message,
    style: p.style ?? "warm",
    seed: p.seed ?? Math.floor(Math.random() * 2147483646) + 1,
    ...(p.senderName ? { senderName: p.senderName } : {}),
    // The site's own film: New Year 2027, midnight and fireworks (src/midnight/).
    occasion: "newyear",
    look: "sky:midnight",
  });
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(`${base}/api/greetings`, { method: "POST", headers: { "content-type": "application/json" }, body });
    if (res.status === 201) return (await res.json()).id;
    if (res.status === 429) {
      onWait?.();
      await sleep(61_000);
      continue;
    }
    const detail = await res.text().catch(() => "");
    throw new Error(`the site said ${res.status} ${detail.slice(0, 200)}`);
  }
  throw new Error("still rate-limited after several minutes");
}
