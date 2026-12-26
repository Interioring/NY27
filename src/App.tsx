import { lazy, Suspense, type ComponentType } from "react";
import { GreetingPage } from "./pages/GreetingPage.tsx";
import { Create } from "./pages/Create.tsx";
import { currentPath, usePath } from "./lib/router.ts";
import { SENDER_URL } from "./lib/sender.ts";
import { SendGate } from "./components/SendGate.tsx";

// The business studio (and the team's version) is its own chunk too.
const loadStudio = () => import("./pages/Business.tsx");
const LazyBusiness = lazy(loadStudio);
const STUDIO = /^\/(business|team)\/?$/;
let studio: ComponentType<{ team?: boolean }> | null = null;

/**
 * What the page being opened needs before it is first drawn: the studio's chunk, on the studio.
 * Drawn without it, the page would show its placeholder first, and React then keeps that up for
 * at least 300 ms however soon the chunk arrives.
 */
export async function readyToOpen(): Promise<void> {
  if (!STUDIO.test(currentPath())) return;
  // a chunk that can't be had is asked for again, and dealt with, by the lazy page
  studio = await loadStudio().then((m) => m.default, () => null);
}

const Send = lazy(() => import("./pages/Send.tsx"));

export function App() {
  const path = usePath();
  const business = path.match(STUDIO);
  if (business) {
    const Business = studio ?? LazyBusiness;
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
  return <Create key={path} />;
}
