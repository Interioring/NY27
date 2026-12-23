import { ChevronRight, Users } from "lucide-react";
import { navigate } from "../lib/router.ts";
import { SEND_PATH } from "../lib/sender.ts";
import type { Greeting } from "../../shared/greeting.ts";

/**
 * The way to "Send to many": a card that says what it does, so it is seen without
 * competing with the gold "Send on WhatsApp" above it.
 */
export function SendManyButton({ greeting }: { greeting: Greeting }) {
  return (
    <button
      type="button"
      onClick={() => navigate(SEND_PATH, { greeting, cameFrom: true })}
      className="group flex min-h-14 w-full items-center gap-3 rounded-2xl bg-starlight/10 py-2 pl-2.5 pr-3 text-left transition-[transform,background-color] duration-300 hover:bg-starlight/15 active:scale-[0.98]"
    >
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold/15 text-gold">
        <Users className="size-5" strokeWidth={2} />
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-[1rem] font-semibold text-starlight">Send to many</span>
        <span className="block truncate text-[0.82rem] text-ink-dim">Everyone gets their own name</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-dim transition-transform duration-300 group-hover:translate-x-0.5" strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}
