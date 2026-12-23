import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { pageTheme } from "../lib/pageTheme.ts";
import { href } from "../lib/router.ts";
import { awaitsPictures, isWhole, whenWhole } from "../midnight/roomLoader.ts";
import { FILMS, FILM_GROUP_NAMES, type FilmStyleId } from "../../shared/filmStyles.ts";

/** A round Previous / Next button for stepping through the films. */
export function StyleArrow({ dir, label, onClick }: { dir: -1 | 1; label: string; onClick: () => void }) {
  const Icon = dir < 0 ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="star-ring grid size-12 shrink-0 place-items-center rounded-full bg-night-950/50 text-ink backdrop-blur-[2px] transition-[transform,color,background-color] duration-300 ease-[var(--ease-spring)] hover:scale-[1.06] hover:bg-night-900/60 hover:text-starlight active:scale-95"
    >
      <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}

/** How long a step along the deck takes (the still covers the window until then). */
const SLIDE_MS = 340;
/**
 * How soon after a tap the page takes the new film and its colours (the user's request, 21 Dec
 * 2026: a switch should land "in milliseconds", not after the slide): just long enough that a
 * quick run of taps builds only the film it stops on. The slide runs on the compositor, so the
 * canvas building the film under the still doesn't stutter it.
 */
const ARRIVE_MS = 70;
/** The film the maker opens on builds in the window for its first three seconds; past them it rests on the frame its still shows. */
const BUILD_MS = 3200;
/** Cards kept either side: ±1 can be tapped, ±2 shows as the deck's edge behind it, ±3 waits hidden so it can slide in. */
const RANGE = 3;
/**
 * The deck is fanned (the user's request, 21 Dec 2026: the side cards were cut off at the column's
 * edges): each side card sits partly behind the live one, PEEK of its width showing, so the whole
 * card, corners and all, stays inside the deck. Sizes against the live card, by distance.
 */
const SIDE_K = [1, 0.84, 0.74, 0.66] as const;
const PEEK = 0.45;
const OPACITY = [0, 0.62, 0.28, 0] as const;

/** Where a card's centre sits, in card widths from the middle. */
function slotX(o: number): number {
  if (!o) return 0;
  const a = Math.min(Math.abs(o), 3);
  const near = 0.5 + PEEK * SIDE_K[1] - SIDE_K[1] / 2;
  return Math.sign(o) * (near + (a - 1) * 0.06);
}

/**
 * How much of a side card lies under the live window, as a share of its own width. The window is a
 * see-through hole onto the page's canvas, so that part is cut away (clip-path), or the still would
 * cover the live film.
 */
function hiddenShare(o: number): number {
  if (!o) return 1;
  const k = SIDE_K[Math.min(Math.abs(o), 3)];
  return Math.min(1, Math.max(0, (0.5 + k / 2 - Math.abs(slotX(o))) / k));
}
/** A clip-path inset for one side: the share cut away, or room for the focus ring on an uncut side. */
const cut = (share: number) => (share > 0 ? `${(share * 100).toFixed(2)}%` : "-10px");

