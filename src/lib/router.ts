import { useEffect, useState } from "react";

/**
 * Where the app is served from: "" at a site's root, "/NY27" on GitHub Pages (Vite's `base`,
 * set by scripts/pages-build.mjs). The app's own paths ("/", "/business", "/g/<id>") leave it out;
 * the address bar and links put it in.
 */
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

/** An app path as the address bar shows it. */
export function href(path: string): string {
  return BASE + path;
}

/** An app path as a full link, for sharing. */
export function siteUrl(path: string): string {
  return window.location.origin + BASE + path;
}

/** The app path of the page open now. */
export function currentPath(): string {
  const p = window.location.pathname;
  if (!BASE) return p;
  return p === BASE || p.startsWith(BASE + "/") ? p.slice(BASE.length) || "/" : p;
}

/** Whether the app has moved to another page since this document loaded. */
let navigated = false;
export const hasNavigated = () => navigated;
let homeSlipped = false;

/**
 * For a page someone opened straight from a link (the business studio, 21 Dec 2026, the user's
 * request): puts the maker at "/" underneath it in the history, once, so the browser's or phone's
 * Back lands on the maker instead of leaving the site. Does nothing after any move inside the app,
 * on a reload (the entry already has its state) or the second time.
 */
export function slipHomeUnder() {
  if (navigated || homeSlipped || window.history.state !== null) return;
  // Came from a page of this site (a plain link, a new load): Back already leads there.
  if (document.referrer && new URL(document.referrer).origin === window.location.origin) return;
  homeSlipped = true;
  const here = window.location.pathname + window.location.search + window.location.hash;
  window.history.replaceState(null, "", href("/"));
  window.history.pushState(null, "", here);
}

export function navigate(path: string, state?: unknown) {
  navigated = true;
  window.history.pushState(state ?? null, "", href(path));
  window.dispatchEvent(new PopStateEvent("popstate", { state: state ?? null }));
  window.scrollTo(0, 0);
}

export function usePath(): string {
  const [path, setPath] = useState(currentPath);
  useEffect(() => {
    const onPop = () => setPath(currentPath());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return path;
}
