import { useEffect, useRef, useState } from "react";
import { Check, ClipboardCopy, MessageCircle } from "lucide-react";
import { Button } from "./ui.tsx";
import { isInAppBrowser } from "../lib/share.ts";

/**
 * The parts of a greeting's share actions that the greeting page (/g/:id) and the
 * business studio's last step both show: the icon actions, the Send button while the
 * video is being made, the export's progress, and the steps for WhatsApp on a computer.
 */

export function IconAction({
  label,
  onClick,
  href,
  lit = false,
  children,
}: {
  label: string;
  onClick?: () => void;
  href?: string;
  /** For a moment after it has done its job (a copy): its icon and words light. */
  lit?: boolean;
  children: React.ReactNode;
}) {
  const cls = `flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[0.76rem] font-medium leading-tight transition-[transform,background-color,color] duration-300 ease-[var(--ease-spring)] hover:-translate-y-0.5 hover:bg-night-700/60 active:scale-95 active:duration-100 ${
    lit ? "text-gold" : "text-ink-dim hover:text-starlight"
  }`;
  if (href)
    return (
      <a href={href} target="_blank" rel="noopener" onClick={onClick} className={cls}>
        {children}
        <span className="text-center">{label}</span>
      </a>
    );
  return (
    <button type="button" onClick={onClick} className={cls}>
      {children}
      <span className="text-center">{label}</span>
    </button>
  );
}

/**
 * A Copy button that says so when it has copied (the user's request, 21 Dec 2026: a toast at
 * the top of the screen went unseen). The icon turns to a tick and the label to "Copied" for
 * two seconds, in place, so the eye that tapped it sees it; the width never changes. A failed
 * copy changes nothing here: `onCopy` says false and the page explains.
 */
