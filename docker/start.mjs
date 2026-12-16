// Starts the full-app image: the database's tables, then the website and the sender.
// A stop is passed to both, so the sender unlinks any WhatsApp before it goes.
import { spawn, spawnSync } from "node:child_process";

const wrangler = "node_modules/wrangler/bin/wrangler.js";
const migrate = spawnSync(process.execPath, [wrangler, "d1", "migrations", "apply", "diwali2026", "--local"], { stdio: "inherit" });
if (migrate.status !== 0) process.exit(migrate.status ?? 1);

const children = [
  spawn(process.execPath, ["sender/server.ts"], { stdio: "inherit" }),
  spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "0.0.0.0", "--port", "5173", "--strictPort"], { stdio: "inherit" }),
];

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) child.kill("SIGTERM");
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop(0));
// Neither is any use without the other.
for (const child of children) child.on("exit", (code) => stop(code ?? 1));

console.log("Open http://localhost:5173");
