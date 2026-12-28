// Starts the full-app image (docs/docker.md): the database's tables, the website, the sender for
// "Send to many", the screen the bulk sender's WhatsApp window is on, and the bulk sender's send desk.
//
// Everything is reached through one port, 5173, and everything the app keeps is in /data (one volume):
//   /            the website (vite preview: the built site and the Worker in workerd)
//   /sender/     the sender for "Send to many" (the page calls it there, on its own address)
//   /desk/       the bulk sender's send desk; /desk/list uploads a contacts list, /desk/files downloads the records
//   /screen/     the WhatsApp window the bulk sender uses (noVNC), linked from the desk with its password
// /desk/ and /screen/ answer only to localhost and 127.0.0.1, so no other website can reach them through
// DNS tricks, and the WhatsApp window also wants a page of this address and its password.
// A stop is passed to all of them: the send desk lets a WhatsApp send in progress finish, and the sender
// unlinks any WhatsApp before it goes.
import { spawn, spawnSync } from "node:child_process";
import { createServer, request } from "node:http";
import { connect } from "node:net";
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { decodeCsv } from "../shared/contacts.ts";

// docker/compose.yml lists these empty when they aren't used; wrangler would take an empty token as one.
for (const name of ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"]) if (!process.env[name]) delete process.env[name];

const PORT = 5173;
const SITE_PORT = 5174; // the rest, inside the container only
const SENDER_PORT = 8787;
const DESK_PORT = 5300;
const SCREEN_PORT = 6080;

const DATA = process.env.DATA_DIR || "/data";
const SHEET = join(DATA, "diwali-contacts.csv");
const OUT = join(DATA, "bulk-out");
const PROFILE = process.env.WHATSAPP_PROFILE_DIR || join(DATA, "whatsapp");
// /app/.wrangler/state is a link to /data/database (docker/full.Dockerfile).
for (const dir of [OUT, PROFILE, join(DATA, "database")]) mkdirSync(dir, { recursive: true });

// The bulk sender makes its greetings on the live site, so the links in its WhatsApp messages open for
// the people who get them (a greeting made on this copy opens only on this computer).
const BULK_SITE = (process.env.BULK_SITE || "https://diwali2026.interioring.com").replace(/\/+$/, "");
const bulkIsLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BULK_SITE);
// Uploading the videos to R2 needs a Cloudflare API token; without one, they stay in /data/bulk-out/videos.
const upload = bulkIsLocal || Boolean(process.env.CLOUDFLARE_API_TOKEN);

const wrangler = "node_modules/wrangler/bin/wrangler.js";
const migrate = spawnSync(process.execPath, [wrangler, "d1", "migrations", "apply", "diwali2026", "--local"], { stdio: "inherit" });
if (migrate.status !== 0) process.exit(migrate.status ?? 1);

// Left over from the last run (the container stopped without tidying up): Chrome refuses a profile
// another computer's name has locked, and the bot refuses to start while its lock names a process.
// Nothing else can be using them yet.
for (const name of ["SingletonLock", "SingletonSocket", "SingletonCookie"]) rmSync(join(PROFILE, name), { force: true });
rmSync(join(OUT, "bot.lock"), { force: true });

let stopping = false;

const children = [
  spawn(process.execPath, ["sender/server.ts"], { stdio: "inherit" }),
  spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", String(SITE_PORT), "--strictPort"], { stdio: "inherit" }),
];

// --- the screen the WhatsApp window is on, watched from a browser tab (noVNC) ---------------
// A password, made new at each start, keeps other websites the browser opens from reaching it.
// The send desk's "WhatsApp window" button carries it.
const screenPassword = randomBytes(6).toString("base64url").slice(0, 8);
const screenUrl = `/screen/vnc.html?autoconnect=1&reconnect=1&resize=scale&path=screen/websockify&password=${screenPassword}`;
/** Runs a program for the screen, starting it again should it stop. Returns how to stop it. */
function keep(name, command, args) {
  let child;
  const start = () => {
    child = spawn(command, args, { stdio: ["ignore", "ignore", "inherit"] });
    let failed = false;
    child.on("error", (err) => {
      failed = true; // not installed: starting it again won't help
      console.error(`The WhatsApp screen's ${name} couldn't start: ${err.message}`);
    });
    child.on("exit", () => {
      if (!stopping && !failed) setTimeout(start, 2000);
    });
  };
  start();
  return () => child?.kill("SIGTERM");
}
const passFile = "/tmp/screen.pass";
spawnSync("x11vnc", ["-storepasswd", screenPassword, passFile], { stdio: "ignore" });
const display = process.env.DISPLAY || ":99";
const screenStops = [keep("display", "Xvfb", [display, "-screen", "0", "1280x900x24", "-nolisten", "tcp"])];
// x11vnc needs the display up first.
setTimeout(() => {
  if (stopping) return;
  screenStops.push(keep("viewer", "x11vnc", ["-display", display, "-rfbauth", passFile, "-forever", "-shared", "-localhost", "-rfbport", "5900", "-quiet", "-noxdamage"]));
  screenStops.push(keep("web viewer", "websockify", ["--web", "/usr/share/novnc", `127.0.0.1:${SCREEN_PORT}`, "127.0.0.1:5900"]));
}, 1500);

