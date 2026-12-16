import type { ReactNode } from "react";
import { greetingPath, type Greeting } from "../../shared/greeting.ts";
import { navigate } from "../lib/router.ts";
import { useSenderOnline } from "../lib/sender.ts";
import { Button } from "./ui.tsx";

const night = { position: "fixed", inset: 0, background: "#080c1c" } as const;

/** /send only when the sender server answers; otherwise a short note and a way back. */
export function SendGate({ children }: { children: ReactNode }) {
  const up = useSenderOnline();
  if (up === null) return <div style={night} aria-busy="true" />;
  if (up) return <>{children}</>;
  const greeting = (history.state as { greeting?: Greeting } | null)?.greeting;
  const back = greeting ? greetingPath(greeting.id, greeting.branding?.businessName) : "/";
  return (
    <main className="grid min-h-dvh place-items-center bg-night-950 px-6 text-center">
      <div className="flex max-w-sm flex-col items-center gap-4">
        <h1 className="font-display text-[1.6rem] text-ink">Sending to many isn't available right now</h1>
        <p className="text-ink-dim">You can still send your greeting on WhatsApp from its page, one person at a time.</p>
        <Button onClick={() => navigate(back)}>{greeting ? "Back to your greeting" : "Make a greeting"}</Button>
      </div>
    </main>
  );
}
