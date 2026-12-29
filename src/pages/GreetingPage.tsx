import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Building2, Check, Download, Link2, MessageCircle, RotateCcw, PencilLine, Flag, Music2, VolumeX, UserPlus, SkipForward } from "lucide-react";
import { MusicPlayer } from "../audio/player.ts";
import { greetingPath, type Greeting } from "../../shared/greeting.ts";
import { filmStyleLine, filmStyleOf } from "../../shared/filmStyles.ts";
import { milestonesLine } from "../../shared/milestones.ts";
import { kitFor, kitNow, type OccasionKit } from "../lib/occasion.ts";
import { filmSky, pageTheme } from "../lib/pageTheme.ts";
import { usePageChrome } from "../lib/usePageChrome.ts";
import { usePageStill } from "../lib/usePageStill.ts";
import { usePhone } from "../lib/usePhone.ts";
import { FADED_LOOK } from "../midnight/renderer.ts";
import { isLightPalette, paletteOf } from "../midnight/palettes.ts";
import { SceneCanvas } from "../components/SceneCanvas.tsx";
import { Button, MakerMark } from "../components/ui.tsx";
import { PostMessageCard, PostMessageView } from "../components/PostMessage.tsx";
// The sign-off on the canvas carries the Interioring lockup; the page adds no second mark.
import { ApiError, fetchGreeting, reportGreeting } from "../lib/api.ts";
import { recordVisit, track } from "../lib/analytics.ts";
import { href, navigate } from "../lib/router.ts";
import { isMine } from "../lib/mine.ts";
import { BUSINESS_PATH, businessDraftFrom } from "../lib/business.ts";
import { BROADCAST_NAMES } from "../../shared/business.ts";
import { copyText, videoFilename } from "../lib/share.ts";
import { greetingScene, greetingWords } from "../lib/greetingShare.ts";
import { useVideoShare } from "../lib/useVideoShare.ts";
import { midnightFilm } from "../midnight/film.ts";
import { ExportProgress, IconAction, PreparingButton, VideoProblem, WhatsAppSteps } from "../components/ShareParts.tsx";
import { useSenderOnline } from "../lib/sender.ts";
import { HalfAction, SendManyButton } from "../components/SendManyButton.tsx";

type LoadState = { kind: "loading" } | { kind: "ready"; greeting: Greeting } | { kind: "missing"; message: string } | { kind: "error"; message: string };

// Room kept under the frame for the actions, sized to each role's tallest state
// (the sender's "video ready" stack), so buttons never sit on the sign-off.
// Both hold the message to post and end with the "Liked this?" link to the business studio.
// The sender's stack is taller where "Send to many" is offered (the sender server is up).
const ACTIONS_HEIGHT = { sender: 366, senderWithMany: 434, recipient: 332 };
// A phone's stack is closer set, so the film it shares the screen with stays large enough to read.
const PHONE_ACTIONS_HEIGHT = { sender: 312, senderWithMany: 312, recipient: 280 };
// The full post message takes the actions' place; the film eases up to make room.
const MESSAGE_HEIGHT = { sender: 312, recipient: 250 };
// On a computer, the steps for WhatsApp: attach the downloaded video, paste the copied message as its caption.
const STEPS_HEIGHT = 300;
const SHOW_ACTIONS_AT = 11.8;
// The Midnight film's length; the video made alongside it gives way until then.
const FILM_SECONDS = 14;
// "Skip to send" lands just before the sign-off, so the gift still settles into place.
const SKIP_TO = 11.4;
// While the film plays it gets the whole height; repeats keep a strip for "Skip to send".
const SKIP_ROOM = 76;

