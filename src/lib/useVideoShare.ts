import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SceneData } from "../greeting/frame.ts";
import type { Film } from "../greeting/film.ts";
import { ExportCancelled, detectExport, type ExportMethod } from "../export/exportVideo.ts";
import { track } from "./analytics.ts";
import { canShareFile, copyText, downloadBlob, isAppleTouch, isInAppBrowser, shareFile, shareVideoWithText, whatsappTextHref } from "./share.ts";
import { madeVideo, makeVideo, recallVideo, videoJob, videoWanted, type MadeVideo, type VideoJob } from "./videoStore.ts";

export type VideoState =
  | { kind: "idle" }
  | { kind: "working"; progress: number }
  | { kind: "ready"; file: File; blob: Blob; withMusic: boolean }
  | { kind: "failed"; message: string }
  | { kind: "unsupported" };

/** Where "Download video" has got to. One button shows all of it, in one place (`SaveVideoAction`). */
export type SaveState = { kind: "download" } | { kind: "working"; progress: number } | { kind: "ready" } | { kind: "saved" } | { kind: "failed" };

export interface VideoShareOptions {
  /** The greeting's id ("" until it is here): its video is made once and kept under it (videoStore.ts). */
  id: string;
  /** The greeting's film data, as the page draws it. */
  data: SceneData;
  film: Film;
  /** The MP4's name (videoFilename). */
  filename: string;
  /** The words that go with the video. */
  caption: string;
  /** The words when no video can be made here: the caption with the greeting's link. */
  linkCaption: () => string;
  say: (message: string) => void;
  /** True while the film on the page plays: the video gives way to it (yields each frame) until then. */
  gentle?: () => boolean;
  /** Make the video quietly as soon as it can: the sender's own greeting, so one tap sends it. */
  auto?: boolean;
}

/**
 * The MP4 and how it leaves the page: made on the phone (WebCodecs), sent through the
 * share sheet with its caption, saved, or (on a computer) downloaded with the steps for
 * WhatsApp. Shared by the greeting page and the business studio's last step.
 *
 * A video made ahead (`auto`) stays out of sight until it is asked for (`view`), so the
 * actions look as they always do until then; a tap while it is being made sends it the
 * moment it is ready, if the phone still counts that tap as fresh.
 *
 * The video itself is the greeting's, not this page's (videoStore.ts): leave for "Send to many" and
 * come back, and it is ready, or as far on as it got.
 */
