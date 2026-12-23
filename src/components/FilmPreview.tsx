import { useEffect, useRef, useState } from "react";
import type { SceneData } from "../greeting/frame.ts";
import type { Film, FilmRenderer } from "../greeting/film.ts";
import { loadLogo } from "../greeting/logo.ts";
import { prefersReducedMotion } from "../lib/fonts.ts";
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

/**
 * A small, silent player for the film in its own 9:16 box: the business studio's
 * style picker. It plays the whole film and loops, restarts from the top when
 * `playKey` changes, and pauses while it is off screen. With reduced motion it
 * shows the composed greeting as a still. `onLoop` is told each time it starts
 * again from the top on its own, so a score playing alongside can start again too.
 * While a film is still on its way (one made of pictures brings about 1 MB) its still stands
 * in the frame, over its own sky, and the film starts by itself once it is here.
 */
export function FilmPreview({
  data,
  film = midnightFilm,
  playKey = 0,
  label,
  className = "",
  onLoop,
}: {
  data: SceneData;
  film?: Film;
  playKey?: number;
  label: string;
  className?: string;
  onLoop?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<FilmRenderer | null>(null);
  const dataRef = useRef(data);
  const lastTRef = useRef(0);
  const onLoopRef = useRef(onLoop);
  dataRef.current = data;
  onLoopRef.current = onLoop;
  /** The film being waited for; it stays while the still fades. */
  const [wait, setWait] = useState<{ style: FilmStyleId; on: boolean } | null>(null);

  // the renderer, sized to the canvas's box at up to 2× device pixels
  useEffect(() => {
    const canvas = canvasRef.current!;
    const renderer = film.create(canvas, "play");
    rendererRef.current = renderer;
    const layout = () => {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.resize(Math.max(2, box.width * dpr), Math.max(2, box.height * dpr));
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
  }, [film]);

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
      clearTimeout(slow);
      rendererRef.current?.setData({ ...dataRef.current });
      // the first frame is drawn before the still gives way to it
      paint(prefersReducedMotion() ? film.stillFrame : 0);
      setWait((w) => w && { ...w, on: false });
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
  }, [film, playKey]);

  return (
    <>
      <canvas ref={canvasRef} role="img" aria-label={label} className={`block h-full w-full ${className}`} />
      <div className={`film-wait ${wait?.on ? "is-on" : ""}`} style={wait ? { background: filmSky(wait.style) } : undefined}>
        {/* the numbers film has no still: its sky alone */}
        {wait && wait.style !== NUMBERS_STYLE && <img key={wait.style} src={still(wait.style)} alt="" draggable={false} onLoad={(e) => e.currentTarget.classList.add("is-in")} />}
        {wait?.on && <p role="status">Opening the film…</p>}
      </div>
    </>
  );
}