export function GreetingPage({ id }: { id: string }) {
  const navState = history.state as { greeting?: Greeting; fresh?: boolean; skippable?: boolean } | null;
  const [load, setLoad] = useState<LoadState>(() =>
    navState?.greeting?.id === id ? { kind: "ready", greeting: navState.greeting } : { kind: "loading" },
  );
  const mine = useMemo(() => Boolean(navState?.fresh) || isMine(id), [id, navState?.fresh]);
  // The film has started. Until then the page is its dusk, and there is nothing to replay or skip.
  const [started, setStarted] = useState(false);
  const fetched = useRef(load.kind === "loading").current;
  const [playKey, setPlayKey] = useState(0);
  const [skipKey, setSkipKey] = useState(0);
  // Greetings made with "Make one for someone else" can skip to the send actions;
  // the first one always plays in full.
  const skippable = mine && Boolean(navState?.skippable);
  const [confirmReport, setConfirmReport] = useState(false);
  const [captionOpen, setCaptionOpen] = useState(false);
  const [messageOpen, setMessageOpen] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [toast, setToast] = useState("");
  // "Copy link" says "Link copied" in place for a moment.
  const [linkCopied, setLinkCopied] = useState(false);
  const linkCopiedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(linkCopiedTimer.current), []);
  const sendMany = useSenderOnline() === true;
  const phone = usePhone();
  const [reported, setReported] = useState(false);
  // When the film on the page ends (performance.now()), so the video made alongside it gives way until then.
  const filmEndsAtRef = useRef(Number.POSITIVE_INFINITY);
  // The actions' real height, so the film always keeps clear of whatever the stack holds now.
  const [stackHeight, setStackHeight] = useState(0);
  const stackObserver = useRef<ResizeObserver | null>(null);
  const stackRef = useCallback((el: HTMLElement | null) => {
    stackObserver.current?.disconnect();
    stackObserver.current = null;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setStackHeight(Math.ceil(el.getBoundingClientRect().height)));
    ro.observe(el);
    stackObserver.current = ro;
  }, []);
  const musicRef = useRef<MusicPlayer | null>(null);
  const [music, setMusic] = useState<"off" | "loading" | "on">("off");
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // The greeting's film and words. The site's own film is at hand; the room film's and
  // the old Diwali film's are fetched when such a greeting opens.
  const [kit, setKit] = useState<OccasionKit | null>(() => (navState?.greeting?.id === id ? kitNow(navState.greeting) : null));
  const occasion = load.kind === "ready" ? (load.greeting.occasion ?? "diwali") : null;
  useEffect(() => {
    if (load.kind !== "ready") return;
    let alive = true;
    void kitFor(load.greeting)
      .then((k) => alive && setKit(k))
      .catch(() => alive && setLoad({ kind: "error", message: "We couldn't open this greeting." }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [occasion, id]);
  useEffect(() => kit?.enter?.(), [kit]);

  const fetchIt = useCallback(() => {
    setLoad({ kind: "loading" });
    fetchGreeting(id)
      .then((greeting) => {
        setKit(kitNow(greeting)); // with the greeting, so no page without its film shows in between
        setLoad({ kind: "ready", greeting });
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 404)
          setLoad({ kind: "missing", message: "Greetings stay up for 45 days, or until someone reports them. Make a new one in under a minute." });
        else setLoad({ kind: "error", message: err instanceof Error ? err.message : "We couldn't open this greeting." });
      });
  }, [id]);

  useEffect(() => {
    if (load.kind === "loading") fetchIt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (load.kind !== "ready") return;
    if (!mine) track("recipient_view", { once: true });
    recordVisit("greeting", mine ? "sender" : "recipient");
  }, [load.kind, mine]);

  useEffect(() => {
    if (load.kind !== "ready" || !kit) return;
    const business = load.greeting.branding?.businessName;
    document.title = business
      ? `A New Year greeting from ${business} · ${kit.site}`
      : `A ${kit.noun} greeting for ${load.greeting.recipientName} · ${kit.site}`;
  }, [load, kit]);

  // A business's greeting shows its name in the address too (/g/<id>/apex-studio), so a link
  // copied from the address bar reads as well as the one the buttons share.
  useEffect(() => {
    if (load.kind !== "ready" || !load.greeting.branding) return;
    const path = href(greetingPath(load.greeting.id, load.greeting.branding.businessName));
    if (window.location.pathname !== path) history.replaceState(history.state, "", path + window.location.search + window.location.hash);
  }, [load]);

  // Compose the score ahead of time so "Play with music" starts instantly.
  useEffect(() => {
    if (!kit) return;
    const data = load.kind === "ready" ? greetingScene(load.greeting) : undefined;
    const idle = setTimeout(() => void kit.film.renderMusic(data).catch(() => undefined), 1500);
    return () => {
      clearTimeout(idle);
      musicRef.current?.close();
      musicRef.current = null;
    };
  }, [kit]);

  const skipToSend = () => {
    setSkipKey((k) => k + 1);
    if (music === "on") void musicRef.current?.play(SKIP_TO);
  };

  // Replaying (or turning the music on) keeps the actions in reach once they've appeared.
  const restart = (withMusic: boolean) => {
    setPlayKey((k) => k + 1);
    if (withMusic) void musicRef.current?.play(0);
  };

  const toggleMusic = async () => {
    if (music === "on") {
      musicRef.current?.stop();
      setMusic("off");
      return;
    }
    if (!kit) return;
    const data = load.kind === "ready" ? greetingScene(load.greeting) : undefined;
    if (!musicRef.current) musicRef.current = new MusicPlayer(() => kit.film.renderMusic(data));
    musicRef.current.unlock(); // inside the tap, before any await
    setMusic("loading");
    try {
      // asked for while the film is still on its way: the two start together
      await Promise.all([kit.film.renderMusic(data), kit.film.loadFonts(sceneData)]);
      setMusic("on");
      restart(true);
    } catch {
      setMusic("off");
    }
  };

  const say = (message: string) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  };

  const onTime = useCallback((t: number) => {
    filmEndsAtRef.current = performance.now() + Math.max(0, FILM_SECONDS - t) * 1000;
    if (t >= SHOW_ACTIONS_AT) setShowActions(true);
  }, []);

  const sceneData = useMemo(() => (load.kind === "ready" ? greetingScene(load.greeting) : { recipientName: "", message: "", seed: 7 }), [load]);

  // The words that go out with it: the post message, and the caption the video carries.
  const ready = load.kind === "ready" ? load.greeting : null;
  const words = useMemo(() => (ready && kit ? greetingWords(ready, kit, mine) : null), [ready, kit, mine]);

  // The MP4: the sender's is made quietly from the moment the greeting opens, alongside the
  // film (which it gives way to), so one tap on "Send on WhatsApp" opens the share sheet with
  // it attached (the sheet needs that tap to be fresh).
  const share = useVideoShare({
    id: ready && kit ? ready.id : "",
    data: sceneData,
    film: kit?.film ?? midnightFilm,
    filename: ready ? videoFilename(ready.recipientName, kit?.id ?? "newyear", ready.branding?.businessName) : "greeting.mp4",
    caption: words?.caption ?? "",
    linkCaption: () => words?.linkCaption() ?? "",
    say,
    gentle: () => performance.now() < filmEndsAtRef.current,
    auto: Boolean(ready && kit && mine),
  });
  const { video, view, stepsFile } = share;

  // The page wears the greeting's film, as the maker and the studio do (the user's request, 22 Dec
  // 2026: everything "according to the theme selected"). An old Diwali greeting has colours of its own.
  const filmStyle = load.kind === "ready" && load.greeting.occasion === "newyear" ? filmStyleOf(load.greeting.look) : null;
  usePageChrome(filmStyle);
  usePageStill();
  const theme = filmStyle ? pageTheme(filmStyle) : undefined;

  if (load.kind !== "ready") {
    return <Unavailable state={load} onRetry={fetchIt} />;
  }
  // The greeting is here but its film is still arriving (the room and Diwali films are separate downloads).
  if (!kit) {
    return (
      <div className="grid h-dvh place-items-center bg-night-950" style={theme}>
        <p role="status" className="text-[1.05rem] text-ink-dim">
          Opening your greeting…
        </p>
      </div>
    );
  }

  const greeting = load.greeting;
  // A business's greeting speaks for the business, and offers the studio to other businesses.
  const brand = greeting.branding;
  // Where the film is light under the top buttons (the Concept Sketch's paper once it shrinks for the
  // actions, Handover Day's lit ceiling on a phone) they get a dark pill of their own.
  const onLight = filmStyle === "handover" || isLightPalette(paletteOf(filmStyleOf(greeting.look)));
  // Room for whichever panel is showing: the open message, else the role's actions.
  const actionsHeight = phone ? PHONE_ACTIONS_HEIGHT : ACTIONS_HEIGHT;
  const panelHeight = stepsFile ? STEPS_HEIGHT : messageOpen ? (mine || captionOpen ? MESSAGE_HEIGHT.sender : MESSAGE_HEIGHT.recipient) : mine ? (sendMany ? actionsHeight.senderWithMany : actionsHeight.sender) : actionsHeight.recipient;
  // Once the actions are up, a phone's film is small and the top buttons fold to their icons, clear of it.
  const folded = phone && showActions;
  // On a phone the two ways to reach more people share a row.
  const paired = phone && mine && sendMany && view.kind !== "working";
  const { postText, caption, linkFor } = words!;

  // Copy buttons confirm in place ("Copied"); only a failure needs words of its own.
  const copyPostMessage = async () => {
    track("share_post_message");
    const ok = await copyText(postText);
    if (!ok) say("Couldn't copy the message. Select it to copy.");
    return ok;
  };

  // Where the caption can't be copied, it opens in the message panel to select by hand.
  const copyCaption = async () => {
    const ok = await copyText(caption);
    if (!ok) {
      share.closeSteps();
      setCaptionOpen(true);
      setMessageOpen(true);
    }
    return ok;
  };

  const copy = async () => {
    track("share_copy");
    if (await copyText(linkFor("copy"))) {
      setLinkCopied(true);
      clearTimeout(linkCopiedTimer.current);
      linkCopiedTimer.current = setTimeout(() => setLinkCopied(false), 2200);
    } else say("Couldn't copy the link. Use WhatsApp instead.");
  };

  const editThis = () => {
    if (brand) navigate(BUSINESS_PATH, { draft: businessDraftFrom(greeting, "edit") });
    else navigate(kit.home, { draft: kit.draft(greeting, "edit") });
  };

  // "Liked this?": the business studio, with the business's name carried over when this
  // greeting was made for one (our outreach), and the greeting it came from.
  const toStudio = () => {
    track("business_cta");
    const q = new URLSearchParams({ ref: greeting.id });
    const name = greeting.recipientName.trim();
    if (!mine && !brand && !BROADCAST_NAMES.includes(name)) q.set("business", name);
    navigate(`${BUSINESS_PATH}?${q}`);
  };

  const makeOwn = (draft?: object) => {
    track("recipient_create_start");
    navigate(kit.home, draft ? { draft } : undefined);
  };

  // From Amma's greeting from Srini: one back to Srini, signed by Amma.
  const sendBack = () => {
    track("send_back");
    makeOwn(kit.draft(greeting, "back"));
  };

  // Same wish and signature, a new name and a new kolam: the quick way to send many.
  const makeAnother = () => {
    track("create_another");
    if (brand) navigate(BUSINESS_PATH, { another: true, draft: businessDraftFrom(greeting, "another") });
    else navigate(kit.home, { another: true, draft: kit.draft(greeting, "another") });
  };

  return (
    <div className={`fixed inset-x-0 top-0 h-dvh overflow-hidden text-ink ${theme ? "style-themed" : ""} ${kit.ground}`} style={theme}>
      <h1 className="sr-only">
        A {kit.noun} greeting for {greeting.recipientName}
      </h1>
      <p aria-live="polite" className="sr-only">
        {showActions ? (mine ? "Your greeting is ready to send." : "The greeting has finished. You can make one of your own.") : ""}
      </p>
      <SceneCanvas
        mode="play"
        film={kit.film}
        data={sceneData}
        reserveBottom={showActions ? Math.max(panelHeight, stackHeight) : skippable ? SKIP_ROOM : 0}
        playKey={playKey}
        skipKey={skipKey}
        skipTo={SKIP_TO}
        onTime={onTime}
        onReady={() => setStarted(true)}
        label={
          !brand
            ? kit.describe(greeting)
            : filmStyleOf(greeting.look) === "mandala"
              ? `${kit.describe(greeting)} The ${brand.businessName} logo shines at the dial's centre.`
              : `A New Year greeting for ${greeting.recipientName}: ${filmStyleLine(filmStyleOf(greeting.look), brand.businessName)}${brand.milestones ? ` It shows ${milestonesLine(brand.milestones)}.` : ""} Then the wish "${greeting.message}". Happy New Year 2027. May your lives and homes shine brighter. Warm New Year wishes from ${brand.businessName}.`
        }
      />

      <Dusk sky={filmStyle ? filmSky(filmStyle) : undefined} said={fetched} lifted={started} />

      <button
        type="button"
        onClick={toggleMusic}
        disabled={music === "loading"}
        className={`absolute left-[max(0.75rem,env(safe-area-inset-left))] top-[max(0.75rem,env(safe-area-inset-top))] z-10 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3.5 text-[0.9rem] font-medium transition-colors ${folded && music === "loading" ? "animate-pulse" : ""} ${
          music === "on"
            ? `text-ink-dim hover:text-starlight ${onLight ? "star-ring bg-night-950/85" : ""}`
            : `star-ring text-starlight hover:bg-night-700/70 ${onLight ? "bg-night-950/85" : "bg-night-900/40"}`
        }`}
      >
        {music === "on" ? (
          <VolumeX className="size-4" strokeWidth={1.8} aria-hidden="true" />
        ) : (
          <Music2 className="size-4" strokeWidth={1.8} aria-hidden="true" />
        )}
        <TopLabel folded={folded}>{music === "on" ? "Music off" : music === "loading" ? "Tuning…" : "Play with music"}</TopLabel>
      </button>

      <button
        type="button"
        onClick={() => restart(music === "on")}
        className={`absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] z-10 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 text-[0.9rem] text-ink-dim hover:text-starlight ${onLight ? "star-ring bg-night-950/85" : ""} ${started ? "" : "invisible"}`}
      >
        <RotateCcw className="size-4" strokeWidth={1.8} aria-hidden="true" />
        <TopLabel folded={folded}>Replay</TopLabel>
      </button>

      {skippable && started && !showActions && (
        <div className="absolute inset-x-0 bottom-0 z-10 flex justify-center px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <Button onClick={skipToSend}>
            <SkipForward className="size-[1.05rem]" strokeWidth={1.8} aria-hidden="true" />
            Skip to send
          </Button>
        </div>
      )}

      <section
        ref={stackRef}
        aria-label="Share this greeting"
        inert={!showActions}
        className={`absolute inset-x-0 bottom-0 z-10 flex max-h-[calc(100%-10rem)] flex-col px-5 pb-[max(0.9rem,env(safe-area-inset-bottom))] [@media(max-height:34rem)]:overflow-y-auto [@media(max-height:34rem)]:overscroll-contain transition-[opacity,transform] duration-700 ease-[var(--ease-out-expo)] ${
          showActions ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"
        }`}
        style={{ minHeight: `min(${panelHeight}px, 100% - 10rem)` }}
      >
        {/* Each state of the drawer takes the last one's place with the same eased rise. */}
        {stepsFile ? (
          <div key="steps" className="swap-in mx-auto w-full max-w-[28rem]">
            <WhatsAppSteps filename={stepsFile} onCopy={copyCaption} onClose={share.closeSteps} />
          </div>
        ) : messageOpen ? (
          <div key="message" className="swap-in mx-auto w-full max-w-[28rem]">
            <PostMessageView
              text={captionOpen ? caption : postText}
              onCopy={
                captionOpen
                  ? async () => {
                      const ok = await copyText(caption);
                      if (!ok) say("Select the caption to copy it.");
                      return ok;
                    }
                  : copyPostMessage
              }
              onClose={() => {
                setCaptionOpen(false);
                setMessageOpen(false);
              }}
            />
          </div>
        ) : (
          <div key="actions" className="swap-in mx-auto flex w-full max-w-[28rem] flex-col gap-3 phone:gap-2">
            {view.kind === "working" && share.forWhatsApp ? (
              <div key="preparing" className="swap-in flex flex-col gap-1">
                <PreparingButton progress={view.progress} asked onTap={() => say("Almost ready. WhatsApp opens as soon as it's done.")} />
              </div>
            ) : view.kind === "working" ? (
              <div key="progress" className="swap-in">
                <ExportProgress
                  progress={view.progress}
                  label={share.forWhatsApp ? "Making your video for WhatsApp" : "Drawing your video"}
                  onCancel={share.cancel}
                />
              </div>
            ) : view.kind === "ready" ? (
              <div key="ready" className="swap-in flex flex-col gap-2">
                <Button variant="flame" onClick={() => void share.sendVideo(view.file, view.blob)}>
                  <MessageCircle className="size-5" strokeWidth={2} aria-hidden="true" />
                  {share.forWhatsApp ? "Tap to Send on WhatsApp" : "Send on WhatsApp"}
                </Button>
                <p className="text-center text-[0.9rem] leading-snug text-ink-dim text-pretty">
                  {view.withMusic ? "Video with music. " : "Video without music. "}
                  <button
                    type="button"
                    onClick={() => void share.saveVideo(view.file, view.blob)}
                    className="-my-2 inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4 hover:text-starlight"
                  >
                    Save video
                  </button>
                </p>
              </div>
            ) : mine && video.kind === "working" ? (
              <div key="preparing" className="flex flex-col gap-1">
                {/* Asked early: send the moment it's ready (the phone may want one more tap by then). */}
                <PreparingButton progress={video.progress} asked={false} onTap={share.askEarly} />
              </div>
            ) : mine ? (
              <div key="send" className="flex flex-col gap-1">
                <Button variant="flame" onClick={share.sendOnWhatsApp}>
                  <MessageCircle className="size-5" strokeWidth={2} aria-hidden="true" />
                  Send on WhatsApp
                </Button>
              </div>
            ) : (
              <Button key="send" variant="flame" onClick={greeting.senderName && !brand ? sendBack : () => makeOwn()} className="min-w-0">
                <span className="truncate">{greeting.senderName && !brand ? `Send one back to ${greeting.senderName}` : "Make one for someone"}</span>
              </Button>
            )}

            {mine && sendMany && view.kind !== "working" && !phone && <SendManyButton greeting={greeting} />}
            {paired && (
              <div className="flex gap-2">
                <SendManyButton greeting={greeting} half />
                <HalfAction icon={<UserPlus className="size-[1.1rem]" strokeWidth={2} />} title="Make another" line="For someone else" onClick={makeAnother} />
              </div>
            )}

            {view.kind === "failed" && <VideoProblem kind="failed" message={view.message} />}
            {view.kind === "unsupported" && <VideoProblem kind="unsupported" />}

            {view.kind !== "working" && <PostMessageCard text={postText} onCopy={copyPostMessage} onOpen={() => setMessageOpen(true)} />}

            <div className="grid auto-cols-fr grid-flow-col gap-1.5 phone:*:min-h-13">
              {view.kind !== "ready" && view.kind !== "working" && (
                <IconAction label={view.kind === "failed" ? "Try download again" : "Download video"}
                  onClick={share.downloadVideo}
                >
                  <Download className="size-5" strokeWidth={1.8} aria-hidden="true" />
                </IconAction>
              )}
              {!mine && view.kind !== "working" ? (
                <IconAction label="WhatsApp" onClick={share.sendOnWhatsApp}>
                  <MessageCircle className="size-5" strokeWidth={1.8} aria-hidden="true" />
                </IconAction>
              ) : null}
              <IconAction label={linkCopied ? "Link copied" : "Copy link"} onClick={copy} lit={linkCopied}>
                {linkCopied ? (
                  <Check className="copied-pop size-5" strokeWidth={2.4} aria-hidden="true" />
                ) : (
                  <Link2 className="size-5" strokeWidth={1.8} aria-hidden="true" />
                )}
              </IconAction>
              {mine && view.kind !== "ready" && (
                <IconAction label="Edit" onClick={editThis}>
                  <PencilLine className="size-5" strokeWidth={1.8} aria-hidden="true" />
                </IconAction>
              )}
            </div>

            {mine && view.kind !== "working" && !paired && (
              <Button onClick={makeAnother}>
                <UserPlus className="size-[1.1rem]" strokeWidth={1.8} aria-hidden="true" />
                Make one for someone else
              </Button>
            )}

            {!mine && view.kind !== "working" && view.kind !== "ready" && (
              <div className="flex min-h-11 items-center justify-end gap-1 text-[0.8rem]">
                {greeting.senderName && !confirmReport && (
                  <button
                    type="button"
                    onClick={() => makeOwn()}
                    className="mr-auto inline-flex min-h-11 items-center gap-1 text-[0.9rem] font-medium text-ink-dim underline-offset-4 hover:text-starlight hover:underline"
                  >
                    <UserPlus className="size-3.5" strokeWidth={1.8} aria-hidden="true" />
                    Make one for someone else
                  </button>
                )}
                {confirmReport && !reported ? (
                  // Hiding is immediate and for everyone, so it takes a second, deliberate tap.
                  <>
                    <span className="mr-1 text-ink-dim">Hide this greeting for everyone?</span>
                    <button
                      type="button"
                      onClick={async () => {
                        setReported(true);
                        setConfirmReport(false);
                        try {
                          await reportGreeting(greeting.id);
                          say("Reported. This greeting is now hidden.");
                        } catch {
                          setReported(false);
                          say("Couldn't send the report. Try again.");
                        }
                      }}
                      className="inline-flex min-h-11 items-center rounded-full px-3 font-semibold text-alert hover:text-starlight"
                    >
                      Hide
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReport(false)}
                      className="inline-flex min-h-11 items-center rounded-full px-3 font-semibold text-ink hover:text-starlight"
                    >
                      Keep
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={reported}
                    onClick={() => setConfirmReport(true)}
                    className="inline-flex min-h-11 items-center gap-1 text-ink-faint hover:text-ink disabled:opacity-60"
                  >
                    <Flag className="size-3.5" strokeWidth={1.8} aria-hidden="true" />
                    {reported ? "Reported" : "Report"}
                  </button>
                )}
              </div>
            )}

            {view.kind !== "working" && (
              <button
                type="button"
                onClick={toStudio}
                className="mx-auto inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[0.9rem] text-ink-dim underline-offset-4 hover:text-starlight hover:underline"
              >
                <Building2 className="size-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                {/* One line on every phone. */}
                <span className="hidden min-[480px]:inline">Liked this? Create your own branded wish for your business</span>
                <span className="min-[480px]:hidden">Liked this? Make one for your business</span>
              </button>
            )}
          </div>
        )}
      </section>

      <div aria-live="polite" className="pointer-events-none absolute inset-x-0 top-[calc(max(0.75rem,env(safe-area-inset-top))+3.5rem)] z-20 flex justify-center">
        {toast && (
          <span className="rise-in rounded-full bg-starlight px-4 py-2 text-[0.92rem] font-medium text-night-900 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.5)]">
            {toast}
          </span>
        )}
      </div>
    </div>
  );
}

