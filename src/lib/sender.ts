// The bulk sender's API (sender/app.ts). It is a separate, always-on server, so the
// feature shows only when the build names one (VITE_SENDER_URL) and that server answers
// its health check: when it is down, "Send to many" is simply not offered.
import { useEffect, useState } from "react";
import type { ExportResult } from "../export/exportVideo.ts";
import { probeSender } from "./senderProbe.ts";

export const SENDER_URL = String(import.meta.env.VITE_SENDER_URL ?? "").replace(/\/$/, "");
export const SEND_PATH = "/send";

// One check per page load, shared by every button that asks.
let online: Promise<boolean> | null = null;
let known: boolean | null = SENDER_URL ? null : false;
export function senderOnline(): Promise<boolean> {
  online ??= probeSender(SENDER_URL).then((up) => (known = up));
  return online;
}

/** null while checking, then whether the sender is up. Without a sender URL, always false. */
export function useSenderOnline(): boolean | null {
  const [up, setUp] = useState<boolean | null>(known);
  useEffect(() => {
    if (up !== null) return;
    let live = true;
    void senderOnline().then((v) => live && setUp(v));
    return () => {
      live = false;
    };
  }, [up]);
  return up;
}

export interface SenderSession {
  id: string;
  token: string;
}

export type LinkState =
  /** Every place is taken: in line, with this many people before them. */
  | { state: "waiting"; ahead: number }
  | { state: "starting" }
  | { state: "qr"; qr: string }
  | { state: "code"; code: string }
  | { state: "linked" }
  | { state: "closed"; note: string };

export interface SendResult {
  status: "sent" | "skipped" | "failed";
  note: string;
}

export class SenderError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function call<T>(path: string, session: SenderSession | null, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (session) headers.set("authorization", `Bearer ${session.token}`);
  let res: Response;
  try {
    res = await fetch(SENDER_URL + path, { ...init, headers });
  } catch {
    throw new SenderError(0, "Couldn't reach the sender. Check your connection and try again.");
  }
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new SenderError(res.status, body.error ?? "The sender couldn't do that. Try again.");
  return body as T;
}

const json = (body: unknown): RequestInit => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

/** With a phone number WhatsApp gives a code to type in; without, a QR code to scan. */
export const startLink = (phone?: string) => call<SenderSession>("/sessions", null, json(phone ? { phone } : {}));
export const linkState = (s: SenderSession) => call<LinkState>(`/sessions/${s.id}`, s);
export const checkNumbers = (s: SenderSession, phones: string[]) => call<{ found: Record<string, boolean> }>(`/sessions/${s.id}/check`, s, json({ phones }));
/** The video's length and size go along, or the sender has to keep a second copy to read them from. They are in the address, not in a header: a sender older than this page refuses headers it doesn't know. */
export const sendVideoTo = (s: SenderSession, phone: string, video: ExportResult, caption: string) =>
  call<SendResult>(`/sessions/${s.id}/send?${new URLSearchParams({ phone, seconds: String(video.seconds), width: String(video.width), height: String(video.height) })}`, s, {
    method: "POST",
    headers: { "content-type": "video/mp4", "x-caption": encodeURIComponent(caption) },
    body: video.blob,
  });
/** Unlinks this server from their WhatsApp. `keepalive` so it still goes as the page closes. */
export const unlink = (s: SenderSession) => void call(`/sessions/${s.id}`, s, { method: "DELETE", keepalive: true }).catch(() => {});
/** Log out, and know that it happened (the Log out button). */
export const endLink = (s: SenderSession) => call<{ ok: true }>(`/sessions/${s.id}`, s, { method: "DELETE" });
