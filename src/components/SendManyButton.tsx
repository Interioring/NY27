import { ChevronRight, Users } from "lucide-react";
import { navigate } from "../lib/router.ts";
import { SEND_PATH } from "../lib/sender.ts";
import type { Greeting } from "../../shared/greeting.ts";

/**
 * The way to "Send to many": a card that says what it does, so it is seen without
 * competing with the gold "Send on WhatsApp" above it. On a phone's greeting page it shares
 * a row (`HalfAction`), so the film above keeps its size.
 */
export function SendManyButton({ greeting, half = false }: { greeting: Greeting; half?: boolean }) {
  const open = () => navigate(SEND_PATH, { greeting, cameFrom: true });
  if (half) return <HalfAction icon={<Users className="size-[1.1rem]" strokeWidth={2} />} title="Send to many" line="Each by name" onClick={open} />;
  return (
    <button
      type="button"
      onClick={open}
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

/** One of two cards side by side on a phone. */
export function HalfAction({ icon, title, line, onClick }: { icon: React.ReactNode; title: string; line: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-13 min-w-0 flex-1 items-center gap-2.5 rounded-2xl bg-starlight/10 py-1.5 pl-2 pr-2 text-left transition-[transform,background-color] duration-300 hover:bg-starlight/15 active:scale-[0.98]"
    >
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl bg-gold/15 text-gold">
        {icon}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-[0.94rem] font-semibold text-starlight">{title}</span>
        <span className="block truncate text-[0.8rem] text-ink-dim">{line}</span>
      </span>
    </button>
  );
}