/** The words of a button at the top of the film. Folded, only its icon shows; its name is still read out. */
function TopLabel({ folded, children }: { folded: boolean; children: string }) {
  return (
    <span
      className={`overflow-hidden whitespace-nowrap transition-[max-width,opacity,padding] duration-500 ease-[var(--ease-out-expo)] ${folded ? "max-w-0 pl-0 opacity-0" : "max-w-40 pl-1.5 opacity-100"}`}
    >
      {children}
    </span>
  );
}

/**
 * What a greeting opens on while its film arrives (one made of pictures brings about 1 MB): the film's own
 * sky at dusk, with the words the page was already loading with (`said`), whose night it comes out of. It
 * lifts by itself as the film starts, and a film that is at hand starts with nothing in front of it.
 */
function Dusk({ sky, said, lifted }: { sky: string | undefined; said: boolean; lifted: boolean }) {
  const since = useRef(performance.now());
  const [state, setState] = useState<"up" | "lifting" | "gone">("up");
  const [night, setNight] = useState(said);
  useEffect(() => {
    const next = requestAnimationFrame(() => setNight(false));
    return () => cancelAnimationFrame(next);
  }, []);
  useEffect(() => {
    if (lifted) setState(performance.now() - since.current < 400 ? "gone" : "lifting");
  }, [lifted]);
  if (state === "gone") return null;
  return (
    <div className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${state === "lifting" ? "opacity-0" : ""}`} style={{ background: sky }}>
      {said && <div className={`absolute inset-0 transition-opacity duration-500 ${night ? "" : "opacity-0"}`} style={{ background: filmSky("mandala") }} />}
      <div className="relative mx-auto flex h-full max-w-[28rem] flex-col justify-end px-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <p role="status" className={`font-display text-[2rem] font-semibold text-ink ${said ? "" : "rise-in [animation-delay:500ms]"}`}>
          Opening your greeting…
        </p>
      </div>
    </div>
  );
}

const QUIET_SKY = { recipientName: "", message: "", seed: 2027, look: FADED_LOOK };

/** Loading, gone or broken: the quiet sky after the fireworks, and the way to make one. */
function Unavailable({ state, onRetry }: { state: LoadState; onRetry: () => void }) {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-night-950">
      <SceneCanvas mode="stage" data={QUIET_SKY} label="A night sky after the fireworks, the last embers drifting down" />
      <main className="relative mx-auto flex min-h-dvh max-w-[28rem] flex-col justify-end gap-5 px-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
        {state.kind === "loading" ? (
          <p role="status" className="font-display text-[2rem] font-semibold text-ink">
            Opening your greeting…
          </p>
        ) : (
          <>
            <h1 className="rise-in font-display text-[2.3rem] font-semibold leading-[1.02] tracking-[-0.015em] text-starlight text-balance">
              {state.kind === "missing" ? "The fireworks have faded" : "We couldn't open this greeting"}
            </h1>
            <p className="rise-in text-[1.02rem] leading-snug text-ink-dim text-pretty [animation-delay:100ms]">{"message" in state ? state.message : ""}</p>
            <div className="rise-in flex flex-col gap-2 [animation-delay:180ms]">
              {state.kind === "error" && (
                <Button variant="flame" onClick={onRetry}>
                  Try again
                </Button>
              )}
              <Button variant={state.kind === "error" ? "ring" : "flame"} onClick={() => navigate("/")}>
                Make a New Year greeting
              </Button>
            </div>
            <MakerMark />
          </>
        )}
      </main>
    </div>
  );
}
