import { useEffect, useRef, useState } from "react";
import type { SceneData } from "../greeting/frame.ts";
import type { Film, FilmRenderer } from "../greeting/film.ts";
import { loadLogo } from "../greeting/logo.ts";
import { prefersReducedMotion } from "../lib/fonts.ts";
import { breather, pageIsUp, whenIdle } from "../lib/idle.ts";
import { filmSky } from "../lib/pageTheme.ts";
import { midnightFilm } from "../midnight/film.ts";
import { awaitsPictures } from "../midnight/roomLoader.ts";
import { NUMBERS_STYLE, filmStyleOf, type FilmStyleId } from "../../shared/filmStyles.ts";
import { still } from "./FilmPicker.tsx";

/** How long the last frame holds before the film plays again. */
const HOLD = 1.4;
/** A film made of pictures is fetched once the visitor has stayed on it this long, so stepping past it costs nothing. */
const STAY_MS = 180;
/** How long the last film keeps the frame while the next one is fetched; past it the next one's still stands in. */
const PATIENCE_MS = 250;
/** A page that has just opened shows the film's own sky in the frame, and its still only if the film takes longer than this. */
const OPENING_MS = 700;

/**
 * A small, silent player for the film in its own 9:16 box: the business studio's
 * style picker. It plays the whole film and loops, restarts from the top when
 * `playKey` changes, and pauses while it is off screen. With reduced motion it
 * shows the composed greeting as a still. `onLoop` is told each time it starts
 * again from the top on its own, so a score playing alongside can start again too.
 * While a film is still on its way (one made of pictures brings about 1 MB) its still stands
 * in the frame, over its own sky, and the film starts by itself once it is here. On a page that has just
 * opened, drawing begins once the page is up, so it never holds up the words and buttons.
 */
