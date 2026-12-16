// Runs the bulk sender: node sender/server.ts  (npm run sender; settings in docs/sender.md)
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createSender } from "./app.ts";
import { openFake, openWhatsApp } from "./link.ts";

const env = process.env;
const fake = env.SENDER_FAKE === "1";
const dir = env.SENDER_DIR || join(tmpdir(), "ny2027-sender");
const port = Number(env.PORT) || 8787;
const [min, max] = (env.SENDER_GAP || "8-15").split("-").map(Number);

// Keys left by a server that was killed are no use to anyone: remove them.
await rm(dir, { recursive: true, force: true });

const sender = createSender({
  open: fake ? openFake : openWhatsApp,
  dir,
  origins: (env.SENDER_ORIGINS || "http://localhost:5173").split(",").map((o) => o.trim()).filter(Boolean),
  gap: [min ?? 8, max ?? min ?? 15],
  dailyLimit: Number(env.SENDER_DAILY_LIMIT) || undefined,
  maxSessions: Number(env.SENDER_MAX_SESSIONS) || undefined,
  startsPerHour: Number(env.SENDER_STARTS_PER_HOUR) || undefined,
  trustProxy: env.SENDER_TRUST_PROXY === "1",
});

sender.server.listen(port, () => console.log(`Sender on http://localhost:${port}${fake ? " (fake WhatsApp: nothing is sent)" : ""}`));

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void sender.close().then(() => process.exit(0)));
}