export function CopyButton({
  onCopy,
  label = "Copy",
  done = "Copied",
  variant = "inline",
  className = "",
  iconClass = "size-4",
}: {
  onCopy: () => Promise<boolean>;
  label?: string;
  done?: string;
  /** inline: the text button inside a ring (the link, the message); flame: the one gold button; ring: a ring button. */
  variant?: "inline" | "flame" | "ring";
  className?: string;
  iconClass?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const click = async () => {
    if (!(await onCopy())) return;
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2200);
  };
  const inner = (
    <>
      {copied ? (
        <Check key="done" className={`${iconClass} copied-pop`} strokeWidth={2.4} aria-hidden="true" />
      ) : (
        <ClipboardCopy key="copy" className={iconClass} strokeWidth={1.8} aria-hidden="true" />
      )}
      {/* Both words share one cell, so the button keeps the longer one's width. */}
      <span className="grid">
        <span aria-hidden={copied} className={`[grid-area:1/1] ${copied ? "invisible" : ""}`}>
          {label}
        </span>
        <span aria-hidden={!copied} className={`[grid-area:1/1] ${copied ? "" : "invisible"}`}>
          {done}
        </span>
      </span>
      <span className="sr-only" role="status">
        {copied ? done : ""}
      </span>
    </>
  );
  if (variant === "flame" || variant === "ring")
    return (
      <Button variant={variant} onClick={() => void click()} className={className}>
        {inner}
      </Button>
    );
  return (
    <button
      type="button"
      onClick={() => void click()}
      className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[0.92rem] font-semibold transition-[color,background-color,box-shadow] duration-300 ${
        copied
          ? "text-gold [box-shadow:inset_0_0_0_1.5px_color-mix(in_srgb,var(--color-gold)_60%,transparent)]"
          : "text-starlight hover:bg-night-700/70"
      } ${className}`}
    >
      {inner}
    </button>
  );
}

/**
 * On a computer: WhatsApp gives an attached video its own caption box, which a web page
 * can't fill. So: the video is in Downloads, the message is copied, and these are the steps.
 */
export function WhatsAppSteps({ filename, onCopy, onClose }: { filename: string; onCopy: () => Promise<boolean>; onClose: () => void }) {
  return (
    <div className="flex flex-col gap-3" role="region" aria-labelledby="wa-steps-title">
      <h2 id="wa-steps-title" className="font-display text-[1.35rem] font-bold leading-tight text-starlight">
        Send it in WhatsApp
      </h2>
      {isInAppBrowser() && (
        <p className="text-[0.9rem] leading-snug text-ink-dim">
          This app's browser may not save files. If the video isn't in your Downloads, open this page in Chrome or Safari.
        </p>
      )}
      <ol className="flex flex-col gap-2 text-[0.95rem] leading-snug text-ink">
        <li className="flex gap-3">
          <StepDot n={1} />
          <span>
            Open the chat and attach the video from your Downloads: <span className="font-semibold [overflow-wrap:anywhere]">{filename}</span>
          </span>
        </li>
        <li className="flex gap-3">
          <StepDot n={2} />
          <span>
            Click <span className="font-semibold">Add a caption</span> and press{" "}
            <kbd className="rounded bg-night-700 px-1.5 font-ui text-[0.85rem]">{/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl"}</kbd>+
            <kbd className="rounded bg-night-700 px-1.5 font-ui text-[0.85rem]">V</kbd> or touch and hold to paste. Use Copy caption if you need to copy the wish first.
          </span>
        </li>
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="quiet" onClick={onClose}>
          Done
        </Button>
        <CopyButton variant="ring" onCopy={onCopy} label="Copy caption" done="Caption copied" className="whitespace-nowrap" />
        <a
          href="https://wa.me/"
          target="_blank"
          rel="noopener"
          className="ml-auto inline-flex min-h-12 items-center gap-1.5 whitespace-nowrap rounded-full bg-gold px-5 font-semibold text-night-950 transition-transform duration-300 ease-[var(--ease-spring)] hover:scale-[1.03] active:scale-[0.97]"
        >
          <MessageCircle className="size-5" strokeWidth={2} aria-hidden="true" />
          Open WhatsApp
        </a>
      </div>
    </div>
  );
}

export function StepDot({ n }: { n: number }) {
  return (
    <span aria-hidden="true" className="star-ring inline-grid size-6 shrink-0 place-items-center rounded-full font-display text-[0.85rem] font-semibold text-ink-dim">
      {n}
    </span>
  );
}

/**
 * The Send button while the video is still being made: not gold yet (gold is for the one thing
 * to tap), with the video's progress along its foot. A phone only lets a page open WhatsApp
 * within a few seconds of a tap, so the button turns gold and asks for its tap once the video is ready.
 */
export function PreparingButton({ progress, asked, onTap }: { progress: number; asked: boolean; onTap: () => void }) {
  const pct = Math.round(progress * 100);
  return (
    <Button variant="ring" aria-disabled="true" aria-live="polite" onClick={onTap} className="relative min-h-14 overflow-hidden text-[1.02rem]">
      <MessageCircle className="size-5 opacity-70" strokeWidth={2} aria-hidden="true" />
      <span>
        {asked ? "Getting WhatsApp ready" : "Preparing your video"}… <span className="tabular-nums text-gold">{pct}%</span>
      </span>
      <span aria-hidden="true" className="absolute inset-x-6 bottom-2 h-[2px] rounded-full bg-starlight/15">
        <span
          className="block h-full rounded-full bg-gold [box-shadow:0_0_6px_color-mix(in_srgb,var(--color-gold)_70%,transparent)] transition-[width] duration-200"
          style={{ width: `${pct}%` }}
        />
      </span>
    </Button>
  );
}

/** Export progress as a line of starlight dots lighting champagne, not a spinner. */
export function ExportProgress({ progress, label, onCancel }: { progress: number; label: string; onCancel: () => void }) {
  const pct = Math.round(progress * 100);
  return (
    <div className="flex flex-col gap-2" role="status" aria-live="polite">
      <div className="flex items-baseline justify-between text-[0.95rem]">
        <span className="font-semibold text-ink">{label}</span>
        <span className="tabular-nums text-gold">{pct}%</span>
      </div>
      <div className="relative h-3 w-full" aria-hidden="true">
        <div className="absolute inset-0 [background-image:radial-gradient(circle,color-mix(in_srgb,var(--color-starlight)_28%,transparent)_1.4px,transparent_1.9px)] [background-size:10px_12px]" />
        <div
          className="absolute inset-y-0 left-0 [background-image:radial-gradient(circle,var(--color-gold)_2px,transparent_2.6px)] [background-size:10px_12px] [filter:drop-shadow(0_0_3px_color-mix(in_srgb,var(--color-gold)_60%,transparent))] transition-[width] duration-200"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex justify-between gap-3 text-[0.9rem] text-ink-faint">
        <span>Keep this screen open. It takes a few seconds.</span>
        <button type="button" onClick={onCancel} className="min-h-8 text-ink-dim underline underline-offset-4 hover:text-starlight">
          Cancel
        </button>
      </div>
    </div>
  );
}

/** Why there is no video: the attempt failed, or this browser can't make one. */
export function VideoProblem({ kind, message, linkWhere = "below" }: { kind: "failed" | "unsupported"; message?: string; linkWhere?: "below" | "above" }) {
  return (
    <p role="alert" className="text-center text-[0.88rem] leading-snug text-alert text-pretty">
      {kind === "failed"
        ? `${message ?? "This phone couldn't finish the video."} The link ${linkWhere} works everywhere.`
        : isInAppBrowser()
          ? "Videos can't be made inside this app's browser. Open the link in Chrome or Safari, or share the link."
          : "This browser can't make the video. Share the link instead: it plays the same greeting."}
    </p>
  );
}