export function FilmPreview({
  data,
  film = midnightFilm,
  playKey = 0,
  label,
  className = "",
  onLoop,
  onReady,
}: {
  data: SceneData;
  film?: Film;
  playKey?: number;
  label: string;
  className?: string;
  onLoop?: () => void;
  /** The film's first frame is drawn. */
  onReady?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<FilmRenderer | null>(null);
  const dataRef = useRef(data);
  const lastTRef = useRef(0);
  const onLoopRef = useRef(onLoop);
  const onReadyRef = useRef(onReady);
  dataRef.current = data;
  onLoopRef.current = onLoop;
  onReadyRef.current = onReady;
  /** Whether drawing may begin: at once on a step taken inside the app, or once the page that opened on this film has loaded. */
  const [started, setStarted] = useState(pageIsUp);
  /** The page has only just opened, and the film hasn't drawn yet: its first frame is made a piece at a time. */
  const openingRef = useRef(!started);
  /** The film being waited for; it stays while the still fades. `opening`: the page itself is still loading, which needs no words. */
  const [wait, setWait] = useState<{ style: FilmStyleId; on: boolean; opening?: boolean } | null>(() =>
    started ? null : { style: filmStyleOf(data.look), on: true, opening: true },
  );
  // A page that has just opened: what the film is drawn with is fetched, and painted a piece at a time, before
  // there is anything to draw it on. Then it is all laid out once, and starts.
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (started) return;
    let alive = true;
    let slow: ReturnType<typeof setTimeout> | undefined;
    const cancel = whenIdle(async () => {
      slow = setTimeout(() => setLate(true), OPENING_MS);
      await film.loadFonts(dataRef.current);
      await breather();
      while (alive && film.prepare?.(dataRef.current)) await breather();
      if (alive) setStarted(true);
    });
    return () => {
      alive = false;
      clearTimeout(slow);
      cancel();
    };
  }, [film, started]);

  // the renderer, sized to the canvas's box at up to 2× device pixels
  useEffect(() => {
    if (!started) return;
    const canvas = canvasRef.current!;
    const renderer = film.create(canvas, "play");
    rendererRef.current = renderer;
    let laid = "";
    const layout = () => {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      // the observer below tells of the size it starts with, too: laid out already
      const size = `${box.width * dpr} ${box.height * dpr}`;
      if (size === laid) return;
      laid = size;
      renderer.resize(Math.max(2, box.width * dpr), Math.max(2, box.height * dpr));
      if (openingRef.current) return;
      renderer.setData(dataRef.current);
      renderer.draw(lastTRef.current);
    };
    layout();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(layout) : null;
    ro?.observe(canvas);
    return () => {
      ro?.disconnect();
      rendererRef.current = null;
    };
  }, [film, started]);

  // new words or a new style: the next frame draws them (a still frame is redrawn now, and once a logo arrives)
  useEffect(() => {
    rendererRef.current?.setData(data);
    if (!prefersReducedMotion()) return;
    rendererRef.current?.draw(lastTRef.current);
    let alive = true;
    const url = data.branding?.logoUrl;
    if (url)
      void loadLogo(url).then(() => {
        if (alive) rendererRef.current?.draw(lastTRef.current);
      });
    return () => {
      alive = false;
    };
  }, [data]);

  // the loop
  useEffect(() => {
    const canvas = canvasRef.current!;
    const style = filmStyleOf(dataRef.current.look);
    if (!started) {
      // stepped on to another film before the page was up: its still
      setWait((w) => (w?.style === style ? w : { style, on: true, opening: true }));
      return;
    }
    let raf = 0;
    let alive = true;
    let visible = true;
    let start = performance.now();
    let held = 2; // the clock waits until the first frame is on the screen (as in SceneCanvas)
    let cycle = 0;
    const paint = (t: number) => {
      lastTRef.current = t;
      rendererRef.current?.draw(t);
    };
    const tick = (now: number) => {
      if (!alive || !visible) return;
      if (held > 0) {
        held--;
        start = now;
      }
      const elapsed = (now - start) / 1000;
      const round = Math.floor(elapsed / (film.duration + HOLD));
      if (round > cycle) {
        cycle = round;
        onLoopRef.current?.();
        // it played without its pictures: ask for them again
        if (awaitsPictures(style)) void film.loadFonts(dataRef.current);
      }
      paint(Math.min(elapsed % (film.duration + HOLD), film.duration));
      raf = requestAnimationFrame(tick);
    };
    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            cancelAnimationFrame(raf);
            if (visible && alive) raf = requestAnimationFrame(tick);
          })
        : null;
    const slow = setTimeout(() => setWait({ style, on: true }), PATIENCE_MS);
    const open = async () => {
      if (awaitsPictures(style)) await new Promise((stayed) => setTimeout(stayed, STAY_MS));
      if (!alive) return;
      await film.loadFonts(dataRef.current);
      if (!alive) return;
      if (openingRef.current) {
        const renderer = rendererRef.current!;
        const setData = () => renderer.setData({ ...dataRef.current });
        for (const step of renderer.opening?.({ ...dataRef.current }) ?? [setData]) {
          await breather();
          if (!alive) return;
          step();
        }
        await breather();
        if (!alive) return;
        openingRef.current = false;
      } else rendererRef.current?.setData({ ...dataRef.current });
      clearTimeout(slow);
      // the first frame is drawn before the still gives way to it
      paint(prefersReducedMotion() ? film.stillFrame : 0);
      setWait((w) => w && { ...w, on: false });
      onReadyRef.current?.();
      if (prefersReducedMotion()) return;
      start = performance.now();
      if (io) io.observe(canvas);
      else raf = requestAnimationFrame(tick);
    };
    void open();
    return () => {
      alive = false;
      clearTimeout(slow);
      cancelAnimationFrame(raf);
      io?.disconnect();
    };
  }, [film, playKey, started]);

  return (
    <>
      <canvas ref={canvasRef} role="img" aria-label={label} className={`block h-full w-full ${className}`} />
      <div className={`film-wait ${wait?.on ? "is-on" : ""}`} style={wait ? { background: filmSky(wait.style) } : undefined}>
        {/* the numbers film has no still: its sky alone */}
        {wait && (!wait.opening || late) && wait.style !== NUMBERS_STYLE && <img key={wait.style} src={still(wait.style)} alt="" draggable={false} onLoad={(e) => e.currentTarget.classList.add("is-in")} />}
        {wait?.on && (!wait.opening || awaitsPictures(wait.style)) && <p role="status">Opening the film…</p>}
      </div>
    </>
  );
}
