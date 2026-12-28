// A load run of the bulk sender (docs/sender.md): the real server in a process of its own, with 100
// stand-in customers who link and send at the same time. Nothing reaches WhatsApp: each stand-in link
// hands the video to the library's real prepareWAMessageMedia, with an upload that only waits.
//   node scripts/sender-load.mjs [--people 100] [--seconds 60] [--mbps 0] [--old]
// --mbps: how fast each customer's connection uploads (0 = as fast as it goes). --old: send as the page
// before 28 Dec 2026 does, without the video's length and size.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { request, Agent } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { fileURLToPath } from "node:url";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : Number(process.argv[i + 1]);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MB = 1024 * 1024;

if (process.argv.includes("--server")) await serve();
else await drive();

async function serve() {
  const { prepareWAMessageMedia } = await import("baileys");
  const { default: pino } = await import("pino");
  const { createSender } = await import("../sender/app.ts");
  const { memoryAuth, videoMessage } = await import("../sender/link.ts");
  const logger = pino({ level: "silent" });
  let links = 0;
  const sender = createSender({
    origins: [],
    trustProxy: true,
    maxSessions: arg("people", 100),
    async open() {
      // What a signed-in link holds at least: its 813 keys.
      const auth = memoryAuth();
      const keys = {};
      for (let i = 1; i <= 813; i++) keys[i] = { public: randomBytes(32), private: randomBytes(32) };
      auth.state.keys.set({ "pre-key": keys });
      const me = `9190000${links++}`;
      let state = "linked";
      return {
        status: () => ({ state, note: "" }),
        owner: () => me,
        find: async (n) => `${n}@s.whatsapp.net`,
        async sendVideo(_jid, video, caption) {
          const upload = async () => (await sleep(1000 + Math.random() * 1000), { mediaUrl: "https://mmg.whatsapp.net/x", directPath: "/x" });
          await prepareWAMessageMedia(videoMessage(video, caption, false), { upload, logger });
        },
        async close() {
          state = "closed";
          auth.forget();
        },
      };
    },
  });
  const lag = monitorEventLoopDelay({ resolution: 10 });
  lag.enable();
  const peak = { memory: 0, files: 0, both: 0 };
  const look = () => {
    let files = 0;
    for (const f of readdirSync(tmpdir())) files += statSync(join(tmpdir(), f), { throwIfNoEntry: false })?.size ?? 0;
    const memory = process.memoryUsage.rss();
    peak.memory = Math.max(peak.memory, memory);
    peak.files = Math.max(peak.files, files);
    peak.both = Math.max(peak.both, memory + files);
  };
  setInterval(look, 100);
  sender.server.listen(0, () => process.send({ port: sender.server.address().port, idle: process.memoryUsage.rss() }));
  process.on("disconnect", () => process.exit());
  const cpu = process.cpuUsage();
  const began = Date.now();
  process.on("message", () => {
    const { user, system } = process.cpuUsage(cpu);
    process.send({ peak, cpu: (user + system) / 1000 / (Date.now() - began), lag: { p99: lag.percentile(99) / 1e6, max: lag.max / 1e6 } });
  });
}

