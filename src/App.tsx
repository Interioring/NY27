import { lazy, Suspense } from "react";
import { GreetingPage } from "./pages/GreetingPage.tsx";
import { Create } from "./pages/Create.tsx";
import { usePath } from "./lib/router.ts";
import { SENDER_URL } from "./lib/sender.ts";
import { SendGate } from "./components/SendGate.tsx";

// The business studio (and the team's version) is its own chunk too.
const Business = lazy(() => import("./pages/Business.tsx"));
const Send = lazy(() => import("./pages/Send.tsx"));

export function App() {
  const path = usePath();
  const fromRecipient = Boolean((history.state as { fromRecipient?: boolean } | null)?.fromRecipient);
  const business = path.match(/^\/(business|team)\/?$/);
  if (business) {
    return (
      <Suspense fallback={<div style={{ position: "fixed", inset: 0, background: "#080c1c" }} />}>
        <Business key={path} team={business[1] === "team"} />
      </Suspense>
    );
  }
  // Sending one greeting to many, where this build has a sender server and it is up.
  if (SENDER_URL && /^\/send\/?$/.test(path)) {
    return (
      <SendGate>
        <Suspense fallback={<div style={{ position: "fixed", inset: 0, background: "#080c1c" }} />}>
          <Send />
        </Suspense>
      </SendGate>
    );
  }
  // A business's greeting has its name after the id (/g/<id>/apex-studio); only the id matters.
  const greeting = path.match(/^\/g\/([A-Za-z0-9]{6,24})(?:\/[^/]*)?\/?$/);
  if (greeting) return <GreetingPage key={greeting[1]} id={greeting[1]} />;
  return <Create key={path} fromRecipient={fromRecipient} />;
}
