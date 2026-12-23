import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, MessageCircle, Music2, PencilLine, RotateCcw, UserPlus, VolumeX, Download } from "lucide-react";
import type { Greeting } from "../../shared/greeting.ts";
import { filmStyleLine, filmStyleOf } from "../../shared/filmStyles.ts";
import { milestonesLine } from "../../shared/milestones.ts";
import { MusicPlayer } from "../audio/player.ts";
import { FilmPreview } from "../components/FilmPreview.tsx";
import { PostMessageCard, PostMessageView } from "../components/PostMessage.tsx";
import { CopyButton, ExportProgress, IconAction, PreparingButton, VideoProblem, WhatsAppSteps } from "../components/ShareParts.tsx";
import { Button } from "../components/ui.tsx";
import { GoButton } from "../components/StudioButtons.tsx";
import { track } from "../lib/analytics.ts";
import { greetingScene, greetingWords } from "../lib/greetingShare.ts";
import { midnightKit } from "../lib/occasion.ts";
import { copyText, videoFilename } from "../lib/share.ts";
import { useVideoShare } from "../lib/useVideoShare.ts";
import { useSenderOnline } from "../lib/sender.ts";
import { SendManyButton } from "../components/SendManyButton.tsx";
import { midnightFilm } from "../midnight/film.ts";

/** The film's length: the video made alongside the preview gives way to it for its first pass. */
const FILM_SECONDS = 14;

/** The film on the last step: under the heading on a phone, beside everything else on a computer. */
const SEND_BOX = "w-[min(14rem,calc(100vw-8rem))] sm:w-[15rem] lg:w-[max(12rem,min(19rem,calc((100dvh-9rem)*9/16)))]";

/** A part of the greeting the title block can send the business back to change. */
export type RecapPart = "film" | "business" | "recipient" | "wish";

/**
 * The studio's last step: the greeting just made, and every way to send it.
 * The same send actions as the sender's own greeting page (/g/:id): the MP4 is made quietly
 * from the moment this step opens, so one tap on "Send on WhatsApp" opens the share sheet
 * with the video and its caption attached.
 */