export function useVideoShare(options: VideoShareOptions) {
  const opts = useRef(options);
  opts.current = options;
  const { id } = options;
  const readyState = (v: MadeVideo): VideoState => ({ kind: "ready", file: new File([v.blob], opts.current.filename, { type: "video/mp4" }), blob: v.blob, withMusic: v.withMusic });
  const [video, setVideo] = useState<VideoState>(() => {
    const kept = madeVideo(id);
    return kept ? readyState(kept) : { kind: "idle" };
  });
  const [method, setMethod] = useState<ExportMethod | null | "checking">("checking");
  const [revealed, setRevealed] = useState(false);
  const [stepsFile, setStepsFile] = useState<string | null>(null);
  const revealedRef = useRef(false);
  const [saved, setSaved] = useState(false);
  // The video is being made because "Send on WhatsApp" was tapped: say so, and send it when done.
  const forWhatsAppRef = useRef(false);
  // The video being made that this page follows.
  const jobRef = useRef<{ job: VideoJob; leave: () => void } | null>(null);
  const autoMadeRef = useRef(false);

  useEffect(() => {
    void detectExport().then(setMethod);
  }, []);

  // The phone wanted a fresh tap to open its share sheet: that tap finishes the same share.
  const blockedRef = useRef(false);

  const reveal = () => {
    revealedRef.current = true;
    setRevealed(true);
  };

  const say = (message: string) => opts.current.say(message);

  /** Hand off from the tap so the native share sheet has user activation. */
  const sendVideo = async (file: File, blob: Blob) => {
    videoWanted(opts.current.id);
    if (!blockedRef.current) track("share_whatsapp");
    blockedRef.current = false;
    const caption = opts.current.caption;
    // Copied first, inside the tap: WhatsApp on some phones (iPhone often) drops the words when a video is shared.
    const copying = copyText(caption);
    const result = await shareVideoWithText(file, caption);
    if (result === "blocked") {
      blockedRef.current = true;
      say("Your video is ready. Tap Send on WhatsApp.");
      return;
    }
    if (result === "shared") {
      if (await copying) say("If your phone strips the caption in WhatsApp, just paste — it's already copied.");
      return;
    }
    if (result === "cancelled") return;
    // No share sheet for files (a computer): save the attachment and show how to add the caption.
    downloadBlob(blob, file.name);
    setSaved(true);
    const copied = await copying;
    setStepsFile(file.name);
    say(copied ? "Caption copied." : "Use Copy caption to get the wish.");
  };

  /** Asked for while it was on its way: open WhatsApp now. If the phone says the tap has expired, the
   *  button turns into "Tap to Send on WhatsApp" for one more tap. */
  const show = (v: MadeVideo, send: boolean) => {
    const state = readyState(v);
    setVideo(state);
    if (send && state.kind === "ready" && forWhatsAppRef.current && revealedRef.current) void sendVideo(state.file, state.blob);
    else if (send && revealedRef.current && !forWhatsAppRef.current) say(v.withMusic ? "Your video is ready. Tap Save video." : "Your video is ready, without music. Tap Save video.");
  };

  const leaveJob = () => {
    jobRef.current?.leave();
    jobRef.current = null;
  };

  /** Show a video being made, whichever page began it. */
  const follow = (job: VideoJob) => {
    if (jobRef.current?.job === job) return;
    leaveJob();
    autoMadeRef.current = true;
    setVideo({ kind: "working", progress: job.progress });
    const leave = job.watch({ onProgress: (progress) => setVideo({ kind: "working", progress }), gentle: () => opts.current.gentle?.() ?? false });
    jobRef.current = { job, leave };
    const over = (then: () => void) => {
      if (jobRef.current?.job !== job) return; // this page has been left
      leaveJob();
      then();
    };
    job.result.then(
      (v) => over(() => show(v, true)),
      (err: unknown) => over(() => setVideo(err instanceof ExportCancelled ? { kind: "idle" } : { kind: "failed", message: "This phone couldn't finish the video." })),
    );
  };

  /** The MP4: the one kept for this greeting, else made now. `quiet`: ahead for the sender, not asked for, so not counted until it is. */
  const start = async (quiet = false) => {
    if (method === null) {
      setVideo({ kind: "unsupported" });
      return;
    }
    blockedRef.current = false;
    setSaved(false);
    const kept = await recallVideo(id);
    if (openRef.current !== id) return; // left while looking
    if (kept) {
      show(kept, !quiet);
      return;
    }
    const { data, film } = opts.current;
    const job = makeVideo(id, data, film);
    if (!quiet) videoWanted(id);
    follow(job);
  };

  // Come back to a greeting: its video is here already, or still being made. Before anything is
  // painted, so the button never says one thing and then another.
  const openRef = useRef("");
  useLayoutEffect(() => {
    if (!id) return;
    openRef.current = id;
    const making = videoJob(id);
    if (making) follow(making);
    else void recallVideo(id).then((kept) => kept && openRef.current === id && !jobRef.current && setVideo((v) => (v.kind === "idle" ? readyState(kept) : v)));
    return () => {
      openRef.current = "";
      leaveJob();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // The sender's video starts as the greeting opens, alongside the film (which it gives way to),
  // so it is usually ready before the Send button is tapped: one tap then opens WhatsApp.
  const startRef = useRef(start);
  startRef.current = start;
  useEffect(() => {
    if (!options.auto || autoMadeRef.current || video.kind !== "idle" || !method || method === "checking") return;
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const timer = setTimeout(() => {
      autoMadeRef.current = true;
      void startRef.current(true);
    }, 800);
    return () => clearTimeout(timer);
  }, [options.auto, video.kind, method]);

  const saveVideo = async (file: File, blob: Blob) => {
    videoWanted(opts.current.id);
    // An iPhone saves to Photos from its share sheet. Elsewhere the sheet only sends, so the file is downloaded.
    if (canShareFile(file) && (isAppleTouch() || isInAppBrowser())) {
      const result = await shareFile(file);
      if (result === "cancelled") return;
      if (result === "done") {
        track("share_video");
        setSaved(true);
        // The page isn't told what was picked in the sheet.
        say(isAppleTouch() ? "Done. If you chose Save Video, it's in Photos." : "Done.");
        return;
      }
    }
    track("download_video");
    downloadBlob(blob, file.name);
    if (isInAppBrowser()) {
      say("If nothing downloads, open this page in Chrome or Safari.");
      return;
    }
    setSaved(true);
    say("Video saved. Look in your Downloads.");
  };

  /** "Send on WhatsApp": the video if it's ready; the link where no video can be made; else make it and send it. */
  const sendOnWhatsApp = () => {
    if (video.kind === "ready") {
      void sendVideo(video.file, video.blob);
      return;
    }
    if (method === null) {
      track("share_whatsapp");
      window.open(whatsappTextHref(opts.current.linkCaption()), "_blank", "noopener");
      return;
    }
    forWhatsAppRef.current = true;
    reveal();
    if (video.kind !== "working") void start();
    else videoWanted(id); // the one being made shows its progress
  };

  const downloadVideo = () => {
    if (video.kind === "ready") {
      void saveVideo(video.file, video.blob);
      return;
    }
    forWhatsAppRef.current = false;
    reveal();
    if (video.kind !== "working") void start();
    else videoWanted(id);
  };

  const save: SaveState = saved
    ? { kind: "saved" }
    : !revealed
      ? { kind: "download" }
      : video.kind === "working" && !forWhatsAppRef.current
        ? { kind: "working", progress: video.progress }
        : video.kind === "ready" || video.kind === "failed"
          ? { kind: video.kind }
          : { kind: "download" };

  /** A tap on the Send button while the video is still being made: send it the moment it's ready. */
  const askEarly = () => {
    forWhatsAppRef.current = true;
    reveal();
    videoWanted(id);
    say("Almost ready. WhatsApp opens as soon as it's done.");
  };

  return {
    video,
    /** What the page shows: a video made ahead stays out of sight until it is asked for. */
    view: (revealed || video.kind === "unsupported" ? video : { kind: "idle" }) as VideoState,
    method,
    /** The video was asked for to send on WhatsApp (not to save). */
    forWhatsApp: forWhatsAppRef.current,
    stepsFile,
    closeSteps: () => setStepsFile(null),
    sendOnWhatsApp,
    sendVideo,
    saveVideo,
    downloadVideo,
    askEarly,
    /** For `SaveVideoAction`. */
    save,
  };
}
