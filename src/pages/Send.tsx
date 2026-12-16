import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, FileUp, LogOut, QrCode, ShieldCheck, Smartphone, X } from "lucide-react";
import { MAX_CONTACTS, normalizePhone, parseContacts, type Contact } from "../../shared/contacts.ts";
import { cleanText, greetingPath, LIMITS, type Greeting } from "../../shared/greeting.ts";
import { SceneCanvas } from "../components/SceneCanvas.tsx";
import { Button, MakerMark } from "../components/ui.tsx";
import { filmStyleOf } from "../../shared/filmStyles.ts";
import { detectExport, ExportCancelled, exportGreetingVideo } from "../export/exportVideo.ts";
import { greetingScene, greetingWords } from "../lib/greetingShare.ts";
import { kitFor } from "../lib/occasion.ts";
import { pageTheme } from "../lib/pageTheme.ts";
import { nightLook } from "../midnight/ambience.ts";
import { midnightFilm } from "../midnight/film.ts";
import { navigate } from "../lib/router.ts";
import { checkNumbers, endLink, linkState, sendVideoTo, SenderError, startLink, unlink, type LinkState, type SenderSession } from "../lib/sender.ts";

const KEPT = "diwali2026:send";

/** The greeting to send: handed over by the page before, and kept for a reload. */
function greetingToSend(): Greeting | null {
  const given = (history.state as { greeting?: Greeting } | null)?.greeting;
  try {
    if (given) sessionStorage.setItem(KEPT, JSON.stringify(given));
    return given ?? (JSON.parse(sessionStorage.getItem(KEPT) ?? "null") as Greeting | null);
  } catch {
    return given ?? null;
  }
}

type Outcome = "waiting" | "checking" | "making" | "sending" | "sent" | "skipped" | "failed";
type Person = Pick<Contact, "name" | "phone">;
type Step = "people" | "link" | "send";
type Progress = Record<string, { outcome: Outcome; note?: string }>;

const field = "h-[3.1rem] w-full rounded-xl bg-night-800/80 px-3.5 text-[1.05rem] font-medium text-ink placeholder:text-ink-faint outline-none";
const card = "rounded-[1.25rem] border border-night-700 bg-night-900/70";
const fieldLabel = "flex flex-col gap-1.5 text-[0.85rem] font-semibold text-ink-dim";

/** "+91 98765 43210" for the home code, else the digits with a plus. */
const shownPhone = (phone: string) => (phone.length === 12 && phone.startsWith("91") ? `+91 ${phone.slice(2, 7)} ${phone.slice(7)}` : `+${phone}`);
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

