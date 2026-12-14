// One person's WhatsApp, linked to this server as a "linked device", through Baileys
// (the unofficial WhatsApp Web protocol). The sign-in keys sit in a temporary folder
// and are deleted when the link closes; nothing about their chats is read or kept.
import { mkdir, rm } from "node:fs/promises";
import makeWASocket, { DisconnectReason, useMultiFileAuthState, type WASocket } from "baileys";
import pino from "pino";

export type LinkState =
  | { state: "starting" }
  | { state: "qr"; qr: string }
  | { state: "code"; code: string }
  | { state: "linked" }
  | { state: "closed"; note: string };

export interface Link {
  status(): LinkState;
  /** The linked number, once linked. */
  owner(): string | null;
  /** The WhatsApp id for a number, or null when the number isn't on WhatsApp. */
  find(phone: string): Promise<string | null>;
  sendVideo(jid: string, video: Buffer, caption: string): Promise<void>;
  /** Unlink the device from their phone and delete the keys. */
  close(): Promise<void>;
}

export type OpenLink = (dir: string, phone: string | null) => Promise<Link>;

const silent = pino({ level: "silent" });

/** With `phone`, the person types an 8-letter code into WhatsApp (they can't scan their own phone's screen); without, they scan a QR code. */
export const openWhatsApp: OpenLink = async (dir, phone) => {
  await mkdir(dir, { recursive: true });
  const auth = await useMultiFileAuthState(dir);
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
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  };

  const connect = () => {
    sock = makeWASocket({
      auth: auth.state,
      logger: silent,
      markOnlineOnConnect: false,
      syncFullHistory: false,
      shouldSyncHistoryMessage: () => false,
    });
    sock.ev.on("creds.update", () => void (ended || auth.saveCreds().catch(() => {})));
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
      await sock.sendMessage(jid, { video, caption, mimetype: "video/mp4" });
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
export const openFake: OpenLink = async (_dir, phone) => {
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
    sendVideo: async () => {},
    close: async () => {
      closed = true;
    },
  };
};
