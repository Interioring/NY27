import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { containRect, type Rect, type RenderMode, type SceneData } from "../greeting/frame.ts";
import type { Film, FilmRenderer } from "../greeting/film.ts";
import { prefersReducedMotion } from "../lib/fonts.ts";
import { midnightFilm } from "../midnight/film.ts";
import { whenWhole } from "../midnight/roomLoader.ts";
import { loadLogo } from "../greeting/logo.ts";
import { filmStyleOf } from "../../shared/filmStyles.ts";

interface Props {
  mode: RenderMode;
  data: SceneData;
  /**
   * Play mode: CSS px reserved at the bottom for actions; the 9:16 frame fits
   * above. When it grows (the actions arrive), the frame eases into its new place.
   */
  reserveBottom?: number;
  /** Stage mode: element whose box the film's centrepiece and the name should occupy. */
  stageRef?: React.RefObject<HTMLElement | null>;
  /** Stage mode: words set beside `stageRef`, which the backdrop's scene keeps out of (the studio's film step on a computer). */
  asideRef?: React.RefObject<HTMLElement | null>;
  /** Stage mode: looks the page may show next (the deck's neighbours), drawn off the page in idle time so they open without a stall. */
  warmLooks?: readonly string[];
  /** Stage mode: keep the film inside `stageRef`'s box and its rounded corners (the maker's card window). */
  clipStage?: boolean;
  /** Stage mode: change this when `stageRef` points at another element (or it moved), to follow it. */
  stageKey?: unknown;
  /** Changing this restarts playback from t = 0. */
  playKey?: number;
  /** Changing this (to non-zero) jumps playback forward to `skipTo` seconds. */
  skipKey?: number;
  skipTo?: number;
  onTime?: (t: number) => void;
  /** The film has all it is drawn with, and its first frame is on the screen (told again on each replay). */
  onReady?: () => void;
  className?: string;
  /** What the frame shows, for screen readers. Leave it out when the canvas is only a backdrop. */
  label?: string;
  /** Which film to play: the site's New Year film unless told otherwise. */
  film?: Film;
}

/** Play mode: the frame is never shorter than this, however much room the actions ask for (CSS px). */
const MIN_FRAME = 160;

const FEATHER =
  "linear-gradient(to right, transparent, #000 9%, #000 91%, transparent), linear-gradient(to bottom, #000 76%, transparent)";

/** Still frames only: reduced motion, or a page frozen at one moment (`?t=8.5`). */
const onStill = () => prefersReducedMotion() || Number(new URLSearchParams(window.location.search).get("t")) > 0;

function clearEasing(canvas: HTMLCanvasElement, backdrop: HTMLCanvasElement | null) {
  canvas.style.transition = "none";
  canvas.style.transform = "";
  for (const prefix of ["", "-webkit-"]) {
    canvas.style.removeProperty(`${prefix}mask-image`);
    canvas.style.removeProperty(`${prefix}mask-composite`);
  }
  if (backdrop) backdrop.style.opacity = "0";
}

/**
 * Full-bleed canvas behind the page: the film's ground (the night sky, or a
 * Diwali floor on old links) extends to every edge while the greeting itself is
 * laid out in its frame.
 */