async function drive() {
  const people = arg("people", 100);
  const seconds = arg("seconds", 60);
  const mbps = arg("mbps", 0);
  const shape = process.argv.includes("--old") ? "" : "&seconds=14&width=1080&height=1920";
  // The server's temporary files, on their own, so they can be added up.
  const temp = process.env.LOAD_TMP || mkdtempSync(join(tmpdir(), "sender-load-"));
  const child = spawn(process.env.LOAD_NODE || process.execPath, [fileURLToPath(import.meta.url), "--server", ...process.argv.slice(2)], { env: { ...process.env, TMPDIR: temp }, stdio: ["ignore", "inherit", "inherit", "ipc"] });
  child.on("exit", (code) => code && (console.error(`the server stopped: ${code}`), process.exit(1)));
  const said = () => new Promise((r) => child.once("message", r));
  const { port, idle } = await said();
  const video = randomBytes(4_600_000);
  video.write("ftypisom", 4, "latin1");
  const agent = new Agent({ keepAlive: true, maxSockets: Infinity });

  const call = (method, path, { ip = "10.9.9.9", token, body } = {}) =>
    new Promise((done, fail) => {
      const began = performance.now();
      const headers = { "x-forwarded-for": ip, ...(token && { authorization: `Bearer ${token}` }), ...(body && { "content-length": body.length }) };
      const req = request({ port, method, path, headers, agent }, (res) => {
        let text = "";
        res.on("data", (d) => (text += d));
        res.on("end", () => done({ code: res.statusCode, ms: performance.now() - began, ...JSON.parse(text) }));
      });
      req.on("error", fail);
      if (!mbps || !body || body.length < MB) return req.end(body);
      const step = Math.ceil((mbps * 125_000) / 10); // a tenth of a second's worth
      let at = 0;
      const timer = setInterval(() => {
        req.write(body.subarray(at, (at += step)));
        if (at >= body.length) (clearInterval(timer), req.end());
      }, 100);
      req.on("close", () => clearInterval(timer));
    });

  const until = Date.now() + seconds * 1000;
  const tally = { sent: 0, failed: 0, notes: new Map() };
  let slowest = 0;
  let checks = 0;
  const health = (async () => {
    while (Date.now() < until) {
      slowest = Math.max(slowest, (await call("GET", "/health")).ms);
      checks++;
      await sleep(100);
    }
  })();
  let linkedBy = 0;
  const began = Date.now();
  const customer = async (n) => {
    const ip = `10.0.${n >> 8}.${n & 255}`;
    const { id, token } = await call("POST", "/sessions", { ip, body: Buffer.from("{}") });
    while ((await call("GET", `/sessions/${id}`, { ip, token })).state !== "linked") await sleep(1000);
    linkedBy = Math.max(linkedBy, Date.now() - began);
    for (let i = 0; Date.now() < until; i++) {
      const phone = `91980${String(n).padStart(4, "0")}${String(i).padStart(3, "0")}`;
      await call("POST", `/sessions/${id}/check`, { ip, token, body: Buffer.from(JSON.stringify({ phones: [phone] })) });
      const result = await call("POST", `/sessions/${id}/send?phone=${phone}${shape}`, { ip, token, body: video }).catch((err) => ({ status: "error", note: err.message }));
      if (result.status === "sent") tally.sent++;
      else {
        tally.failed++;
        const why = result.error ?? result.note;
        tally.notes.set(why, (tally.notes.get(why) ?? 0) + 1);
      }
    }
  };
  await Promise.all([...Array.from({ length: people }, (_, n) => customer(n)), health]);
  child.send("report");
  const { peak, cpu, lag } = await said();
  const took = (Date.now() - began) / 1000;
  const mb = (n) => `${Math.round(n / MB)} MB`;
  console.log(`${people} customers, ${Math.round(took)} s${mbps ? `, ${mbps} Mbit/s each` : ""}${shape ? "" : ", older page"}
  all linked after    ${(linkedBy / 1000).toFixed(1)} s
  sent                ${tally.sent} (${(tally.sent / took).toFixed(1)} a second), not sent ${tally.failed} ${JSON.stringify([...tally.notes])}
  memory              idle ${mb(idle)}, peak ${mb(peak.memory)}; temporary files ${mb(peak.files)}; both at once ${mb(peak.both)}
  /health             slowest ${Math.round(slowest)} ms of ${checks}
  the one thread      ${Math.round(cpu * 100)}% of a core; held up ${Math.round(lag.p99)} ms (99 of 100), ${Math.round(lag.max)} ms at worst`);
  child.kill();
  agent.destroy();
  if (!process.env.LOAD_TMP) rmSync(temp, { recursive: true, force: true });
}