// --- the send desk: runs while there's a contacts sheet -------------------------------------
let desk = null;
let deskStarted = 0;
let hold = false; // a new list is going in: don't start the desk meanwhile
let deskProblem = ""; // why it couldn't start, shown on the list page until a new list comes
let deskOutput = [];

function startDesk() {
  if (stopping || desk || hold) return;
  const args = ["scripts/send-desk.mjs", SHEET, "--port", String(DESK_PORT), "--out", OUT, "--base", BULK_SITE];
  if (process.env.DESK_FROM) args.push("--from", process.env.DESK_FROM);
  if (!upload) args.push("--no-upload");
  if (process.env.BULK_SEND === "off") args.push("--no-send");
  // More of the bot's options, as on the command line: BULK_ARGS="--gap 30-75 --batch 25".
  args.push(...(process.env.BULK_ARGS ?? "").split(/\s+/).filter(Boolean));
  deskOutput = [];
  deskStarted = Date.now();
  const child = spawn(process.execPath, args, {
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, DESK_SCREEN_URL: screenUrl, DESK_FILES_URL: "/desk/files", DESK_LIST_URL: "/desk/list" },
  });
  desk = child;
  for (const [stream, to] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
    stream.on("data", (buf) => {
      to.write(buf);
      deskOutput.push(...buf.toString().split("\n").filter((l) => l.trim()));
      deskOutput = deskOutput.slice(-8);
    });
  }
  child.on("exit", (code) => {
    desk = null;
    if (stopping || hold) return;
    // It stopped at once (a sheet it can't read, say): say why on the list page, and wait for a new list.
    if (code && Date.now() - deskStarted < 15_000) {
      deskProblem = deskOutput.join("\n") || `It stopped (exit ${code}).`;
      console.log("The send desk couldn't start. Upload a corrected contacts list at /desk/list.");
      return;
    }
    console.log(`The send desk stopped${code ? ` (exit ${code})` : ""}. Starting it again in 5 s.`);
    setTimeout(startDesk, 5000);
  });
}

/** Stops the desk the gentle way (a WhatsApp send in progress finishes), for a new list. */
function stopDesk() {
  return new Promise((resolve) => {
    if (!desk) return resolve();
    const child = desk;
    child.once("exit", resolve);
    child.kill("SIGINT");
    setTimeout(() => child.kill("SIGKILL"), 50_000).unref();
  });
}

// A sheet put in /data another way (docker cp) is picked up too.
const poll = setInterval(() => {
  if (!desk && !hold && !deskProblem && sheetSettled()) startDesk();
}, 3000);
function sheetSettled() {
  try {
    return Date.now() - statSync(SHEET).mtimeMs > 3000; // not still being written
  } catch {
    return false;
  }
}
if (existsSync(SHEET)) startDesk();

