import { Button } from "./ui.tsx";
import { CopyButton } from "./ShareParts.tsx";

/**
 * The words to post with the video, shown on the page with a Copy button (the user's
 * request, 8 Nov 2026). Two lines in the action stack; tapping them opens the whole
 * message in the actions' place, the same way the feedback form does. Copy says
 * "Copied" in place when it has (21 Dec 2026).
 */
export function PostMessageCard({ text, onCopy, onOpen }: { text: string; onCopy: () => Promise<boolean>; onOpen: () => void }) {
  return (
    <div className="star-ring flex items-center gap-2 rounded-2xl bg-night-900/45 py-1.5 pl-3.5 pr-1.5 phone:py-0">
      <button
        type="button"
        onClick={onOpen}
        aria-label="Show the whole message to post"
        className="min-w-0 flex-1 rounded-lg py-1 text-left phone:py-3"
      >
        <span className="line-clamp-2 whitespace-pre-line text-[0.88rem] leading-snug text-ink-dim phone:line-clamp-1">{text}</span>
      </button>
      <CopyButton onCopy={onCopy} />
    </div>
  );
}

export function PostMessageView({ text, onCopy, onClose }: { text: string; onCopy: () => Promise<boolean>; onClose: () => void }) {
  return (
    <div className="flex flex-col gap-3" role="region" aria-labelledby="post-message-title">
      <h2 id="post-message-title" className="font-display text-[1.35rem] font-bold leading-tight text-starlight">
        Post it with this message
      </h2>
      <p className="star-ring max-h-[11.5rem] overflow-y-auto whitespace-pre-line rounded-2xl bg-night-900/45 px-4 py-3 text-[0.95rem] leading-snug text-ink [overflow-wrap:anywhere]">
        {text}
      </p>
      <div className="flex items-center gap-3">
        <Button variant="quiet" onClick={onClose}>
          Done
        </Button>
        <CopyButton variant="flame" onCopy={onCopy} label="Copy message" done="Message copied" className="flex-1" iconClass="size-5" />
      </div>
    </div>
  );
}
