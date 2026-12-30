// Makes a greeting's MP4 the way a visitor does: opens /g/<id> in a hidden Chrome
// and presses "Download video". The site's own exporter renders it, so the file is
// identical to what the page gives people (same frames, same music).
//
// Chrome on Linux (the Docker image, docker/full.Dockerfile) has the H.264 encoder but no AAC one,
// so a site from before 30 Dec 2026 (src/export/sound.ts) would make the video silent there. On Linux, when ffmpeg is installed, the page gets a
// stand-in AAC encoder that keeps the site's own score as it is handed over, and ffmpeg puts it into
// the MP4 as AAC afterwards. On a Mac or Windows PC nothing changes: Chrome encodes the AAC itself.
import { existsSync, writeFileSync, renameSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { spawnSync, execFile } from "node:child_process";
import { promisify } from "node:util";
import { chromium } from "playwright-core";

const run = promisify(execFile);

/** Google Chrome (Playwright's Chromium lacks the H.264/AAC encoders): CHROME_PATH, or where it installs on a Mac, Windows or Linux. */
export const CHROME =
  process.env.CHROME_PATH ??
  [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ...[process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA]
      .filter(Boolean)
      .map((dir) => join(dir, "Google", "Chrome", "Application", "chrome.exe")),
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
  ].find((path) => existsSync(path)) ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
/** Only on Linux, and only when ffmpeg is there to finish the job: otherwise the video is silent, as before. */
const MUSIC_BY_FFMPEG = process.platform === "linux" && spawnSync(FFMPEG, ["-version"], { stdio: "ignore" }).status === 0;

// In the page, before the site's code: AudioEncoder as it is, except that where this Chrome can't
// encode AAC it says it can, and keeps the samples it is given instead of encoding them. The site
// then renders its score as usual; the MP4 it makes has an empty sound track, replaced afterwards.
const AAC_STAND_IN = `(() => {
  if (typeof AudioEncoder === "undefined") return;
  const Native = AudioEncoder;
  const isAac = (config) => /^mp4a\\./.test(String(config && config.codec));
  let standIn = false;
  class BotAudioEncoder {
    #init; #native = null; #parts = null; #frames = 0; #rate = 0; #channels = 0; #state = "unconfigured";
    constructor(init) { this.#init = init; }
    static async isConfigSupported(config) {
      const real = await Native.isConfigSupported(config).catch(() => ({ supported: false, config }));
      if (real.supported || !isAac(config)) return real;
      standIn = true;
      return { supported: true, config };
    }
    get state() { return this.#native ? this.#native.state : this.#state; }
    get encodeQueueSize() { return this.#native ? this.#native.encodeQueueSize : 0; }
    configure(config) {
      if (isAac(config) && standIn) {
        this.#parts = []; this.#frames = 0; this.#rate = config.sampleRate; this.#channels = config.numberOfChannels; this.#state = "configured";
        return;
      }
      this.#native = new Native(this.#init);
      this.#native.configure(config);
    }
    encode(data) {
      if (this.#native) return this.#native.encode(data);
      const part = [];
      for (let c = 0; c < this.#channels; c++) {
        const plane = new Float32Array(data.numberOfFrames);
        data.copyTo(plane, { planeIndex: Math.min(c, data.numberOfChannels - 1), format: "f32-planar" });
        part.push(plane);
      }
      this.#parts.push(part);
      this.#frames += data.numberOfFrames;
    }
    async flush() {
      if (this.#native) return this.#native.flush();
      const channels = [];
      for (let c = 0; c < this.#channels; c++) {
        const all = new Float32Array(this.#frames);
        let at = 0;
        for (const part of this.#parts) { all.set(part[c], at); at += part[c].length; }
        channels.push(all);
      }
      window.__botMusic = { sampleRate: this.#rate, channels };
    }
    reset() { if (this.#native) this.#native.reset(); }
    close() { if (this.#native) this.#native.close(); this.#state = "closed"; }
  }
  window.AudioEncoder = BotAudioEncoder;
})();`;

export class VideoMaker {
  constructor(base) {
    this.base = base;
    this.browser = null;
  }

  async make(id, outPath) {
    // Google Chrome, not Playwright's Chromium: it has the H.264 and AAC encoders.
    if (!this.browser?.isConnected()) this.browser = await chromium.launch({ executablePath: CHROME, headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
    const ctx = await this.browser.newContext({ acceptDownloads: true, viewport: { width: 430, height: 900 }, deviceScaleFactor: 1 });
    // Desktop Chrome would offer the share sheet; make "Save video" a plain download.
    await ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, "canShare", { value: () => false, configurable: true }));
    if (MUSIC_BY_FFMPEG) await ctx.addInitScript(AAC_STAND_IN);
    const page = await ctx.newPage();
    try {
      // ?t=14 freezes the last frame, so the actions are there at once.
      await page.goto(`${this.base}/g/${id}?t=14`, { waitUntil: "networkidle", timeout: 60_000 });
      await page.getByRole("button", { name: "Download video" }).click({ timeout: 30_000 });
      const save = page.getByRole("button", { name: "Save video" });
      const failed = page.getByRole("alert");
      await save.or(failed).first().waitFor({ timeout: 180_000 });
      if (await failed.isVisible()) throw new Error((await failed.innerText()).trim());
      // The page only speaks up when there is no music: "Your video is ready, without music."
      // (Until 29 Dec 2026 it said "Video with music." or "Video without music.")
      const withMusic = !(await page.getByText(/without music/i).first().isVisible());
      const [download] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), save.click()]);
      await download.saveAs(outPath);
      // The stand-in kept the score (or the silence the site puts in when its score fails): put it in.
      // Nothing kept means Chrome encoded the AAC itself.
      const music = MUSIC_BY_FFMPEG ? await page.evaluate(takeMusic) : null;
      if (music) await addMusic(outPath, music);
      return { withMusic };
    } finally {
      await ctx.close().catch(() => {});
    }
  }

  async close() {
    await this.browser?.close().catch(() => {});
  }
}

/** In the page: the stand-in's samples as 16-bit stereo PCM, base64. */
function takeMusic() {
  const music = window.__botMusic;
  if (!music) return null;
  window.__botMusic = null;
  const [left, right = left] = music.channels;
  const pcm = new Int16Array(left.length * 2);
  const to16 = (x) => Math.max(-32768, Math.min(32767, Math.round(x * 32767)));
  for (let i = 0; i < left.length; i++) {
    pcm[2 * i] = to16(left[i]);
    pcm[2 * i + 1] = to16(right[i]);
  }
  const bytes = new Uint8Array(pcm.buffer);
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return { sampleRate: music.sampleRate, pcm: btoa(text) };
}

/** Replaces the MP4's empty sound track with the score, as AAC at the site's own 128 kbps. */
async function addMusic(mp4, { sampleRate, pcm }) {
  const raw = `${mp4}.pcm`;
  const out = `${mp4}.music.mp4`;
  writeFileSync(raw, Buffer.from(pcm, "base64"));
  try {
    await run(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", "-i", mp4, "-f", "s16le", "-ar", String(sampleRate), "-ac", "2", "-i", raw,
      "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", out], { timeout: 120_000 });
    renameSync(out, mp4);
  } catch (err) {
    throw new Error(`Couldn't add the music to the video (ffmpeg: ${String(err?.stderr || err?.message || err).trim().split("\n")[0]})`);
  } finally {
    for (const f of [raw, out]) {
      try {
        unlinkSync(f);
      } catch {}
    }
  }
}