export function ShareStep({
  greeting,
  team,
  stageRef,
  head,
  onChange,
  onAnother,
  onOpen,
}: {
  greeting: Greeting;
  team: boolean;
  /** The film's box: the page's night is drawn around it. */
  stageRef: React.RefObject<HTMLDivElement | null>;
  /** The step's heading. */
  head: React.ReactNode;
  onChange: (part: RecapPart) => void;
  onAnother: () => void;
  onOpen: () => void;
}) {
  const brand = greeting.branding;
  const businessName = brand?.businessName ?? "";
  const scene = useMemo(() => greetingScene(greeting), [greeting]);
  const words = useMemo(() => greetingWords(greeting, midnightKit, true), [greeting]);
  const [toast, setToast] = useState("");
  const sendMany = useSenderOnline() === true;
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [messageOpen, setMessageOpen] = useState(false);
  const [captionOpen, setCaptionOpen] = useState(false);
  // The preview plays its first pass as this step opens; the video gives way to it until then.
  const filmEndsAt = useRef(performance.now() + FILM_SECONDS * 1000);
  const count = (event: Parameters<typeof track>[0]) => {
    if (!team) track(event);
  };

  const say = (message: string) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const share = useVideoShare({
    data: scene,
    film: midnightFilm,
    filename: videoFilename(greeting.recipientName, "newyear", businessName || undefined),
    caption: words.caption,
    linkCaption: words.linkCaption,
    say,
    gentle: () => performance.now() < filmEndsAt.current,
    auto: true,
    count: !team,
  });
  const { video, view, stepsFile } = share;

  // ——— The film, with its music ———
  const [playKey, setPlayKey] = useState(0);
  const musicRef = useRef<MusicPlayer | null>(null);
  const [music, setMusic] = useState<"off" | "loading" | "on">("off");
  useEffect(
    () => () => {
      musicRef.current?.close();
      musicRef.current = null;
    },
    [],
  );
  const replay = () => {
    setPlayKey((k) => k + 1);
    if (music === "on") void musicRef.current?.play(0);
  };
  const toggleMusic = async () => {
    if (music === "on") {
      musicRef.current?.stop();
      setMusic("off");
      return;
    }
    if (!musicRef.current) musicRef.current = new MusicPlayer(() => midnightFilm.renderMusic(scene));
    musicRef.current.unlock(); // inside the tap, before any await
    setMusic("loading");
    try {
      // the film may still be fetching its pictures: the two start together
      await Promise.all([midnightFilm.renderMusic(scene), midnightFilm.loadFonts(scene)]);
      setMusic("on");
      setPlayKey((k) => k + 1);
      void musicRef.current?.play(0);
    } catch {
      setMusic("off");
    }
  };

  // ——— Copying: each Copy button says "Copied" itself; only a failure needs words here ———
  const copyLink = async () => {
    count("share_copy");
    const ok = await copyText(words.linkFor("copy"));
    if (!ok) say("Couldn't copy the link. Select it to copy.");
    return ok;
  };
  const copyPostMessage = async () => {
    count("share_post_message");
    const ok = await copyText(words.postText);
    if (!ok) say("Couldn't copy the message. Select it to copy.");
    return ok;
  };
  // Where the caption can't be copied, it opens in the message panel to select by hand.
  const copyCaption = async () => {
    const ok = await copyText(words.caption);
    if (!ok) {
      share.closeSteps();
      setCaptionOpen(true);
      setMessageOpen(true);
    }
    return ok;
  };

  // The link as people will see it: the address, without the https://.
  const shownUrl = words.url.replace(/^https?:\/\//, "");
  const styleId = filmStyleOf(greeting.look);

  return (
    // A phone: the heading, the film, the ways to send it.
    // A computer: the film on the left, everything else beside it.
    <div className="flex flex-col lg:grid lg:grid-cols-[auto_minmax(0,32rem)] lg:items-start lg:justify-between lg:gap-x-16">
      <div className="lg:col-start-2 lg:row-start-1">{head}</div>

      <div className="mt-6 flex flex-col items-center lg:sticky lg:top-6 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-0">
        <div ref={stageRef} className={`relative aspect-[9/16] shrink-0 overflow-hidden rounded-[1rem] bg-night-950 [box-shadow:0_22px_44px_-20px_color-mix(in_srgb,var(--color-night-950)_60%,black)] ${SEND_BOX}`}>
          <FilmPreview
            data={scene}
            playKey={playKey}
            onLoop={() => {
              if (music === "on") void musicRef.current?.play(0);
            }}
            label={`Your greeting for ${greeting.recipientName}: ${filmStyleLine(styleId, businessName)}${greeting.branding?.milestones ? ` It shows ${milestonesLine(greeting.branding.milestones)}.` : ""} Then the wish "${greeting.message}".`}
          />
          <span aria-hidden="true" className="star-ring pointer-events-none absolute inset-0 rounded-[1rem]" />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <Button variant="quiet" onClick={replay}>
            <RotateCcw className="size-4" strokeWidth={1.8} aria-hidden="true" />
            Replay
          </Button>
          <Button onClick={() => void toggleMusic()} disabled={music === "loading"} className="min-h-11 px-4">
            {music === "on" ? <VolumeX className="size-4" strokeWidth={1.8} aria-hidden="true" /> : <Music2 className="size-4" strokeWidth={1.8} aria-hidden="true" />}
            {music === "on" ? "Music off" : music === "loading" ? "Tuning…" : "Play with music"}
          </Button>
        </div>
      </div>

      <section aria-label="Send your film" className="mt-7 lg:col-start-2 lg:row-start-2">
        {/* Each state takes the last one's place with the same eased rise. */}
        {stepsFile ? (
          <div key="steps" className="swap-in">
            <WhatsAppSteps filename={stepsFile} onCopy={copyCaption} onClose={share.closeSteps} />
          </div>
        ) : messageOpen ? (
          <div key="message" className="swap-in">
            <PostMessageView
              text={captionOpen ? words.caption : words.postText}
              onCopy={
                captionOpen
                  ? async () => {
                      const ok = await copyText(words.caption);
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
          <div key="actions" className="swap-in flex flex-col gap-3">
            {view.kind === "working" && share.forWhatsApp ? (
              <PreparingButton progress={view.progress} asked onTap={() => say("Almost ready. WhatsApp opens as soon as it's done.")} />
            ) : view.kind === "working" ? (
              <ExportProgress progress={view.progress} label="Drawing your video" onCancel={share.cancel} />
            ) : view.kind === "ready" ? (
              <div className="flex flex-col gap-2">
                <GoButton icon={<MessageCircle className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />} onClick={() => void share.sendVideo(view.file, view.blob)}>
                  {share.forWhatsApp ? "Tap to Send on WhatsApp" : "Send on WhatsApp"}
                </GoButton>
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
            ) : video.kind === "working" ? (
              // Asked early: send the moment it's ready (the phone may want one more tap by then).
              <PreparingButton progress={video.progress} asked={false} onTap={share.askEarly} />
            ) : (
              <GoButton icon={<MessageCircle className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />} onClick={share.sendOnWhatsApp}>
                Send on WhatsApp
              </GoButton>
            )}

            {sendMany && view.kind !== "working" && <SendManyButton greeting={greeting} />}

            {view.kind === "failed" && <VideoProblem kind="failed" message={view.message} linkWhere="below" />}
            {view.kind === "unsupported" && <VideoProblem kind="unsupported" />}

            {/* The link, and copying it. */}
            <div className="star-ring flex items-center gap-2 rounded-2xl bg-night-900/45 py-1.5 pl-3.5 pr-1.5">
              <a
                href={words.url}
                onClick={(e) => {
                  e.preventDefault();
                  onOpen();
                }}
                className="min-w-0 flex-1 truncate py-1 text-[0.92rem] text-ink-dim underline-offset-4 hover:text-starlight hover:underline"
              >
                {shownUrl}
              </a>
              <CopyButton onCopy={copyLink} label="Copy link" done="Link copied" />
            </div>

            {view.kind !== "working" && <PostMessageCard text={words.postText} onCopy={copyPostMessage} onOpen={() => setMessageOpen(true)} />}

            <div className="grid auto-cols-fr grid-flow-col gap-1.5">
              {view.kind !== "ready" && view.kind !== "working" && (
                <IconAction label={view.kind === "failed" ? "Try download again" : "Download video"} onClick={share.downloadVideo}>
                  <Download className="size-5" strokeWidth={1.8} aria-hidden="true" />
                </IconAction>
              )}
              <IconAction label="Open greeting" onClick={onOpen}>
                <ExternalLink className="size-5" strokeWidth={1.8} aria-hidden="true" />
              </IconAction>
              <IconAction label="Edit details" onClick={() => onChange("recipient")}>
                <PencilLine className="size-5" strokeWidth={1.8} aria-hidden="true" />
              </IconAction>
            </div>

            {/* Businesses send many: same business, logo, film and wish; only who it's for changes. */}
            <Button onClick={onAnother}>
              <UserPlus className="size-[1.1rem]" strokeWidth={1.8} aria-hidden="true" />
              Make one for someone else
            </Button>
          </div>
        )}
      </section>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-20 flex justify-center">
        {toast && (
          <span className="rise-in rounded-full bg-starlight px-4 py-2 text-[0.92rem] font-medium text-night-900 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.5)]">
            {toast}
          </span>
        )}
      </div>
    </div>
  );
}