/** A film's still: the frame it rests on in the maker's window (scripts/film-stills.mjs). */
export const still = (id: FilmStyleId) => href(`/films/${id}.jpg`);
/** Two frames: the canvas has drawn what arrived, and the screen has shown it. */
const twoFrames = () => new Promise<void>((go) => requestAnimationFrame(() => requestAnimationFrame(() => go())));
const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The maker's stage and its film picker (the user's request, 15 Dec 2026: every film in the
 * final app), drawn as a deck of cards (21 Dec 2026, after a reference: the chosen film in the
 * middle, the films either side peeking in from the edges; then made slimmer and smooth the same
 * day: no bronze frame or ticket notches, and the whole deck moves as one strip).
 *
 * The middle card's picture is the live film: the page's canvas draws it inside the `stageRef`
 * box, which never moves. A step slides every card one place along on the compositor (transform
 * and opacity only, so a busy main thread can't stutter it), and the stills of the old and new film
 * slide through the middle window. The page takes the new film and its colours ~70 ms after the
 * tap (`onArrive`; the user's request, 21 Dec 2026: a switch in milliseconds), while the still
 * covers the window; when the 340 ms slide lands, the still fades away to the live film behind it,
 * which rests on the same frame the still was captured from (`scripts/film-stills.mjs`). A film that
 * isn't here yet (one made of pictures brings about 1 MB) keeps its still in the window until it is.
 * Tap a side card, swipe, or use the arrow keys. The film shown is the one used: there is no
 * separate "Use this film" button (the user found it a waste, 21 Dec 2026).
 */
export function FilmStage({
  stageRef,
  film,
  onChange,
  onArrive,
}: {
  stageRef: React.RefObject<HTMLDivElement | null>;
  film: FilmStyleId;
  onChange: (id: FilmStyleId) => void;
  /** The deck has landed on this film: the page takes it, and its colours, now. */
  onArrive: (id: FilmStyleId) => void;
}) {
  const at = Math.max(0, FILMS.findIndex((f) => f.id === film));
  const shown = FILMS[at];
  const near = (by: number) => FILMS[(((at + by) % FILMS.length) + FILMS.length) % FILMS.length];

  // The step under way: which film slides out of the window, and which way. A maker that opens on a film
  // made of pictures (such a greeting being edited) starts with that film's still in the window, standing (dir 0).
  const [slide, setSlide] = useState<{ seq: number; from: FilmStyleId; dir: 1 | 0 | -1 } | null>(() => (awaitsPictures(film) ? { seq: 0, from: film, dir: 0 } : null));
  const [revealed, setRevealed] = useState(!slide);
  const timers = useRef<{ arrive?: ReturnType<typeof setTimeout>; reveal?: ReturnType<typeof setTimeout> }>({});
  const arriveRef = useRef(onArrive);
  arriveRef.current = onArrive;
  const landing = useRef(0);
  const clearTimers = () => {
    landing.current++;
    clearTimeout(timers.current.arrive);
    clearTimeout(timers.current.reveal);
  };

  /** The still gives way to the live film after `ms`, or once the film has come and been drawn, whichever is later. */
  const land = (id: FilmStyleId, ms: number) => {
    const n = ++landing.current;
    const here = () => landing.current === n;
    const slid = new Promise<void>((go) => (timers.current.reveal = setTimeout(go, ms)));
    const drawn = isWhole(id) ? null : whenWhole(id, here).then(twoFrames);
    void Promise.all([slid, drawn]).then(() => here() && setRevealed(true));
  };
  useEffect(() => {
    if (slide) land(film, BUILD_MS);
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (by: 1 | -1) => {
    const next = near(by).id;
    clearTimers();
    // A focused side card slides into the middle, where it is hidden: keep focus on the side it was on.
    const held = document.activeElement instanceof HTMLElement && document.activeElement.classList.contains("deck-card");
    if (held)
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>(`.deck-card.is-near[data-side="${by > 0 ? "right" : "left"}"]`)?.focus({ preventScroll: true }),
      );
    setSlide((s) => ({ seq: (s?.seq ?? 0) + 1, from: shown.id, dir: by }));
    setRevealed(false);
    onChange(next);
    // The page takes the new film almost at once (only the film a quick run of taps stops on is
    // fetched and built); the still covers the window while the cards slide, then gives way to the
    // live film, which has had the slide's length to draw.
    const at = reducedMotion() ? 0 : ARRIVE_MS;
    timers.current.arrive = setTimeout(() => {
      void arriveRef.current(next);
      land(next, at && SLIDE_MS - at);
    }, at);
  };

  // A swipe across the deck (a short one, mostly sideways) moves one film.
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const s0 = swipe.current;
    swipe.current = null;
    if (!s0) return;
    const dx = e.clientX - s0.x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - s0.y) * 1.3) go(dx < 0 ? 1 : -1);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
    else return;
    e.preventDefault();
  };

  const cards: { film: (typeof FILMS)[number]; o: number }[] = [];
  for (let o = -RANGE; o <= RANGE; o++) cards.push({ film: near(o), o });

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Choose a film"
      className="film-deck"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (swipe.current = null)}
      onKeyDown={onKeyDown}
    >
      <div className="deck-stage">
        {/* Keyed by film, so a step moves the same elements one place along instead of making new ones. */}
        {cards.map(({ film: f, o }) => {
          const live = Math.abs(o) === 1;
          return (
            <button
              key={f.id}
              type="button"
              tabIndex={live ? 0 : -1}
              aria-hidden={live ? undefined : true}
              aria-label={live ? `${o < 0 ? "Previous" : "Next"} film: ${f.name}` : undefined}
              onClick={live ? () => go(o < 0 ? -1 : 1) : undefined}
              data-side={o < 0 ? "left" : "right"}
              className={`deck-card ${live ? "is-near" : ""}`}
              style={{ ...pageTheme(f.id), "--x": slotX(o), "--k": SIDE_K[Math.min(Math.abs(o), 3)], zIndex: -Math.abs(o), "--a": OPACITY[Math.abs(o)], "--cl": cut(o > 0 ? hiddenShare(o) : o ? 0 : 0.5), "--cr": cut(o < 0 ? hiddenShare(o) : o ? 0 : 0.5) } as React.CSSProperties}
            >
              <img src={still(f.id)} alt="" draggable={false} decoding="async" />
              <span aria-hidden="true" className="deck-peek">
                {o < 0 ? <ChevronLeft className="size-5" strokeWidth={2.2} /> : <ChevronRight className="size-5" strokeWidth={2.2} />}
              </span>
            </button>
          );
        })}

        {/* The live film's window: the canvas draws the film in this box; a step's stills slide through it. */}
        <div ref={stageRef} aria-hidden="true" className="deck-window">
          {slide && (
            <div key={slide.seq} className={`deck-slide ${revealed ? "is-revealed" : ""}`} style={{ "--d": slide.dir } as React.CSSProperties}>
              {slide.dir !== 0 && <img src={still(slide.from)} alt="" draggable={false} className="deck-still is-out" />}
              <img src={still(shown.id)} alt="" draggable={false} className="deck-still is-in" />
            </div>
          )}
        </div>
      </div>

      <div className="deck-caption">
        <div aria-live="polite" key={shown.id} className="film-title-in">
          <p className="deck-name">{shown.name}</p>
          <p className="deck-kicker">
            {FILM_GROUP_NAMES[shown.group]} <span aria-hidden="true">·</span> {at + 1} of {FILMS.length}
          </p>
          <p className="deck-line">{shown.line}</p>
        </div>
      </div>
    </section>
  );
}
