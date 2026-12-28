import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Briefcase, ChevronRight, ImagePlus, RefreshCw, PencilLine } from "lucide-react";
import { LIMITS, WISH_STYLES, cleanText, type WishStyle } from "../../shared/greeting.ts";
import { FILMS, PERSONAL_STYLE, filmEntry, filmStyleLook, offeredFilm, type FilmStyleId } from "../../shared/filmStyles.ts";
import { CURATED_WISHES } from "../../shared/wishes.ts";
import { FilmStage } from "../components/FilmPicker.tsx";
import { SceneCanvas } from "../components/SceneCanvas.tsx";
import { mayWarm } from "../midnight/roomLoader.ts";
import { Button, MakerMark, StepNumber } from "../components/ui.tsx";
import { createGreeting } from "../lib/api.ts";
import { recordVisit, track } from "../lib/analytics.ts";
import { href, navigate } from "../lib/router.ts";
import { BUSINESS_PATH, NUMBERS_PATH } from "../lib/business.ts";
import { pageTheme } from "../lib/pageTheme.ts";
import { usePageChrome } from "../lib/usePageChrome.ts";
import { randomSeed } from "../greeting/random.ts";
import { rememberMine } from "../lib/mine.ts";
import type { MakerDraft } from "../lib/occasion.ts";
import { midnightFilm } from "../midnight/film.ts";

const DRAFT_KEY = "newyear2027:midnight-draft";
// The sender's name outlives the occasion: the same person, the same sign-off.
const SENDER_KEY = "diwali2026:sender";

type Draft = MakerDraft;

function loadDraft(): Draft {
  let sender = "";
  try {
    sender = localStorage.getItem(SENDER_KEY) ?? "";
  } catch {
    // storage unavailable
  }
  const fallback: Draft = { name: "", sender, message: CURATED_WISHES.warm[0], style: "warm", seed: randomSeed(), edited: false, film: PERSONAL_STYLE };
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY) ?? sessionStorage.getItem("newyear2027:draft");
    const fromNav = (history.state as { draft?: Draft } | null)?.draft;
    const d = fromNav ?? (raw ? (JSON.parse(raw) as Draft) : null);
    // a draft from before the films could be chosen has none: it opens on the Drawing Set; one in a
    // retired film opens on the film in its place
    if (d && typeof d.name === "string" && typeof d.message === "string" && WISH_STYLES.includes(d.style)) return { ...fallback, ...d, film: offeredFilm(d.film, PERSONAL_STYLE) };
  } catch {
    // ignore unreadable drafts
  }
  return fallback;
}

const SHORT_STYLE: Record<WishStyle, string> = {
  warm: "Warm",
  cheerful: "Joyful",
  family: "Family",
  playful: "Hopeful",
};