// --- pages of the front door: a new contacts list, and the records to download ---------------
const listToken = randomBytes(18).toString("base64url");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const page = (title, body) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><style>
body{font:16px/1.55 system-ui,sans-serif;background:#0b0d24;color:#e8e6f5;max-width:42rem;margin:3rem auto;padding:0 1.5rem}
h1{font-weight:600;font-size:1.6rem;margin:0 0 .5rem}a{color:#ffd86b}p,li{color:#c9c6e0}code,pre{background:#1a1d3a;border-radius:6px;padding:.1rem .35rem}
pre{padding:.8rem;white-space:pre-wrap}.btn{display:inline-block;background:#ffd86b;color:#1c0a06;border:0;border-radius:999px;padding:.7rem 1.4rem;font:600 1rem system-ui;cursor:pointer;text-decoration:none}
.quiet{background:transparent;color:#e8e6f5;box-shadow:inset 0 0 0 1.5px #3a3d63}.err{color:#ff8e7a}ul{padding-left:1.2rem}li{margin:.3rem 0}
input[type=file]{margin:1rem 0;color:#e8e6f5}</style><body>${body}</body></html>`;

function listPage(res) {
  const has = existsSync(SHEET);
  const body = `<h1>${has ? "A new contacts list" : "Your contacts"}</h1>
${deskProblem ? `<p class="err">The send desk couldn't open your list:</p><pre>${esc(deskProblem)}</pre><p>Fix it in your spreadsheet and upload it again.</p>` : ""}
<p>Upload a CSV file: either your contacts sheet (with <b>name</b> and <b>phone</b> columns, as in the guide), or a
contacts export from your phone, which is turned into a sheet for you (the name as saved goes to "internal name",
and a first guess at how the video greets them to "name"; check those in the desk).</p>
${has ? `<p>This replaces the list you have now. A copy of it, with every outcome, is kept in <a href="/desk/files">Files</a>, and nobody is sent the same video twice.${desk ? " The send in progress finishes first." : ""}</p>` : ""}
<p>Nothing is sent until you choose <b>Send</b> for a person in the desk.</p>
<form id="f"><input type="file" id="file" accept=".csv,text/csv" required><br>
<button class="btn" type="submit">Upload</button> ${has && !deskProblem ? `<a class="btn quiet" href="/desk/">Back to the desk</a>` : ""}</form>
<p id="msg" role="status"></p>
<script>
document.getElementById("f").onsubmit = async (e) => {
  e.preventDefault();
  const file = document.getElementById("file").files[0];
  const msg = document.getElementById("msg");
  if (!file) return;
  msg.className = ""; msg.textContent = "Uploading…";
  try {
    const res = await fetch("/desk/list", { method: "POST", headers: { "x-list-token": ${JSON.stringify(listToken)} }, body: file });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "That didn't work.");
    msg.textContent = data.message + " Opening the desk…";
    setTimeout(() => location.assign("/desk/"), 2500);
  } catch (err) { msg.className = "err"; msg.textContent = err.message; }
};
</script>`;
  res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY" });
  res.end(page("Contacts · Send desk", body));
}

let replacing = false;
async function takeList(req, res) {
  const reply = (status, data) => {
    res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(JSON.stringify(data));
  };
  // Only this page sends it (a header another site's form can't set).
  if (req.headers["x-list-token"] !== listToken) return reply(403, { error: "Reload the page and try again." });
  if (replacing) return reply(409, { error: "A list is going in already. Wait a moment." });
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 5_000_000) return reply(413, { error: "That file is too big for a contacts list (5 MB at most)." });
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  const header = decodeCsv(bytes).replace(/^﻿/, "").split(/\r?\n/)[0].toLowerCase();
  if (!header.trim()) return reply(400, { error: "That file is empty." });
  replacing = true;
  try {
    const next = `${SHEET}.new`;
    let message;
    // Already a sheet (it has the bot's columns): use it as it is. Otherwise it's a phone export: convert it.
    if (/(^|[,;\t])\s*"?(status|internal name)"?\s*([,;\t]|$)/.test(header)) {
      if (!/(^|[,;\t])\s*"?name"?\s*([,;\t]|$)/.test(header)) return reply(400, { error: 'The sheet needs a "name" column: how the video greets each person.' });
      writeFileSync(next, bytes);
      message = "Your sheet is in.";
    } else {
      const exported = join(OUT, "uploaded-export.csv");
      writeFileSync(exported, bytes);
      const run = spawnSync(process.execPath, ["scripts/import-contacts.mjs", exported, next, "--force"], { encoding: "utf8" });
      rmSync(exported, { force: true });
      if (run.status !== 0) return reply(400, { error: (run.stderr || run.stdout || "That file couldn't be read as contacts.").trim().split("\n")[0] });
      const people = /Wrote (\d+) people/.exec(run.stdout ?? "")?.[1];
      message = `${people ?? "Your"} contacts are in. Check each "name" (how the video greets them) in the desk before you send.`;
    }
    hold = true;
    await stopDesk();
    if (existsSync(SHEET)) {
      mkdirSync(join(OUT, "backups"), { recursive: true });
      copyFileSync(SHEET, join(OUT, "backups", `diwali-contacts-replaced-${new Date().toISOString().replace(/[:.]/g, "-")}.csv`));
    }
    renameSync(next, SHEET);
    deskProblem = "";
    hold = false;
    startDesk();
    reply(200, { ok: true, message });
  } catch (err) {
    hold = false;
    reply(500, { error: String(err?.message ?? err).split("\n")[0] });
  } finally {
    replacing = false;
    rmSync(`${SHEET}.new`, { force: true });
  }
}

/** The people each kept video is for, from the bot's memory. */
function videoOwners() {
  try {
    const state = JSON.parse(readFileSync(join(OUT, "bot-state.json"), "utf8"));
    const owners = {};
    for (const job of Object.values(state.jobs ?? {})) {
      if (!job.id) continue;
      (owners[job.id] ??= []).push({ name: job.name, internal: job.internal, done: job.sentAt ? "sent" : job.outcome || "waiting to send" });
    }
    return owners;
  } catch {
    return {};
  }
}

function filesRoute(req, res, path) {
  const send = (file, name, type) => {
    if (!existsSync(file)) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not there yet.");
      return;
    }
    res.writeHead(200, { "content-type": type, "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store", "x-content-type-options": "nosniff" });
    createReadStream(file).pipe(res);
  };
  if (path === "/desk/files/contacts.csv") return send(SHEET, "diwali-contacts.csv", "text/csv; charset=utf-8");
  if (path === "/desk/files/sent-log.csv") return send(join(OUT, "sent-log.csv"), "sent-log.csv", "text/csv; charset=utf-8");
  const video = /^\/desk\/files\/videos\/([A-Za-z0-9]{12})\.mp4$/.exec(path);
  if (video) return send(join(OUT, "videos", `${video[1]}.mp4`), `new-year-2027-${video[1]}.mp4`, "video/mp4");
  if (path !== "/desk/files" && path !== "/desk/files/") {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found.");
    return;
  }
  const owners = videoOwners();
  let videos = [];
  try {
    videos = readdirSync(join(OUT, "videos")).filter((f) => /^[A-Za-z0-9]{12}\.mp4$/.test(f));
  } catch {}
  const items = videos.map((f) => {
    const id = f.slice(0, 12);
    const who = (owners[id] ?? []).map((o) => `${esc(o.name)}${o.internal ? ` (${esc(o.internal)})` : ""}: ${esc(o.done)}`).join("; ") || "no one now";
    return `<li><a href="/desk/files/videos/${id}.mp4">Video ${id}</a>, for ${who}</li>`;
  });
  const body = `<h1>Files</h1>
<ul>
<li><a href="/desk/files/contacts.csv">Contacts sheet</a>: everyone, with what happened (status, links, when it was sent).</li>
<li><a href="/desk/files/sent-log.csv">Sent log</a>: one line per outcome, with the exact WhatsApp text.</li>
</ul>
<h2 style="font-weight:600;font-size:1.15rem">Videos on this computer</h2>
<p>Made for people without a WhatsApp number, or not on WhatsApp (send them another way), and those still waiting to send.
A video is deleted here once it's sent.</p>
${items.length ? `<ul>${items.join("")}</ul>` : "<p>None right now.</p>"}
<p><a class="btn quiet" href="/desk/">Back to the desk</a></p>`;
  res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY" });
  res.end(page("Files · Send desk", body));
}

// --- the front door ------------------------------------------------------------------------------
const LOCAL_NAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);
function hostName(host) {
  try {
    return new URL(`http://${host}`).hostname;
  } catch {
    return "";
  }
}
const fromThisComputer = (req) => LOCAL_NAMES.has(hostName(req.headers.host ?? ""));
const pageOfThisComputer = (origin) => {
  try {
    return LOCAL_NAMES.has(new URL(origin).hostname);
  } catch {
    return false;
  }
};

function proxy(req, res, port, path, fail, headers = req.headers) {
  if (!path.startsWith("/")) path = "/" + path;
  const upstream = request({ host: "127.0.0.1", port, method: req.method, path, headers }, (reply) => {
    res.writeHead(reply.statusCode ?? 502, reply.headers);
    reply.pipe(res);
  });
  upstream.on("error", () => {
    if (res.headersSent) return res.end();
    if (typeof fail === "function") return fail();
    res.writeHead(502, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: fail }));
  });
  res.on("close", () => {
    if (!res.writableFinished) upstream.destroy();
  });
  req.pipe(upstream);
}

function starting(res, what) {
  res.writeHead(503, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "retry-after": "2" });
  res.end(page(what, `<meta http-equiv="refresh" content="2"><h1>${esc(what)}…</h1><p>This page opens by itself in a moment.</p>`));
}

