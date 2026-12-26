import { hasNavigated } from "./router.ts";

/** Whether the page this document opened on has been up long enough to have had an idle moment. */
let settled = false;

/**
 * Whether the page is already up: true for every step taken inside the app, false while the page a
 * visitor opened (or reloaded) is still putting itself together. (The browser's own "load" says too
 * little: a page that is a chunk of its own, as the studio is, only starts to render after it.)
 */
export const pageIsUp = () => settled || hasNavigated();

/**
 * Runs `work` once the page is on the screen and the browser has a moment to itself (Safari has no
 * requestIdleCallback: a short wait stands in). The film's canvases start this way when a page
 * opens on them, so its words and buttons are there, and answer, before any drawing begins.
 * Returns a function that calls it off.
 */
export function whenIdle(work: () => void, timeout = 1200): () => void {
  let cancel: () => void = () => undefined;
  let off = false;
  const run = () => {
    if (off) return;
    settled = true;
    work();
  };
  const ask = () => {
    if (off) return;
    if (typeof requestIdleCallback === "function") {
      const id = requestIdleCallback(run, { timeout });
      cancel = () => cancelIdleCallback(id);
    } else {
      const id = setTimeout(run, 60);
      cancel = () => clearTimeout(id);
    }
  };
  if (settled) ask();
  else void onScreen().then(ask);
  return () => {
    off = true;
    cancel();
  };
}

/** How long to wait to be told that the page is on the screen, where the browser doesn't say. */
const SHOWN_MS = 1500;
let shown: Promise<unknown> | null = null;
/** The page has loaded, and its first words are on the screen. */
function onScreen(): Promise<unknown> {
  const loaded = new Promise<void>((go) => (document.readyState === "complete" ? go() : window.addEventListener("load", () => go(), { once: true })));
  const painted = new Promise<void>((go) => {
    setTimeout(go, SHOWN_MS);
    try {
      new PerformanceObserver((list, watch) => {
        if (!list.getEntriesByName("first-contentful-paint").length) return;
        watch.disconnect();
        go();
      }).observe({ type: "paint", buffered: true });
    } catch {
      // not told here: the wait above
    }
  });
  return (shown ??= Promise.all([loaded, painted]));
}

/**
 * Lets the browser see to everything else that is waiting (a tap, a frame) before the next piece of a longer
 * job. Not an idle callback: with twenty pieces, the pause before each of those added up to most of a second.
 */
export const breather = () =>
  new Promise<void>((go) => {
    const { scheduler } = globalThis as { scheduler?: { postTask?: (work: () => void, options: { priority: "background" }) => Promise<unknown> } };
    if (scheduler?.postTask) void scheduler.postTask(go, { priority: "background" });
    else setTimeout(go, 0);
  });