/** The maker: a name, a wish and a signature become a New Year 2027 film. */
export function Create() {
  const [draft, setDraft] = useState<Draft>(loadDraft);
  const [wishIndex, setWishIndex] = useState(() => Math.max(0, CURATED_WISHES[draft.style].indexOf(draft.message)));
  const [nameError, setNameError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const stageRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const wishRef = useRef<HTMLTextAreaElement>(null);
  const senderRef = useRef<HTMLInputElement>(null);
  // Made with "Make one for someone else": this greeting may skip to the send actions.
  const repeatRef = useRef(Boolean((history.state as { another?: boolean } | null)?.another));
  const startedRef = useRef(false);

  useEffect(() => {
    // A recipient making their own was counted by the button that brought them here (GreetingPage).
    track("landing_view", { once: true });
    recordVisit("home");
  }, []);

  useEffect(() => {
    document.title = "Ring in 2027 · A New Year greeting film by Interioring";
  }, []);

  // Arriving from "Make one for someone else": the wish is kept, so go straight to the name.
  useEffect(() => {
    if ((history.state as { another?: boolean } | null)?.another) nameRef.current?.focus();
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // storage may be unavailable; the draft still lives in memory
    }
  }, [draft]);

  // The wish box fits its text, so the starlight edge sits right under the last line.
  useLayoutEffect(() => {
    const fit = () => {
      const el = wishRef.current;
      if (!el) return;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [draft.message]);

  const film = filmEntry(draft.film ?? PERSONAL_STYLE);
  // The film the canvas draws, and the colours the page wears: they follow the picker ~70 ms after
  // a tap (FilmStage's onArrive; the user's request, 21 Dec 2026: a switch should land in
  // milliseconds), while the deck's stills still cover the window. Only the film a quick run of
  // taps stops on is built, and its neighbours are made ready ahead (warmLooks).
  const [stageFilm, setStageFilm] = useState<FilmStyleId>(film.id);
  const [stepping, setStepping] = useState(false);
  usePageChrome(stageFilm);
  const arrive = (id: FilmStyleId) => {
    // The colours change at once (`film-fade` turns the token transitions off for the swap, so
    // the page is restyled once, not on every frame); the canvas's own sky and backdrop crossfade.
    // A view transition here froze a snapshot of the old page over the sliding cards for 0.55 s.
    const root = document.documentElement;
    root.classList.add("film-fade");
    flushSync(() => {
      setStageFilm(id);
      setStepping(true);
    });
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("film-fade")));
  };
  // the films either side of the one on show, made ready off the page while the deck rests (one made
  // of pictures, about 1 MB, only once the visitor has stepped along the films: `mayWarm`)
  const warmLooks = useMemo(() => {
    const at = FILMS.findIndex((f) => f.id === stageFilm);
    return [1, -1].map((by) => FILMS[(at + by + FILMS.length) % FILMS.length].id).filter((id) => mayWarm(id, stepping)).map(filmStyleLook);
  }, [stageFilm, stepping]);
  const sceneData = useMemo(
    () => ({ recipientName: cleanText(draft.name, LIMITS.nameMax), message: draft.message, seed: draft.seed, look: filmStyleLook(stageFilm) }),
    [draft.name, draft.message, draft.seed, stageFilm],
  );
  const senderLeft = LIMITS.senderMax - draft.sender.length;

  const update = (patch: Partial<Draft>) => {
    if (!startedRef.current) {
      startedRef.current = true;
      track("create_start", { once: true });
    }
    setDraft((d) => ({ ...d, ...patch }));
  };

  // The first film builds on the stage; another one arrives at rest, on the frame its card's
  // still shows, so the still gives way to it without a jump.
  const chooseFilm = (id: FilmStyleId) => {
    if (id !== film.id) update({ film: id });
  };

  // A typed wish set aside by "Another wish" or a style change, so it can come back.
  const [setAside, setSetAside] = useState<string | null>(null);
  const keepTyped = () => {
    if (draft.edited && draft.message.trim()) setSetAside(draft.message);
  };

  const chooseStyle = (style: WishStyle) => {
    keepTyped();
    setWishIndex(0);
    update({ style, message: CURATED_WISHES[style][0], edited: false });
  };

  const restoreWish = () => {
    if (setAside === null) return;
    update({ message: setAside, edited: true });
    setSetAside(null);
  };

  // Arrow keys move through the styles, as in any radio group.
  const onStyleKey = (e: React.KeyboardEvent, style: WishStyle) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = WISH_STYLES.indexOf(style);
    const next = WISH_STYLES[(i + step + WISH_STYLES.length) % WISH_STYLES.length];
    chooseStyle(next);
    requestAnimationFrame(() => document.getElementById(`style-${next}`)?.focus());
  };

  // The step being worked on carries the lit numeral; before anything is
  // focused, that's the one required step while it's empty.
  const [focusStep, setFocusStep] = useState<number | null>(null);
  const stepProps = (n: number) => ({
    onFocus: () => setFocusStep(n),
    onBlur: (e: React.FocusEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusStep(null);
    },
  });
  const stepActive = (n: number) => focusStep === n || (n === 1 && focusStep === null && !draft.name);

  const anotherWish = () => {
    keepTyped();
    const wishes = CURATED_WISHES[draft.style];
    const next = (wishIndex + 1) % wishes.length;
    setWishIndex(next);
    update({ message: wishes[next], edited: false });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = cleanText(draft.name, LIMITS.nameMax);
    if (!name) {
      setNameError("Add their name to launch the celebration.");
      nameRef.current?.focus();
      return;
    }
    const message = cleanText(draft.message, LIMITS.messageMax) || CURATED_WISHES[draft.style][0];
    const senderName = cleanText(draft.sender, LIMITS.senderMax);
    // One sent as it came (Edit, "Make another") was never typed in, but it was started all the same.
    track("create_start", { once: true });
    setSaving(true);
    setSaveError("");
    try {
      try {
        localStorage.setItem(SENDER_KEY, senderName);
      } catch {
        // storage unavailable
      }
      const greeting = await createGreeting({
        recipientName: name,
        message,
        style: draft.style,
        seed: draft.seed,
        occasion: "newyear",
        look: filmStyleLook(film.id),
        ...(senderName ? { senderName } : {}),
      });
      track("greeting_created");
      rememberMine(greeting.id);
      navigate(`/g/${greeting.id}`, { greeting, fresh: true, skippable: repeatRef.current });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "We couldn't save the greeting. Please try again.");
      setSaving(false);
    }
  };

  // To the business studio inside the app, so Back returns here.
  const toBusiness = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    track("business_cta");
    navigate(e.currentTarget.dataset.film === "numbers" ? NUMBERS_PATH : BUSINESS_PATH);
  };

  const nameLeft = LIMITS.nameMax - draft.name.length;
  const msgLeft = LIMITS.messageMax - draft.message.length;
  const typedName = sceneData.recipientName;

  return (
    // The page wears the chosen film's colours (the card, its text, rings and the gold button), as the stage does.
    <div className="style-themed relative min-h-dvh overflow-x-clip bg-night-950 text-ink" style={pageTheme(stageFilm)}>
      <SceneCanvas
        mode="stage"
        film={midnightFilm}
        data={sceneData}
        stageRef={stageRef}
        clipStage
        warmLooks={warmLooks}
        label={`The ${film.name} film: ${film.scene}${typedName ? `, and the name ${typedName} glowing in it` : ""}`}
      />

      <main className="card-studio card-studio--midnight">
        <nav aria-label="Card studios" className="card-studio-nav floor rise-in">
          <MakerMark />
          <a href={href(BUSINESS_PATH)} onClick={toBusiness} className="business-pill glint">
            <Briefcase className="pill-icon size-4" strokeWidth={1.9} aria-hidden="true" />
            Business cards
            <ChevronRight className="pill-arrow size-4" strokeWidth={2.2} aria-hidden="true" />
          </a>
        </nav>

        <div className="maker-film">
          <header className="card-studio-header rise-in">
            <h1 className="font-display font-semibold tracking-[-0.02em] text-starlight text-balance">Ring in 2027</h1>
            <p className="mt-2.5 max-w-[42ch] text-[1.02rem] leading-snug text-ink-dim text-pretty">
              Turn your New Year wish into a short film. Pick one of twenty-three, then add a name and a wish.
            </p>
          </header>

          {/* The canvas draws the chosen film (the Drawing Set to start with) and the name inside this box; the picker steps through the films. */}
          {/* No entrance animation here: the canvas measures this box, and a moving box would put the film off its frame. */}
          <FilmStage stageRef={stageRef} film={film.id} onChange={chooseFilm} onArrive={arrive} />
        </div>

        <form onSubmit={submit} noValidate className="card-studio-form">
          <section aria-labelledby="step-name" {...stepProps(1)} className="rise-in [animation-delay:120ms]">
            <div className="flex items-center gap-3">
              <StepNumber n={1} active={stepActive(1)} />
              <label id="step-name" htmlFor="recipient" className="text-[1.08rem] font-semibold text-ink">
                Their name
              </label>
            </div>
            <div className={`draft-field mt-2 ${nameError ? "is-invalid" : ""} ${draft.name ? "is-written" : ""}`}>
              <input
                id="recipient"
                aria-required="true"
                ref={nameRef}
                value={draft.name}
                maxLength={LIMITS.nameMax}
                autoComplete="off"
                autoCapitalize="words"
                enterKeyHint="next"
                placeholder="Amma, Rohan, the Sharma family…"
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? "name-error" : undefined}
                onChange={(e) => {
                  update({ name: e.target.value });
                  if (nameError) setNameError("");
                }}
                className="w-full bg-transparent font-display text-[1.75rem] font-semibold leading-tight tracking-[-0.01em] text-starlight placeholder:font-ui placeholder:text-[1.3rem] placeholder:font-normal placeholder:tracking-normal placeholder:text-ink-faint focus:outline-none"
              />
            </div>
            <div className="flex justify-between text-[0.9rem]">
              <span id="name-error" role="alert" className={nameError ? "mt-2 text-alert" : ""}>
                {nameError}
              </span>
              {nameLeft <= 10 && <span className="mt-2 text-ink-dim tabular-nums">{nameLeft} left</span>}
            </div>
          </section>

          <section aria-labelledby="step-wish" {...stepProps(2)} className="rise-in [animation-delay:200ms]">
            <div className="flex items-center gap-3">
              <StepNumber n={2} active={stepActive(2)} />
              <label id="step-wish" htmlFor="wish" className="text-[1.08rem] font-semibold text-ink">
                Your wish
              </label>
            </div>

            <div role="radiogroup" aria-label="Wish style" className="-mx-6 mt-1.5 flex gap-2 overflow-x-auto px-6 py-2 [scrollbar-width:none]">
              {WISH_STYLES.map((style) => {
                const on = draft.style === style;
                return (
                  <button
                    key={style}
                    id={`style-${style}`}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    tabIndex={on ? 0 : -1}
                    onClick={() => chooseStyle(style)}
                    onKeyDown={(e) => onStyleKey(e, style)}
                    className={`min-h-11 shrink-0 rounded-full px-4 text-[0.95rem] font-medium transition-[transform,background-color,color,box-shadow] duration-300 ease-[var(--ease-spring)] active:scale-95 active:duration-100 ${
                      on
                        ? "bg-starlight text-night-950 shadow-[0_8px_22px_-12px_color-mix(in_srgb,var(--color-gold)_70%,transparent)]"
                        : "star-ring text-ink-dim hover:scale-[1.05] hover:text-starlight hover:shadow-[0_8px_20px_-12px_color-mix(in_srgb,var(--color-gold)_60%,transparent)]"
                    }`}
                  >
                    {SHORT_STYLE[style]}
                  </button>
                );
              })}
            </div>

            <div className={`draft-field mt-4 ${draft.message ? "is-written" : ""}`}>
              <textarea
                id="wish"
                ref={wishRef}
                value={draft.message}
                maxLength={LIMITS.messageMax}
                rows={1}
                placeholder="Write your own wish for 2027"
                onChange={(e) => update({ message: e.target.value, edited: true })}
                className="block w-full resize-none overflow-hidden bg-transparent text-[1.15rem] leading-[1.5] text-ink placeholder:text-ink-faint focus:outline-none"
              />
            </div>
            <div className="mt-2 flex items-start justify-between gap-3 text-[0.9rem] text-ink-dim">
              {setAside !== null && !draft.edited ? (
                <button type="button" onClick={restoreWish} className="-my-1 py-1 text-left font-medium text-ink underline underline-offset-4 hover:text-starlight">
                  Bring back the wish you wrote
                </button>
              ) : (
                <span>{draft.message.trim() ? "Edit the wish to make it your own." : "Or pick a style above for one of ours."}</span>
              )}
              <span className="shrink-0 tabular-nums">{msgLeft <= 40 ? `${msgLeft} left` : ""}</span>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={anotherWish}>
                <RefreshCw className="size-4" strokeWidth={1.8} aria-hidden="true" />
                Another wish
              </Button>
              <Button
                variant="quiet"
                onClick={() => {
                  update({ message: "", edited: true });
                  document.getElementById("wish")?.focus();
                }}
              >
                <PencilLine className="size-4" strokeWidth={1.8} aria-hidden="true" />
                Start from blank
              </Button>
            </div>
          </section>

          <section aria-labelledby="step-from" {...stepProps(3)} className="rise-in [animation-delay:280ms]">
            <div className="flex items-center gap-3">
              <StepNumber n={3} active={stepActive(3)} />
              <label id="step-from" htmlFor="sender" className="text-[1.08rem] font-semibold text-ink">
                From <span className="font-normal text-ink-faint">(optional)</span>
              </label>
            </div>
            <div className={`draft-field mt-2 ${draft.sender ? "is-written" : ""}`}>
              <input
                id="sender"
                ref={senderRef}
                value={draft.sender}
                maxLength={LIMITS.senderMax}
                autoComplete="name"
                autoCapitalize="words"
                enterKeyHint="done"
                placeholder="Your name"
                onChange={(e) => update({ sender: e.target.value })}
                className="w-full bg-transparent text-[1.35rem] font-medium leading-tight text-starlight placeholder:text-ink-faint focus:outline-none"
              />
            </div>
            <p className="mt-2 flex justify-between text-[0.9rem] text-ink-dim">
              <span>Signed at the end: “With love, {cleanText(draft.sender, LIMITS.senderMax) || "your name"}”.</span>
              {senderLeft <= 10 && <span className="tabular-nums">{senderLeft} left</span>}
            </p>
          </section>

          <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 bg-[linear-gradient(to_top,color-mix(in_srgb,var(--color-night-950)_97%,transparent)_42%,transparent)] px-6 pt-12 pb-[max(1rem,env(safe-area-inset-bottom))] md:pointer-events-auto md:static md:bg-none md:p-0 [&_button]:pointer-events-auto [&_p]:pointer-events-auto">
            <div className="rise-in mx-auto flex w-full max-w-[30rem] flex-col gap-2 [animation-delay:360ms] md:max-w-none">
              {saveError && (
                <p role="alert" className="text-center text-[0.92rem] text-alert">
                  {saveError}
                </p>
              )}
              <div className="flex items-center">
                <Button type="submit" variant="flame" className="flex-1" disabled={saving} aria-busy={saving}>
                  {saving ? "Striking midnight…" : saveError ? "Try again" : "Light up 2027"}
                </Button>
              </div>
            </div>
          </div>
        </form>

        {/* For a business: the same films with its logo, offered plainly (the user's request, 21 Dec 2026: the nav link alone went unseen). */}
        <aside aria-labelledby="business-band-title" className="business-band rise-in [animation-delay:420ms]">
          <span className="business-band-plate" aria-hidden="true">
            <ImagePlus className="size-6" strokeWidth={1.6} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="business-band-title" className="font-display text-[1.55rem] font-semibold leading-tight tracking-[-0.01em] text-starlight text-balance sm:text-[1.8rem]">
              Have a business? Put your logo in the film.
            </h2>
            <p className="mt-1.5 max-w-[46ch] text-[0.98rem] leading-snug text-ink-dim text-pretty">
              Send your clients a New Year film with your logo, your name and a wish of your own. Free, in three steps.
            </p>
          </div>
          <a href={href(BUSINESS_PATH)} onClick={toBusiness} className="business-band-go glint">
            Make a business card
            <span aria-hidden="true" className="go-disc">
              <ChevronRight className="size-[1.05rem]" strokeWidth={2.4} />
            </span>
          </a>
          {/* The other film a business can make, a row of its own (the user, 28 Dec 2026, of the underlined phrase it was: "somewhat odd"). */}
          <a href={href(NUMBERS_PATH)} data-film="numbers" onClick={toBusiness} className="business-band-row floor floor-top">
            <span className="business-band-plate" aria-hidden="true">
              <LitHouse />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-[1.3rem] font-semibold leading-tight tracking-[-0.01em] text-starlight text-balance">Show your work in numbers</span>
              <span className="mt-1 block text-[0.98rem] leading-snug text-ink-dim text-pretty">A film that counts your homes, happy homeowners and years of design.</span>
            </span>
            <span aria-hidden="true" className="row-disc">
              <ChevronRight className="size-[1.05rem]" strokeWidth={2.4} />
            </span>
          </a>
        </aside>

        <footer className="mt-12 flex flex-col items-start gap-3">
          <p className="max-w-[40ch] text-[0.8rem] leading-snug text-ink-faint">
            We keep only the names and wish needed to show the greeting, for 45 days. No sign-in, no contacts.
          </p>
        </footer>
      </main>
    </div>
  );
}

/** The house the film of numbers fills, cut open: its rooms' lights come on one by one under the pointer. */
function LitHouse() {
  return (
    <svg viewBox="0 0 26 26" fill="none" className="lit-house size-[1.7rem]">
      {[
        [6.4, 11.4],
        [14.4, 11.4],
        [6.4, 17.4],
        [14.4, 17.4],
      ].map(([x, y]) => (
        <rect key={`${x} ${y}`} x={x} y={y} width="5.2" height="3.2" rx="0.4" />
      ))}
      <path d="M2.8 11.2 13 3.6l10.2 7.6M5 10v12h16V10M5 16h16M13 10v12M5 10h16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