const front = createServer((req, res) => {
  const url = req.url ?? "/";
  const path = url.split("?")[0];
  if (path === "/sender" || path.startsWith("/sender/")) return proxy(req, res, SENDER_PORT, url.slice("/sender".length), "The sender isn't running.");
  const forDesk = path === "/desk" || path.startsWith("/desk/");
  const forScreen = path === "/screen" || path.startsWith("/screen/");
  if (!forDesk && !forScreen) return proxy(req, res, SITE_PORT, url, "The website isn't ready yet. Try again in a moment.");
  if (!fromThisComputer(req)) {
    res.writeHead(403, { "content-type": "text/plain; charset=utf-8" }).end("Open it as http://localhost:5173 on this computer.");
    return;
  }
  if (path === "/desk" || path === "/screen") {
    res.writeHead(302, { location: `${path}/` }).end();
    return;
  }
  if (forScreen) return proxy(req, res, SCREEN_PORT, url.slice("/screen".length), () => starting(res, "Opening the WhatsApp window"));
  if (path === "/desk/list") return req.method === "POST" ? void takeList(req, res) : listPage(res);
  if (path === "/desk/files" || path.startsWith("/desk/files/")) return filesRoute(req, res, path);
  if (!desk) {
    // A list that's there opens in a moment (the desk is starting, or starting again); otherwise ask for one.
    if (path === "/desk/") return hold || (existsSync(SHEET) && !deskProblem) ? starting(res, "Opening the send desk") : listPage(res);
    res.writeHead(503, { "content-type": "application/json" }).end(JSON.stringify({ error: "The send desk isn't open. Reload the page." }));
    return;
  }
  // The desk answers only to localhost:5300; that's checked above, so it's said here.
  proxy(req, res, DESK_PORT, url.slice("/desk".length), () => starting(res, "Opening the send desk"), { ...req.headers, host: `localhost:${DESK_PORT}` });
});