export function SceneCanvas({ mode, data, reserveBottom = 0, stageRef, asideRef, stageKey, warmLooks, clipStage = false, playKey = 0, skipKey = 0, skipTo = 0, onTime, onReady, className = "", label, film = midnightFilm }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<FilmRenderer | null>(null);
  const startRef = useRef(0);
  const onTimeRef = useRef(onTime);
  const onReadyRef = useRef(onReady);
  const readyRef = useRef(false);
  const lastTRef = useRef(0);
  const dataRef = useRef(data);
  const backdropRef = useRef<HTMLCanvasElement>(null);
  const relayoutRef = useRef<(() => void) | null>(null);
  // The reserve the canvas is actually laid out for; trails `reserveBottom`
  // by the length of the easing when the frame has to make room.
  const [appliedReserve, setAppliedReserve] = useState(reserveBottom);
  onTimeRef.current = onTime;
  onReadyRef.current = onReady;
  dataRef.current = data;

  // Size to the viewport, at up to 2× device pixels.
  useLayoutEffect(() => {
    const canvas = canvasRef.current!;
    // A finished easing hands over to the real layout in the same frame.
    clearEasing(canvas, backdropRef.current);
    const renderer = film.create(canvas, mode);
    rendererRef.current = renderer;
    let raf = 0;
    let laid: number[] = [];
    const layout = (ifMoved = false) => {
      const box = canvas.getBoundingClientRect();
      // Its size as laid out, not as shown: on a phone held up by a long task the easing below can still be scaling it here.
      const own = canvas.offsetWidth ? getComputedStyle(canvas) : null;
      const cssW = (own && parseFloat(own.width)) || window.innerWidth;
      const cssH = (own && parseFloat(own.height)) || window.innerHeight;
      // A page-tall floor stays within a ~3.5 MP budget so phones keep up.
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.5e6 / (cssW * cssH)));
      const W = cssW * dpr;
      const H = cssH * dpr;
      let region: Rect | undefined;
      if (mode === "play") {
        const avail = { w: cssW, h: Math.max(MIN_FRAME, cssH - appliedReserve) };
        const r = containRect(avail.w, avail.h, 9 / 16);
        region = { x: r.x * dpr, y: r.y * dpr, w: r.w * dpr, h: r.h * dpr };
      } else if (stageRef?.current) {
        const b = stageRef.current.getBoundingClientRect();
        region = { x: (b.left - box.left) * dpr, y: (b.top - box.top) * dpr, w: b.width * dpr, h: b.height * dpr };
      }
      const a = asideRef?.current?.getBoundingClientRect();
      const now = [W, H, region?.x, region?.y, region?.w, region?.h, a && a.left - box.left, a && a.top - box.top, a?.width, a?.height].map((v) => v ?? 0);
      // the browser rounds a line of text by 1/64 px: a step along the films is no reason to lay the page out again
      if (ifMoved && now.every((v, i) => Math.abs(v - laid[i]!) < 0.5)) return;
      laid = now;
      renderer.resize(W, H, region);
      if (mode === "stage") {
        const radius = clipStage && stageRef?.current ? parseFloat(getComputedStyle(stageRef.current).borderTopLeftRadius) || 0 : null;
        renderer.clipStage?.(radius === null ? null : radius * dpr);
        renderer.keepClear?.(a && a.width > 0 ? { x: (a.left - box.left) * dpr, y: (a.top - box.top) * dpr, w: a.width * dpr, h: a.height * dpr } : null);
      }
      renderer.setData(dataRef.current);
      // Resizing clears the canvas; repaint the last frame (still frames never tick again).
      if (readyRef.current) renderer.draw(lastTRef.current);
    };
    layout();
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => layout());
    };
    window.addEventListener("resize", onResize);
    // Web fonts, late layout and a page that grows or shrinks (a longer wish, an error) move the stage box and
    // stretch the canvas, which is as tall as the page: lay it out again before that frame is shown. The stage box
    // is often not there yet (the canvas comes first on the page); the `stageKey` effect below brings it in.
    const ro = mode === "stage" && typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => layout(true)) : null;
    const observe = () => {
      if (!ro) return;
      ro.disconnect();
      if (stageRef?.current) ro.observe(stageRef.current);
      if (asideRef?.current) ro.observe(asideRef.current);
      ro.observe(canvas);
    };
    observe();
    relayoutRef.current = () => {
      observe();
      onResize();
    };
    void document.fonts?.ready.then(onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
      cancelAnimationFrame(raf);
      relayoutRef.current = null;
    };
  }, [mode, appliedReserve, stageRef, asideRef, film, clipStage]);

  // The stage box is another element now (or moved without resizing): measure it again.
  useEffect(() => {
    relayoutRef.current?.();
  }, [stageKey]);

  // Making room for the actions: scale and lift the frame onto where the new
  // layout will put it, then lay it out for real. A blurred still of the floor
  // fills the edges the shrinking canvas uncovers meanwhile.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reserveBottom === appliedReserve) return;
    const ease = mode === "play" && reserveBottom > appliedReserve && readyRef.current && !prefersReducedMotion();
    if (!ease) {
      setAppliedReserve(reserveBottom);
      return;
    }
    const box = canvas.getBoundingClientRect();
    const w = box.width || window.innerWidth;
    const h = box.height || window.innerHeight;
    const from = containRect(w, Math.max(MIN_FRAME, h - appliedReserve), 9 / 16);
    const to = containRect(w, Math.max(MIN_FRAME, h - reserveBottom), 9 / 16);
    const k = to.w / from.w;
    const bd = backdropRef.current;
    if (bd) {
      bd.width = Math.max(2, Math.round(canvas.width / 8));
      bd.height = Math.max(2, Math.round(canvas.height / 8));
      bd.getContext("2d")?.drawImage(canvas, 0, 0, bd.width, bd.height);
      bd.style.opacity = "1";
    }
    canvas.style.transformOrigin = "0 0";
    canvas.style.transition = "transform 700ms cubic-bezier(0.16, 1, 0.3, 1)";
    // Feather the edges into the backdrop while the canvas is smaller than the screen.
    for (const prefix of ["", "-webkit-"]) {
      canvas.style.setProperty(`${prefix}mask-image`, FEATHER);
      canvas.style.setProperty(`${prefix}mask-composite`, prefix ? "source-in" : "intersect");
    }
    const raf = requestAnimationFrame(() => {
      canvas.style.transform = `translate(${to.x - k * from.x}px, ${to.y - k * from.y}px) scale(${k})`;
    });
    const done = setTimeout(() => setAppliedReserve(reserveBottom), 720);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(done);
      clearEasing(canvas, bd);
    };
  }, [reserveBottom, appliedReserve, mode]);

  useEffect(() => {
    rendererRef.current?.setData(data);
    // A business's logo picked after the first frame: repaint once it has loaded (a still frame wouldn't).
    const url = data.branding?.logoUrl;
    let alive = true;
    if (url)
      void loadLogo(url).then(() => {
        if (alive && readyRef.current) rendererRef.current?.draw(lastTRef.current);
      });
    return () => {
      alive = false;
    };
  }, [data]);

  // The looks that may come next, one per idle moment once the film on show has settled.
  const warmKey = warmLooks?.join(" ") ?? "";
  useEffect(() => {
    if (mode !== "stage" || !warmKey || prefersReducedMotion()) return;
    const looks = warmKey.split(" ");
    const idle = (fn: () => void) =>
      typeof requestIdleCallback === "function" ? requestIdleCallback(fn, { timeout: 2500 }) : (setTimeout(fn, 300) as unknown as number);
    const cancel = (id: number) => (typeof cancelIdleCallback === "function" ? cancelIdleCallback(id) : clearTimeout(id));
    let id = 0;
    let live = true;
    // one step per idle moment: a look that works in steps (or waits for its chunk) stays first in line
    const next = () => {
      const look = looks[0];
      if (!look || !live) return;
      id = idle(() => {
        const more = readyRef.current ? rendererRef.current?.warm?.(look) : false;
        if (more instanceof Promise) {
          more.then(next, () => {
            looks.shift();
            next();
          });
          return;
        }
        if (!more) looks.shift();
        next();
      });
    };
    // after the hand-over's cross-fade and the still's reveal
    const start = setTimeout(next, 350);
    return () => {
      live = false;
      clearTimeout(start);
      cancel(id);
    };
  }, [warmKey, mode]);

  // Animation loop.
  useEffect(() => {
    let raf = 0;
    let alive = true;
    const reduced = prefersReducedMotion();
    const paint = (t: number) => {
      lastTRef.current = t;
      rendererRef.current?.draw(t);
    };
    startRef.current = performance.now();
    readyRef.current = false;
    let swapTimer: ReturnType<typeof setTimeout> | undefined;

    film.loadFonts(dataRef.current, mode === "stage" ? "stage" : undefined).then(() => {
      if (!alive) return;
      readyRef.current = true;
      rendererRef.current?.setData({ ...dataRef.current });
      startRef.current = performance.now();
      // `?t=8.5` freezes one frame: used for review captures and the OG image.
      const frozen = Number(new URLSearchParams(window.location.search).get("t"));
      if (Number.isFinite(frozen) && frozen > 0) {
        paint(frozen);
        onTimeRef.current?.(frozen);
        onReadyRef.current?.();
        return;
      }
      if (reduced) {
        // Still frames only: the composed greeting, then the sign-off.
        const settle = mode === "stage" ? film.stageSettle : film.stillFrame;
        paint(settle);
        onTimeRef.current?.(settle);
        onReadyRef.current?.();
        if (mode === "play") {
          swapTimer = setTimeout(() => {
            if (!alive) return;
            paint(film.duration);
            onTimeRef.current?.(film.duration);
          }, 4500);
        }
        return;
      }
      // The first frame makes the film's textures (Before & After's take half a second on a laptop):
      // draw it before the clock starts, so the film opens on it instead of jumping past its opening.
      paint(0);
      startRef.current = performance.now();
      let frame = 0;
      let last = startRef.current;
      const tick = (now: number) => {
        if (!alive) return;
        // That first frame reaches the screen only after the next one is asked for, a second later on a
        // slow phone: the clock is held for those two frames, or the film would jump past its opening.
        if (frame < 2) {
          startRef.current += Math.max(0, now - last);
          last = Math.max(last, now);
        }
        const t = Math.max(0, now - startRef.current) / 1000;
        frame++;
        if (frame === 2) onReadyRef.current?.();
        // After the build settles, only the flames move: draw at half rate.
        const settled = mode === "stage" ? t > film.stageSettle : t > film.duration;
        if (!settled || frame % 2 === 0) paint(t);
        onTimeRef.current?.(t);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      if (swapTimer) clearTimeout(swapTimer);
    };
  }, [mode, playKey, film]);

  // Skip: move the clock's origin so the running loop continues from skipTo.
  useEffect(() => {
    if (!skipKey || !readyRef.current) return;
    if (prefersReducedMotion()) {
      rendererRef.current?.draw(film.duration);
      lastTRef.current = film.duration;
      onTimeRef.current?.(film.duration);
      return;
    }
    startRef.current = Math.min(startRef.current, performance.now() - skipTo * 1000);
  }, [skipKey, skipTo, film]);

  // In reduced motion, redraw still frames when text changes, and when a film that was still on its way arrives.
  const style = filmStyleOf(data.look);
  useEffect(() => {
    if (readyRef.current && onStill()) rendererRef.current?.draw(lastTRef.current);
  }, [data, mode]);
  useEffect(() => {
    if (mode !== "stage" || !onStill()) return;
    let alive = true;
    void whenWhole(style, () => alive).then(() => {
      if (alive && readyRef.current) rendererRef.current?.draw(lastTRef.current);
    });
    return () => {
      alive = false;
    };
  }, [style, mode]);

  // Play fills its page, which is one screen and never scrolls; it is laid in that page, not pinned to the
  // window, so the film and the buttons over it can't come apart. Stage sits at the top of a page
  // that scrolls, fading into the page's own unlit floor colour below.
  return (
    <>
      {mode === "play" && (
        <canvas
          ref={backdropRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 opacity-0 [filter:blur(18px)]"
        />
      )}
      <canvas ref={canvasRef} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />
    </>
  );
}
