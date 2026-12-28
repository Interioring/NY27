// One person's WhatsApp, linked to this server as a "linked device", through Baileys
// (the unofficial WhatsApp Web protocol). The sign-in keys are held in memory only
// and forgotten when the link closes; nothing about their chats is read or kept.
import { spawnSync } from "node:child_process";
import type { Readable } from "node:stream";
import makeWASocket, { BufferJSON, DisconnectReason, initAuthCreds, proto, type AuthenticationState, type WASocket } from "baileys";
import pino from "pino";

export type LinkState =
  | { state: "starting" }
  | { state: "qr"; qr: string }
  | { state: "code"; code: string }
  | { state: "linked" }
  | { state: "closed"; note: string };

/** Seconds and pixels. Without them the library works them out from a second copy of the video. */
export interface VideoShape {
  seconds: number;
  width: number;
  height: number;
}
export type OutgoingVideo = { stream: Readable } & Partial<VideoShape>;

export interface Link {
  status(): LinkState;
  /** The linked number, once linked. */
  owner(): string | null;
  /** The WhatsApp id for a number, or null when the number isn't on WhatsApp. */
  find(phone: string): Promise<string | null>;
  sendVideo(jid: string, video: OutgoingVideo, caption: string): Promise<void>;
  /** Unlink the device from their phone and forget the keys. */
  close(): Promise<void>;
}

export type OpenLink = (phone: string | null) => Promise<Link>;

const silent = pino({ level: "silent" });

/**
 * Sign-in details and keys in memory. The library updates `creds` in place, so the same object
 * serves the restart right after pairing. Keys are kept as JSON, as its own file store does, so
 * what is stored never changes under it.
 */
export function memoryAuth() {
  const kept = new Map<string, string>();
  const state: AuthenticationState = {
    creds: initAuthCreds(),
    keys: {
      get(type, ids) {
        const found: Record<string, never> = {};
        for (const id of ids) {
          const json = kept.get(`${type}:${id}`);
          if (json === undefined) continue;
          const value: unknown = JSON.parse(json, BufferJSON.reviver);
          found[id] = (type === "app-state-sync-key" ? proto.Message.AppStateSyncKeyData.fromObject(value as object) : value) as never;
        }
        return found;
      },
      set(data) {
        for (const [type, values] of Object.entries(data)) {
          for (const [id, value] of Object.entries(values ?? {})) {
            if (value) kept.set(`${type}:${id}`, JSON.stringify(value, BufferJSON.replacer));
            else kept.delete(`${type}:${id}`);
          }
        }
      },
      clear: () => kept.clear(),
    },
  };
  return { state, forget: () => kept.clear() };
}

// With ffmpeg about (the whole app in one image has it; the server's image doesn't), the library
// makes each message a small preview picture, from a second copy of the video.
let previews: boolean | null = null;
const canPreview = () => (previews ??= spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status === 0);

/** The message as the library takes it: a null preview means there is none, and none is to be made. */
export const videoMessage = (video: OutgoingVideo, caption: string, preview: boolean) => {
  const { stream, ...shape } = video;
  return { video: { stream }, ...shape, caption, mimetype: "video/mp4", ...(preview ? {} : { jpegThumbnail: null as unknown as undefined }) };
};

/** With `phone`, the person types an 8-letter code into WhatsApp (they can't scan their own phone's screen); without, they scan a QR code. */
export const openWhatsApp: OpenLink = async (phone) => {
  const auth = memoryAuth();
  let current: LinkState = { state: "starting" };
  let sock: WASocket;
  let ended = false;
  let retries = 0;
  let codeAsked = false;

  const end = async (note: string) => {
    if (ended) return;
    ended = true;
    current = { state: "closed", note };
    sock.end(undefined);
    auth.forget();
  };

  const connect = () => {
    sock = makeWASocket({
      auth: auth.state,
      logger: silent,
      markOnlineOnConnect: false,
      syncFullHistory: false,
      shouldSyncHistoryMessage: () => false,
    });
    sock.ev.on("connection.update", ({ connection, qr, lastDisconnect }) => {
      if (ended) return;
      if (qr) {
        if (!phone) current = { state: "qr", qr };
        else if (!codeAsked) {
          codeAsked = true;
          sock.requestPairingCode(phone).then(
            (code) => void (ended || (current = { state: "code", code })),
            () => void end("WhatsApp wouldn't give a code for that number. Check it and try again."),
          );
        }
      }
      if (connection === "open") {
        retries = 0;
        current = { state: "linked" };
      }
      if (connection === "close") {
        const status = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
        if (status === DisconnectReason.loggedOut) void end("This device was unlinked from WhatsApp.");
        else if (status === DisconnectReason.restartRequired) connect(); // normal, right after pairing
        else if (current.state === "linked" && ++retries <= 3) connect();
        else void end(current.state === "linked" ? "The WhatsApp connection dropped." : "The code ran out before it was used. Start again.");
      }
    });
  };
  connect();

  return {
    status: () => current,
    owner: () => sock.user?.id?.split(/[:@]/)[0] ?? null,
    async find(number) {
      const [hit] = (await sock.onWhatsApp(number)) ?? [];
      return hit?.exists ? hit.jid : null;
    },
    async sendVideo(jid, video, caption) {
      await sock.sendMessage(jid, videoMessage(video, caption, canPreview()));
    },
    async close() {
      if (current.state === "linked") await sock.logout().catch(() => {});
      await end("Disconnected.");
    },
  };
};

/**
 * A stand-in for trying the page without WhatsApp (SENDER_FAKE=1): it "links" after a
 * few seconds, numbers ending 0000 aren't on WhatsApp, and nothing is ever sent.
 */
export const openFake: OpenLink = async (phone) => {
  const started = Date.now();
  let closed = false;
  return {
    status() {
      if (closed) return { state: "closed", note: "Disconnected." };
      if (Date.now() - started > 4000) return { state: "linked" };
      return phone ? { state: "code", code: "TEST1234" } : { state: "qr", qr: "test only: nothing to scan" };
    },
    owner: () => phone,
    find: async (number) => (number.endsWith("0000") ? null : `${number}@s.whatsapp.net`),
    async sendVideo(_jid, { stream }) {
      for await (const _part of stream); // take it all in, as a real send does
    },
    close: async () => {
      closed = true;
    },
  };
};