// The WhatsApp window's live picture is a WebSocket: from a page of this computer only.
const upgraded = new Set();
front.on("upgrade", (req, socket, head) => {
  const path = (req.url ?? "").split("?")[0];
  if (!path.startsWith("/screen/") || !fromThisComputer(req) || !pageOfThisComputer(req.headers.origin ?? "")) {
    socket.destroy();
    return;
  }
  const upstream = connect(SCREEN_PORT, "127.0.0.1", () => {
    let lines = `${req.method} ${req.url.slice("/screen".length)} HTTP/1.1\r\n`;
    for (let i = 0; i < req.rawHeaders.length; i += 2) lines += `${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`;
    upstream.write(lines + "\r\n");
    if (head.length) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  upgraded.add(socket);
  const end = () => {
    upgraded.delete(socket);
    socket.destroy();
    upstream.destroy();
  };
  upstream.on("error", end);
  socket.on("error", end);
  socket.on("close", end);
});
front.listen(PORT, "0.0.0.0");

// --- stopping ----------------------------------------------------------------------------------
function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  clearInterval(poll);
  front.close();
  front.closeAllConnections();
  for (const socket of upgraded) socket.destroy();
  for (const child of children) child.kill("SIGTERM");
  for (const end of screenStops) end();
  // The desk passes Ctrl+C on to the bot, which finishes a WhatsApp send in progress first.
  if (desk) {
    desk.kill("SIGINT");
    setTimeout(() => desk?.kill("SIGKILL"), 50_000).unref();
  }
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop(0));
// Neither the website nor the sender is any use without the other.
for (const child of children) child.on("exit", (code) => stop(code ?? 1));

console.log(`
  Website        http://localhost:${PORT}
  Bulk sender    http://localhost:${PORT}/desk/${existsSync(SHEET) ? "" : "   (upload your contacts there)"}
  Its site       ${BULK_SITE}${upload ? "" : "   (videos stay in /data/bulk-out/videos: no CLOUDFLARE_API_TOKEN)"}
`);