/** A person's name and number, each in its own field. */
function AddPerson({ code, onCode, onAdd, label }: { code: string; onCode: (code: string) => void; onAdd: (p: Person) => string; label: string }) {
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [error, setError] = useState("");
  const nameRef = useRef<HTMLInputElement>(null);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = cleanText(name, LIMITS.nameMax);
    if (!clean) return setError("Add the name their film should say.");
    const { phone, problem } = normalizePhone(number, code || "91");
    if (problem) return setError(number.trim() ? "Check the number: it doesn't look complete." : "Add their WhatsApp number.");
    const refused = onAdd({ name: clean, phone });
    if (refused) return setError(refused);
    setName("");
    setNumber("");
    setError("");
    nameRef.current?.focus();
  };

  return (
    <form onSubmit={add} noValidate className={`${card} flex flex-col gap-3 p-3.5`}>
      <label className={fieldLabel}>
        Name on their film
        <span className="star-edge block rounded-xl">
          <input ref={nameRef} value={name} onChange={(e) => (setName(e.target.value), setError(""))} maxLength={LIMITS.nameMax} autoComplete="off" enterKeyHint="next" placeholder="Amma" className={field} />
        </span>
      </label>
      <div className="flex gap-2">
        <label className={`${fieldLabel} w-[4.6rem] shrink-0`}>
          Code
          <span className="star-edge flex items-center rounded-xl bg-night-800/80 pl-3 text-[1.05rem] text-ink">
            +
            <input value={code} onChange={(e) => onCode(e.target.value.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" className={`${field} bg-transparent pl-0.5`} />
          </span>
        </label>
        <label className={`${fieldLabel} min-w-0 flex-1`}>
          WhatsApp number
          <span className="star-edge block rounded-xl">
            <input value={number} onChange={(e) => (setNumber(e.target.value), setError(""))} type="tel" autoComplete="off" enterKeyHint="done" placeholder="98765 43210" className={field} />
          </span>
        </label>
      </div>
      {error && (
        <p role="alert" className="text-[0.85rem] text-alert">
          {error}
        </p>
      )}
      <Button type="submit">{label}</Button>
    </form>
  );
}

function PersonRow({ person, children }: { person: Person; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 border-b border-night-800 py-2">
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full border border-night-500 bg-night-800 font-display text-[1.05rem] font-semibold">
        {[...person.name][0]?.toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{person.name}</span>
        <span className="block text-[0.85rem] text-ink-faint">{shownPhone(person.phone)}</span>
      </span>
      {children}
    </li>
  );
}

function Outcome({ state }: { state: Progress[string] | undefined }) {
  const o = state?.outcome ?? "waiting";
  const words: Record<Outcome, string> = {
    waiting: "Waiting",
    checking: "Finding number",
    making: `Making film ${state?.note ?? ""}`,
    sending: "Sending…",
    sent: "Sent",
    skipped: state?.note ?? "Not on WhatsApp",
    failed: state?.note ?? "Not sent",
  };
  const tone = o === "sent" ? "text-starlight" : o === "skipped" || o === "failed" ? "text-alert" : o === "waiting" ? "text-ink-faint" : "text-gold";
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 text-right text-[0.85rem] font-semibold ${tone}`}>
      {o === "sent" && <Check className="size-4" aria-hidden="true" />}
      {words[o]}
    </span>
  );
}

/**
 * Send one greeting to many people from the sender's own WhatsApp, in three steps:
 * add the people, link WhatsApp, and it sends on its own. The number finds the person
 * (numbers not on WhatsApp are skipped); the name is what their film says. The videos
 * are made here, so the page has to stay open.
 */
export default function Send() {
  const [greeting] = useState(greetingToSend);
  const [step, setStep] = useState<Step>("people");
  const [list, setList] = useState<Person[]>([]);
  const [code, setCode] = useState("91");
  const [note, setNote] = useState("");
  const [session, setSession] = useState<SenderSession | null>(null);
  const [link, setLink] = useState<LinkState | null>(null);
  const [phone, setPhone] = useState("");
  const [byPhone, setByPhone] = useState(() => matchMedia("(pointer: coarse)").matches);
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState<Progress>({});
  const [error, setError] = useState("");
  const [canExport, setCanExport] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const [loggedOut, setLoggedOut] = useState(false);
  // The link ended without the Log out button: dropped, unlinked on the phone, or let go by the sender.
  const [lost, setLost] = useState(false);
  const stopper = useRef<AbortController | null>(null);
  const running = useRef(false);
  // The send loop reads the list and progress as they are now: people can be added while it runs.
  const listRef = useRef(list);
  listRef.current = list;
  const progressRef = useRef(progress);
  const sessionRef = useRef(session);
  sessionRef.current = session;
  // The page wears the greeting's film style: its colours, and its world behind.
  const stageRef = useRef<HTMLDivElement>(null);
  const style = filmStyleOf(greeting?.look);
  const sky = useMemo(() => ({ recipientName: "", message: "", seed: greeting?.seed ?? 2027, look: nightLook(style) }), [greeting?.seed, style]);

  const linked = link?.state === "linked";
  const outcomeOf = (p: Person) => progress[p.phone]?.outcome ?? "waiting";
  const sent = list.filter((p) => outcomeOf(p) === "sent").length;
  const toGo = list.filter((p) => !["sent", "skipped"].includes(outcomeOf(p))).length;
  const done = step === "send" && !sending && list.length > 0 && toGo === 0;

  useEffect(() => {
    if (greeting?.occasion !== "diwali") return;
    let leave: (() => void) | undefined;
    let over = false;
    void kitFor(greeting).then((kit) => !over && (leave = kit.enter?.()));
    return () => {
      over = true;
      leave?.();
    };
  }, [greeting]);

  useEffect(() => {
    document.title = "Send to many · New Year 2027";
    void detectExport().then((method) => setCanExport(method !== null));
    // Leaving the page unlinks: no WhatsApp stays linked behind a closed tab.
    const bye = () => sessionRef.current && unlink(sessionRef.current);
    window.addEventListener("pagehide", bye);
    return () => {
      window.removeEventListener("pagehide", bye);
      stopper.current?.abort();
      bye();
    };
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step, done]);

  // Watch the link: the QR code changes, then it connects (or lapses).
  useEffect(() => {
    if (!session) return;
    let over = false;
    let timer: ReturnType<typeof setTimeout>;
    // A link that was linked and ends by itself takes the Log out button with it, so the page
    // says so, and stops sending: nothing more can go from it.
    let wasLinked = false;
    const ended = () => {
      stopper.current?.abort();
      setLost(wasLinked);
    };
    const tick = async () => {
      try {
        const next = await linkState(session);
        if (over) return;
        setLink(next);
        if (next.state === "linked") wasLinked = true;
        if (next.state === "closed") {
          ended();
          unlink(session);
          setSession(null);
          return;
        }
        timer = setTimeout(tick, next.state === "linked" ? 10_000 : 2000);
      } catch (err) {
        if (over) return;
        if (err instanceof SenderError && err.status === 404) {
          ended();
          setLink(null);
          setSession(null);
          return;
        }
        timer = setTimeout(tick, 4000);
      }
    };
    void tick();
    return () => {
      over = true;
      clearTimeout(timer);
    };
  }, [session]);

  // A warning before closing the tab mid-send.
  useEffect(() => {
    if (!sending) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sending]);

  const mark = (p: Person, outcome: Outcome, why?: string) => {
    progressRef.current = { ...progressRef.current, [p.phone]: { outcome, note: why } };
    setProgress(progressRef.current);
  };

  const disconnect = () => {
    if (sessionRef.current) unlink(sessionRef.current);
    setSession(null);
    setLink(null);
  };

  /** The Log out button: stop sending and unlink, and say so only once it has happened. */
  const logOut = async () => {
    const current = sessionRef.current;
    if (!current) return;
    stopper.current?.abort();
    setLeaving(true);
    setError("");
    try {
      await endLink(current).catch((err: unknown) => {
        if (!(err instanceof SenderError && err.status === 404)) throw err; // already gone
      });
      setSession(null);
      setLink(null);
      setLoggedOut(true);
      if (step === "link") setStep("people");
    } catch {
      setError("Couldn't log out from here. Try again, or on your phone: WhatsApp → Linked devices → tap the newest device → Log out.");
    } finally {
      setLeaving(false);
    }
  };

  /** Find each number, and send as soon as it is found. Runs until nobody is left. */
  const run = async () => {
    const current = sessionRef.current;
    if (!greeting || !current || running.current) return;
    running.current = true;
    const stop = new AbortController();
    stopper.current = stop;
    setStep("send");
    setSending(true);
    setError("");
    // One more try for anyone a stop or a failure left behind.
    listRef.current.forEach((p) => progressRef.current[p.phone]?.outcome === "failed" && mark(p, "waiting"));
    const lock = await navigator.wakeLock?.request("screen").catch(() => null);
    // Two people called the same share one video.
    const videos = new Map<string, Blob>();
    const waiting = () => listRef.current.filter((p) => (progressRef.current[p.phone]?.outcome ?? "waiting") === "waiting");
    let now: Person | undefined;
    try {
      const kit = await kitFor(greeting);
      while (!stop.signal.aborted && (now = waiting()[0])) {
        const person = now;
        mark(person, "checking");
        const { found } = await checkNumbers(current, [person.phone]);
        if (!found[person.phone]) {
          mark(person, "skipped", "Not on WhatsApp");
          continue;
        }
        const theirs = { ...greeting, recipientName: person.name };
        let video = videos.get(person.name);
        if (!video) {
          mark(person, "making", "0%");
          video = (await exportGreetingVideo(greetingScene(theirs), (f) => mark(person, "making", `${Math.round(f * 100)}%`), stop.signal, kit.film)).blob;
        }
        if (waiting().some((o) => o.name === person.name)) videos.set(person.name, video);
        else videos.delete(person.name);
        if (stop.signal.aborted) break;
        mark(person, "sending");
        const result = await sendVideoTo(current, person.phone, video, greetingWords(theirs, kit, true).caption);
        mark(person, result.status, result.note || undefined);
      }
      // All done: give their WhatsApp back straight away.
      if (!stop.signal.aborted) disconnect();
    } catch (err) {
      // After a stop or a log out, a request cut short is not an error.
      if (!(err instanceof ExportCancelled) && !stop.signal.aborted) setError((err as Error).message);
    } finally {
      if (now && ["checking", "making", "sending"].includes(progressRef.current[now.phone]?.outcome ?? "")) mark(now, "waiting");
      setSending(false);
      stopper.current = null;
      running.current = false;
      void lock?.release().catch(() => {});
    }
  };

  // Linked: sending starts by itself.
  useEffect(() => {
    if (linked && step === "link" && canExport) void run();
  }, [linked, step, canExport]);

  const add = (p: Person) => {
    if (list.some((o) => o.phone === p.phone)) return "That number is already on the list.";
    if (list.length >= MAX_CONTACTS) return `One send goes to at most ${MAX_CONTACTS} people.`;
    listRef.current = [...list, p];
    setList(listRef.current);
    setNote("");
    return "";
  };

  const remove = (p: Person) => setList(list.filter((o) => o.phone !== p.phone));

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 500_000) return setNote("That file is too big. Keep it to the people you're sending to.");
    const rows = parseContacts(await file.text(), code || "91");
    const have = new Set(listRef.current.map((p) => p.phone));
    const fresh = rows.filter((r) => r.phone && !have.has(r.phone)).map(({ name, phone }) => ({ name, phone }));
    const fit = fresh.slice(0, MAX_CONTACTS - listRef.current.length);
    listRef.current = [...listRef.current, ...fit];
    setList(listRef.current);
    const left = rows.length - fit.length;
    setNote(`Added ${people(fit.length)}.${left ? ` Left out ${left}: no name or number, listed twice, or over ${MAX_CONTACTS}.` : ""}`);
  };

  const connect = async () => {
    setError("");
    setLoggedOut(false);
    setLost(false);
    setLink({ state: "starting" });
    const digits = phone.replace(/\D/g, "");
    try {
      setSession(await startLink(byPhone ? (!phone.trim().startsWith("+") && digits.length === 10 ? code + digits : phone) : undefined));
    } catch (err) {
      setLink(null);
      setError((err as Error).message);
    }
  };

  const back = () => {
    if (step === "link") {
      disconnect();
      setStep("people");
    } else if (greeting) navigate(greetingPath(greeting.id, greeting.branding?.businessName), { greeting });
    else navigate("/");
  };

  /** Start over with a fresh list. */
  const more = () => {
    progressRef.current = {};
    listRef.current = [];
    setProgress({});
    setList([]);
    setError("");
    setStep("people");
  };

  const at = step === "people" ? 0 : step === "link" ? 1 : 2;

  return (
    <div className="style-themed relative min-h-dvh overflow-x-clip bg-night-950 text-ink" style={pageTheme(style)}>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0">
        <SceneCanvas mode="stage" film={midnightFilm} data={sky} stageRef={stageRef} />
        {/* The night steps back behind the fields and the list, so they read clearly. */}
        <div className={`absolute inset-0 bg-night-950 transition-opacity duration-500 ${done ? "opacity-25" : "opacity-55"}`} />
      </div>
      <main className="relative px-5 pb-8 pt-3">
      <div ref={stageRef} aria-hidden="true" className="pointer-events-none invisible absolute inset-x-0 top-6 mx-auto aspect-[9/16] w-[min(17rem,70vw)]" />
      <div className="relative mx-auto flex max-w-[27rem] flex-col gap-4">
        {!sending && (
          <button type="button" onClick={back} className="inline-flex min-h-11 items-center gap-1 self-start text-[0.92rem] text-ink-dim hover:text-starlight">
            <ChevronLeft className="size-4" aria-hidden="true" />
            Back
          </button>
        )}

        {greeting && (
          <ol aria-label="Steps" className={`grid grid-cols-3 gap-2 ${sending ? "mt-3" : ""}`}>
            {["People", "WhatsApp", "Sending"].map((label, i) => (
              <li
                key={label}
                aria-current={i === at ? "step" : undefined}
                className={`border-t-[3px] pt-1.5 text-[0.82rem] font-semibold transition-colors duration-500 ${i === at ? "border-gold text-ink" : i < at ? "border-starlight text-ink" : "border-night-700 text-ink-faint"}`}
              >
                {label}
              </li>
            ))}
          </ol>
        )}

        {linked && (
          <div className={`${card} flex items-center gap-2.5 py-1.5 pl-3.5 pr-1.5`}>
            <ShieldCheck className="size-5 shrink-0 text-gold" strokeWidth={1.8} aria-hidden="true" />
            <span className="min-w-0 flex-1 text-[0.92rem] font-medium">Your WhatsApp is linked</span>
            <Button onClick={() => void logOut()} disabled={leaving} className="min-h-11 shrink-0 px-4">
              <LogOut className="size-4" strokeWidth={1.8} aria-hidden="true" />
              {leaving ? "Logging out…" : "Log out"}
            </Button>
          </div>
        )}
        {loggedOut && (
          <p role="status" className={`${card} p-3.5 text-[0.92rem] text-ink-dim`}>
            <strong className="text-ink">Logged out.</strong> We can't send anything from your WhatsApp now. You can check this on your phone under Linked devices.
          </p>
        )}
        {lost && !linked && !loggedOut && (
          <p role="status" className={`${card} p-3.5 text-[0.92rem] text-ink-dim`}>
            <strong className="text-ink">Your WhatsApp is unlinked.</strong> The link ended, so we can't send anything from it now. If your phone still lists it under Linked devices, you can log it out there.
          </p>
        )}
        {linked && error && step === "people" && (
          <p role="alert" className="text-alert">
            {error}
          </p>
        )}

        {!done && (
          <header className="flex flex-col gap-1.5">
            <h1 className="font-display text-[2rem] font-semibold leading-[1.05] text-starlight text-balance">
              {!greeting ? "Send to many" : step === "people" ? "Who gets your film?" : step === "link" ? "Scan once" : sending ? "Sending…" : "Paused"}
            </h1>
            <p className="text-[0.95rem] text-ink-dim text-pretty">
              {!greeting
                ? "Make your film first, then choose “Send to many people” from it."
                : step === "people"
                  ? "We find each person by their number. The name is what their film says."
                  : step === "link"
                    ? "Sending starts by itself as soon as you're linked."
                    : sending
                      ? "Keep this page open. Each number is matched, then sent on its own."
                      : `${people(toGo)} still to go.`}
            </p>
          </header>
        )}

        {!greeting ? (
          <Button variant="flame" onClick={() => navigate("/")}>
            Make a New Year greeting
          </Button>
        ) : step === "people" ? (
          <div key="people" className="swap-in flex flex-col gap-4">
            <AddPerson code={code} onCode={setCode} onAdd={add} label="Add person" />
            <label className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full border border-dashed border-night-500 px-5 text-[0.95rem] font-semibold hover:bg-night-800">
              <FileUp className="size-4" aria-hidden="true" />
              Upload a CSV file instead
              <input
                type="file"
                accept=".csv,.txt,text/csv,text/plain"
                className="sr-only"
                onChange={(e) => {
                  void readFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <p aria-live="polite" className="text-[0.85rem] text-ink-dim empty:hidden">
              {note}
            </p>
            {list.length > 0 && (
              <section aria-label="Your list">
                <h2 className="text-[0.82rem] font-semibold text-ink-faint">{people(list.length)} on your list</h2>
                <ul>
                  {list.map((p) => (
                    <PersonRow key={p.phone} person={p}>
                      <button type="button" onClick={() => remove(p)} aria-label={`Remove ${p.name}`} className="grid size-11 shrink-0 place-items-center rounded-full text-ink-dim hover:bg-night-800 hover:text-starlight">
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </PersonRow>
                  ))}
                </ul>
              </section>
            )}
            <div className="sticky bottom-3 z-10">
              <Button variant="flame" className="w-full" disabled={!list.length} onClick={() => setStep("link")}>
                {linked ? "Next: send" : "Next: link WhatsApp"}
              </Button>
            </div>
          </div>
        ) : step === "link" ? (
          <div key="link" className="swap-in flex flex-col gap-4">
            {!canExport && <p className="text-alert">This browser can't make the video. Open this page in Chrome or Safari.</p>}
            {link && link.state !== "closed" && link.state !== "linked" ? (
              <div className={`${card} flex flex-col items-center gap-3.5 p-5 text-center`}>
                {link.state === "qr" && (
                  <>
                    <img src={link.qr.startsWith("data:") ? link.qr : undefined} alt="QR code to link WhatsApp" className="size-60 rounded-2xl bg-white p-2.5" />
                    <p className="text-[0.95rem] text-ink-dim">
                      On your phone: <strong className="text-ink">WhatsApp → Linked devices → Link a device</strong>
                    </p>
                  </>
                )}
                {link.state === "code" && (
                  <>
                    <p className="font-display text-[2.3rem] font-semibold tracking-[0.18em] text-gold">{link.code}</p>
                    <p className="text-[0.95rem] text-ink-dim">
                      On your phone: <strong className="text-ink">WhatsApp → Linked devices → Link a device → Link with phone number instead</strong>. Type this code, then come back here.
                    </p>
                  </>
                )}
                <p role="status" className="text-[0.85rem] text-ink-faint">
                  {link.state === "starting" ? "Asking WhatsApp…" : "Waiting for your phone…"}
                </p>
                <Button variant="quiet" onClick={disconnect}>
                  Cancel
                </Button>
              </div>
            ) : !linked ? (
              <div className={`${card} flex flex-col gap-3 p-4`}>
                {link?.state === "closed" && <p className="text-alert">{link.note}</p>}
                {byPhone && (
                  <label className={fieldLabel}>
                    Your own WhatsApp number
                    <span className="star-edge block rounded-xl">
                      <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" placeholder="98765 43210" className={field} />
                    </span>
                  </label>
                )}
                <Button variant="flame" onClick={() => void connect()} disabled={!canExport || (byPhone && phone.replace(/\D/g, "").length < 8)}>
                  {byPhone ? <Smartphone className="size-5" aria-hidden="true" /> : <QrCode className="size-5" aria-hidden="true" />}
                  {byPhone ? "Get my code" : "Show the QR code"}
                </Button>
                <Button variant="quiet" onClick={() => setByPhone(!byPhone)}>
                  {byPhone ? "I can scan a QR code instead" : "I'm on the same phone: give me a code"}
                </Button>
              </div>
            ) : null}
            {error && (
              <p role="alert" className="text-alert">
                {error}
              </p>
            )}
            <div className={`${card} flex items-center gap-3 p-3.5`}>
              <span className="font-display text-[1.8rem] font-semibold text-starlight">{list.length}</span>
              <span className="min-w-0 flex-1 truncate text-[0.9rem] text-ink-dim">
                {list.length === 1 ? "person" : "people"} will get it: {list.map((p) => p.name).join(", ")}
              </span>
            </div>
            <p className="text-[0.82rem] leading-snug text-ink-faint text-pretty">
              By linking, you confirm these people know you. This isn't an official WhatsApp feature, and WhatsApp can restrict numbers that send in bulk. We don't read your chats, and unlink when the sending is done.
            </p>
          </div>
        ) : (
          <div key="send" className="swap-in flex flex-col gap-4">
            {done ? (
              <div className="flex flex-col items-center gap-2 pb-2 pt-4 text-center">
                <span aria-hidden="true" className="mb-1 grid size-20 place-items-center rounded-full bg-night-800 text-gold">
                  <Check className="size-10" strokeWidth={2.6} />
                </span>
                <h1 className="font-display text-[2.2rem] font-semibold text-starlight">
                  {sent} {sent === 1 ? "film" : "films"} sent
                </h1>
                <p role="status" className="text-ink-dim">
                  {list.length - sent > 0 ? `${people(list.length - sent)} skipped: not on WhatsApp. ` : ""}Your WhatsApp is unlinked.
                </p>
              </div>
            ) : (
              <div className={`${card} flex flex-col gap-3 p-4`}>
                <p className="flex items-baseline gap-2">
                  <span className="font-display text-[2.6rem] font-semibold leading-none text-gold">{sent}</span>
                  <span className="text-ink-dim">of {list.length} sent</span>
                </p>
                <div role="progressbar" aria-label="Sent" aria-valuenow={sent} aria-valuemin={0} aria-valuemax={list.length} className="h-2 overflow-hidden rounded-full bg-night-700">
                  <div className="h-full rounded-full bg-gold transition-[width] duration-700" style={{ width: `${list.length ? ((list.length - toGo) / list.length) * 100 : 0}%` }} />
                </div>
              </div>
            )}
            {error && (
              <p role="alert" className="text-alert">
                {error}
              </p>
            )}
            <ul>
              {list.map((p) => (
                <PersonRow key={p.phone} person={p}>
                  <Outcome state={progress[p.phone]} />
                </PersonRow>
              ))}
            </ul>
            {done ? (
              <>
                <Button variant="flame" onClick={more}>
                  Send to more people
                </Button>
                <Button onClick={back}>Back to your film</Button>
              </>
            ) : sending ? (
              <>
                <details className="flex flex-col">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-center rounded-full border border-night-500 font-semibold hover:bg-night-800">Add one more person</summary>
                  <div className="pt-3">
                    <AddPerson code={code} onCode={setCode} onAdd={add} label="Add and send" />
                  </div>
                </details>
                <Button variant="quiet" onClick={() => stopper.current?.abort()}>
                  Stop sending
                </Button>
              </>
            ) : linked ? (
              <Button variant="flame" onClick={() => void run()}>
                Send the rest ({toGo})
              </Button>
            ) : (
              <Button variant="flame" onClick={() => setStep("link")}>
                Link again to send the rest
              </Button>
            )}
          </div>
        )}
        <MakerMark className="mt-2 self-center" />
      </div>
      </main>
    </div>
  );
}
