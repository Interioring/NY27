import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, FileDown, FileUp, LogOut, QrCode, ShieldCheck, Smartphone, TriangleAlert, X } from "lucide-react";
import { contactsCsv, decodeCsv, MAX_CONTACTS, MAX_LIST, NO_NAME_COLUMN, NO_NUMBER, normalizePhone, parseContacts, type Contact } from "../../shared/contacts.ts";
import { cleanText, greetingPath, LIMITS, type Greeting } from "../../shared/greeting.ts";
import { SceneCanvas } from "../components/SceneCanvas.tsx";
import { Button, MakerMark, ProgressLine, StepNumber } from "../components/ui.tsx";
import { DraftField, fieldInput } from "../components/DraftField.tsx";
import { BackButton, GoButton } from "../components/StudioButtons.tsx";
import { filmStyleOf } from "../../shared/filmStyles.ts";
import { detectExport, ExportCancelled, exportGreetingVideo, type ExportResult } from "../export/exportVideo.ts";
import { greetingScene, greetingWords } from "../lib/greetingShare.ts";
import { kitFor } from "../lib/occasion.ts";
import { pageTheme } from "../lib/pageTheme.ts";
import { usePageChrome } from "../lib/usePageChrome.ts";
import { downloadBlob, isInAppBrowser } from "../lib/share.ts";
import { nightLook } from "../midnight/ambience.ts";
import { midnightFilm } from "../midnight/film.ts";
import { navigate } from "../lib/router.ts";
import { BUSINESS_PATH } from "../lib/business.ts";
import { checkNumbers, endLink, linkState, sendVideoTo, SenderError, startLink, unlink, type LinkState, type SenderSession } from "../lib/sender.ts";
import { videosSettled } from "../lib/videoStore.ts";

const KEPT = "diwali2026:send";
const TITLE = "Send to many · New Year 2027";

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
/** What is typed in the form and not on the list yet. */
type Draft = { name: string; number: string };
const EMPTY: Draft = { name: "", number: "" };
type Progress = Record<string, { outcome: Outcome; note?: string }>;

// Nothing here is a raised card (as in the business studio): panels float on the night, parted by
// the site's floor line where they need one; fields are the studio's gallery floor (DraftField).
const card = "floor floor-top pt-4";
// A ring control, like the site's own (`Button`), for a label that wraps a file input.
const ringLabel =
  "star-ring inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-night-900/40 px-5 text-[0.98rem] font-semibold text-ink transition-[transform,background-color,color,box-shadow] duration-300 ease-[var(--ease-spring)] hover:scale-[1.03] hover:bg-night-700/70 hover:text-starlight focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--color-gold)] active:scale-[0.97]";

/** "+91 98765 43210" for the home code, else the digits with a plus. */
const shownPhone = (phone: string) => (phone.length === 12 && phone.startsWith("91") ? `+91 ${phone.slice(2, 7)} ${phone.slice(7)}` : `+${phone}`);
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;
/** For a list longer than a day's sends: who goes today, and what to do about the rest. "" when all go today. */
function dayPlan(n: number): string {
  const rest = n - MAX_CONTACTS;
  if (rest <= 0) return "";
  return `The first ${MAX_CONTACTS} go today. When they're done, save the ${rest === 1 ? "last one" : `other ${rest}`} as a file and upload it tomorrow${rest > MAX_CONTACTS ? `: ${MAX_CONTACTS} go each day` : ""}.`;
}

/** A person's name and number, each in its own field. While `asked` is above 0 its button is lit: tap this first. */
function AddPerson({
  code,
  onCode,
  draft,
  onDraft,
  onAdd,
  label,
  asked = 0,
}: {
  code: string;
  onCode: (code: string) => void;
  draft: Draft;
  onDraft: (draft: Draft) => void;
  onAdd: (p: Person) => string;
  label: string;
  asked?: number;
}) {
  const { name, number } = draft;
  // The problem, and the field it belongs to (that field turns coral and takes focus).
  const [error, setErrorAt] = useState<{ at: "name" | "number" | "form"; text: string } | null>(null);
  const setError = (text = "", at: "name" | "number" | "form" = "form") => {
    setErrorAt(text ? { at, text } : null);
    if (text && at !== "form") requestAnimationFrame(() => document.getElementById(`${uid}-${at}`)?.focus());
  };
  const nameRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const uid = useId();

  // Bring the button into view, clear of the bar at the foot, and put the keyboard on it.
  useEffect(() => {
    if (!asked) return;
    buttonRef.current?.focus({ preventScroll: true });
    buttonRef.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [asked]);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = cleanText(name, LIMITS.nameMax);
    if (!clean) return setError("Add the name their film should say.", "name");
    const { phone, problem } = normalizePhone(number, code || "91");
    if (problem) return setError(number.trim() ? "Check the number: it doesn't look complete." : "Add their WhatsApp number.", "number");
    const refused = onAdd({ name: clean, phone });
    if (refused) return setError(refused);
    onDraft(EMPTY);
    setError("");
    nameRef.current?.focus();
  };

  return (
    <form onSubmit={add} noValidate className="flex flex-col gap-5">
      <DraftField id={`${uid}-name`} label="Name on their film" error={error?.at === "name" ? error.text : undefined}>
        <input id={`${uid}-name`} ref={nameRef} value={name} onChange={(e) => (onDraft({ name: e.target.value, number }), setError(""))} maxLength={LIMITS.nameMax} autoComplete="off" enterKeyHint="next" placeholder="e.g. Amma" aria-invalid={error?.at === "name"} aria-describedby={error?.at === "name" ? `${uid}-name-error` : undefined} className={fieldInput} />
      </DraftField>
      <div className="flex gap-4">
        <DraftField id={`${uid}-code`} label="Code" className="w-[4.6rem] shrink-0">
          <span className="mt-1.5 flex items-baseline text-[1.12rem] font-medium leading-snug text-starlight">
            <span aria-hidden="true">+</span>
            <input id={`${uid}-code`} value={code} onChange={(e) => onCode(e.target.value.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" className={`${fieldInput} !mt-0 pl-0.5`} />
          </span>
        </DraftField>
        <DraftField id={`${uid}-number`} label="WhatsApp number" className="min-w-0 flex-1" error={error?.at === "number" ? error.text : undefined}>
          <input id={`${uid}-number`} value={number} onChange={(e) => (onDraft({ name, number: e.target.value }), setError(""))} type="tel" autoComplete="off" enterKeyHint="done" placeholder="e.g. 98765 43210" aria-invalid={error?.at === "number"} aria-describedby={error?.at === "number" ? `${uid}-number-error` : undefined} className={fieldInput} />
        </DraftField>
      </div>
      {error?.at === "form" && (
        <p role="alert" className="-mt-2 text-[0.88rem] text-alert">
          {error.text}
        </p>
      )}
      <Button ref={buttonRef} type="submit" className={`scroll-mb-48 self-start ${asked ? "is-asked" : ""}`}>
        {label}
      </Button>
    </form>
  );
}

function PersonRow({ person, children }: { person: Person; children: React.ReactNode }) {
  return (
    <li className="floor flex items-center gap-3 py-2.5">
      <span aria-hidden="true" className="star-ring grid size-10 shrink-0 place-items-center rounded-full font-display text-[1.05rem] font-semibold text-starlight">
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

/** How many left-out rows show before "Show all". */
const LEFT_SHOWN = 5;

/** The file's rows that aren't on the list, each with its reason, so they can be put right. */
function LeftOut({ rows, over }: { rows: Contact[]; over: number }) {
  const [all, setAll] = useState(false);
  if (!rows.length && !over) return null;
  return (
    <section aria-label="Left out of your list">
      <h2 className="text-[0.82rem] font-semibold text-ink-faint">{rows.length + over} left out</h2>
      <ul>
        {(all ? rows : rows.slice(0, LEFT_SHOWN)).map((r) => (
          <li key={r.row} className="floor py-2">
            <span className="block truncate font-semibold">{r.name || r.written || "No name"}</span>
            <span className="line-clamp-2 text-[0.85rem] text-ink-dim [overflow-wrap:anywhere]">
              Row {r.row}: {r.problem}
            </span>
          </li>
        ))}
      </ul>
      {!all && rows.length > LEFT_SHOWN && (
        <Button variant="quiet" onClick={() => setAll(true)}>
          Show all {rows.length}
        </Button>
      )}
      {over > 0 && (
        <p className="pt-2 text-[0.85rem] text-ink-dim">
          {rows.length > 0 ? `${over} more` : people(over)} didn't fit: a list holds at most {MAX_LIST} people.
        </p>
      )}
    </section>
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
  const [draft, setDraft] = useState(EMPTY);
  // How many times Next was tapped with someone still to add; 0 once they type or add.
  const [asked, setAsked] = useState(0);
  // What came of the CSV file: how many were added, or why it couldn't be read; and the rows left out.
  const [note, setNote] = useState("");
  const [unread, setUnread] = useState("");
  const [leftOut, setLeftOut] = useState<{ rows: Contact[]; over: number; upload: number }>({ rows: [], over: 0, upload: 0 });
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
  // Today's sends are used up, with people still to go. They are never stored: the page offers them as a file.
  const [limited, setLimited] = useState(false);
  const [saved, setSaved] = useState(false);
  // Back was tapped with that file not saved yet: it asks once.
  const [leaveAsked, setLeaveAsked] = useState(false);
  // They waited in line, and their place has come: until they are linked, the tab's title says so.
  const [turn, setTurn] = useState(false);
  // Who this link has looked up: the sender looks up MAX_CONTACTS people for each link.
  const tried = useRef({ link: "", phones: new Set<string>() });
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
  usePageChrome(style);
  const sky = useMemo(() => ({ recipientName: "", message: "", seed: greeting?.seed ?? 2027, look: nightLook(style) }), [greeting?.seed, style]);

  const linked = link?.state === "linked";
  const inLine = link?.state === "waiting";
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
    document.title = TITLE;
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
    let wasInLine = false;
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
        const cameUp = wasInLine;
        setTurn((was) => (was || cameUp) && !["waiting", "linked", "closed"].includes(next.state));
        wasInLine = next.state === "waiting";
        if (next.state === "closed") {
          ended();
          unlink(session);
          setSession(null);
          return;
        }
        timer = setTimeout(tick, next.state === "linked" ? 10_000 : next.state === "waiting" ? 4000 : 2000);
      } catch (err) {
        if (over) return;
        if (err instanceof SenderError && err.status === 404) {
          ended();
          if (wasInLine) setError("Your place in line has ended. Start again to join it.");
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
      setTurn(false);
    };
  }, [session]);

  // In line: the screen stays awake until they are linked, because a phone that sleeps is passed over.
  // The browser lets go of the screen whenever the page is hidden, so it is asked again on coming back.
  const awake = inLine || turn;
  useEffect(() => {
    if (!awake) return;
    let over = false;
    let lock: WakeLockSentinel | null | undefined;
    const hold = async () => {
      if (document.visibilityState !== "visible") return;
      const got = await navigator.wakeLock?.request("screen").catch(() => null);
      if (over) void got?.release().catch(() => {});
      else lock = got;
    };
    void hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release().catch(() => {});
    };
  }, [awake]);

  useEffect(() => {
    if (!turn) return;
    document.title = `It's your turn · ${TITLE}`;
    return () => {
      document.title = TITLE;
    };
  }, [turn]);

  // A warning before closing the tab mid-send, or with people left who aren't saved to a file yet.
  const unsaved = limited && !saved;
  useEffect(() => {
    if (!sending && !unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sending, unsaved]);

  const mark = (p: Person, outcome: Outcome, why?: string) => {
    const was = progressRef.current[p.phone];
    if (was?.outcome === outcome && was.note === why) return; // the same percent again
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
    setLimited(false);
    setSaved(false);
    setLeaveAsked(false);
    if (tried.current.link !== current.id) tried.current = { link: current.id, phones: new Set() };
    // One more try for anyone a stop or a failure left behind.
    listRef.current.forEach((p) => progressRef.current[p.phone]?.outcome === "failed" && mark(p, "waiting"));
    const lock = await navigator.wakeLock?.request("screen").catch(() => null);
    // Two people called the same share one video.
    const videos = new Map<string, ExportResult>();
    const waiting = () => listRef.current.filter((p) => (progressRef.current[p.phone]?.outcome ?? "waiting") === "waiting");
    let now: Person | undefined;
    try {
      const kit = await kitFor(greeting);
      while (!stop.signal.aborted && (now = waiting()[0])) {
        const person = now;
        const { phones } = tried.current;
        if (!phones.has(person.phone) && phones.size >= MAX_CONTACTS) {
          setLimited(true);
          break;
        }
        phones.add(person.phone);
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
          await videosSettled(stop.signal); // the greeting's own video, if it is still being made
          video = await exportGreetingVideo(greetingScene(theirs), (f) => mark(person, "making", `${Math.round(f * 100)}%`), stop.signal, kit.film);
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
      // The sender counts the day's videos for each WhatsApp number, across links: 429 is that limit.
      if (err instanceof SenderError && err.status === 429) {
        setLimited(true);
        disconnect();
      }
      // After a stop or a log out, a request cut short is not an error.
      else if (!(err instanceof ExportCancelled) && !stop.signal.aborted) setError((err as Error).message);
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
    if (list.length >= MAX_LIST) return `A list holds at most ${MAX_LIST} people.`;
    listRef.current = [...list, p];
    setList(listRef.current);
    setNote("");
    setUnread("");
    // Put right by hand: a row left out of the file for its name or number is on the list now.
    setLeftOut((was) => ({ ...was, rows: was.rows.filter((r) => r.name !== p.name && normalizePhone(r.written, code || "91").phone !== p.phone) }));
    return "";
  };

  // Next with nobody added, or with someone typed and not added, who would be left out without a word.
  const typed = Boolean(draft.name.trim() || draft.number.trim());
  const typedName = cleanText(draft.name, LIMITS.nameMax);
  const askText = !typed
    ? "Nobody is on your list yet. Type their name and number, then tap “Add person”."
    : list.length === 0
      ? `Tap “Add person” first, to put ${typedName || "them"} on your list.`
      : `${typedName || "This person"} isn't on your list yet. Tap “Add person”, or clear the fields to go on without them.`;
  const next = () => (typed || !list.length ? setAsked(asked + 1) : setStep("link"));

  const remove = (p: Person) => setList(list.filter((o) => o.phone !== p.phone));

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    const result = (added: string, problem = "", rows: Contact[] = [], over = 0) => {
      setNote(added);
      setUnread(problem);
      setLeftOut((was) => ({ rows, over, upload: was.upload + 1 }));
    };
    if (file.size > 500_000) return result("", "That file is too big. Keep it to the people you're sending to.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (String.fromCharCode(...bytes.subarray(0, 4)) === "PK\u0003\u0004") return result("", "That's an Excel file. In Excel, choose File → Save As → “CSV UTF-8”, then upload the new file.");
    const rows = parseContacts(decodeCsv(bytes), code || "91");
    if (!rows.length) return result("", "There's nobody in that file.");
    if (rows.some((r) => r.problem === NO_NAME_COLUMN)) return result("", "We couldn't tell which column holds the names. Give the columns the headings “Name” and “Phone”, then upload the file again.");
    if (rows.every((r) => r.problem === NO_NUMBER)) return result("", "We couldn't find any phone numbers in that file. Give their column the heading “Phone”, then upload the file again.");
    const have = new Set(listRef.current.map((p) => p.phone));
    const left = rows.map((r) => (have.has(r.phone) ? { ...r, problem: "already on your list" } : r)).filter((r) => r.problem);
    const fresh = rows.filter((r) => r.phone && !have.has(r.phone)).map(({ name, phone }) => ({ name, phone }));
    const fit = fresh.slice(0, MAX_LIST - listRef.current.length);
    listRef.current = [...listRef.current, ...fit];
    setList(listRef.current);
    result(`Added ${people(fit.length)}.`, "", left, fresh.length - fit.length);
  };

  const restFile = `people-to-send-${toGo}.csv`;
  /** Everyone who hasn't got it, as a file to upload another day (never those it was sent to, or who aren't on WhatsApp). */
  const saveRest = () => {
    const rest = list.filter((p) => !["sent", "skipped"].includes(outcomeOf(p)));
    downloadBlob(new Blob([contactsCsv(rest)], { type: "text/csv;charset=utf-8" }), restFile);
    setSaved(true);
  };

  const connect = async () => {
    setLoggedOut(false);
    setLost(false);
    // Read the way everyone else's number is, and sent with its + so the sender can't read it as another.
    const own = byPhone ? normalizePhone(phone, code || "91") : null;
    if (own?.problem) {
      setLink(null);
      return setError("That doesn't look like a WhatsApp number.");
    }
    setError("");
    setLink({ state: "starting" });
    try {
      setSession(await startLink(own ? `+${own.phone}` : undefined));
    } catch (err) {
      setLink(null);
      setError((err as Error).message);
    }
  };

  // Opened by a "Send to many" button in this visit (not a reload or a pasted link): Back returns there.
  const cameFrom = useRef(Boolean((history.state as { cameFrom?: boolean } | null)?.cameFrom));
  const back = () => {
    if (unsaved && !leaveAsked) setLeaveAsked(true);
    else if (step === "link") {
      disconnect();
      setStep("people");
    } else if (cameFrom.current) {
      // Back to the very page "Send to many" was opened from (the greeting page, or step 3 of the
      // business studio), as the browser's own Back would: the user's request, 21 Dec 2026.
      history.back();
    } else if (greeting?.branding) {
      // A business's film: its studio's last step, "Your film is ready" (the studio reads the entry).
      navigate(BUSINESS_PATH, { screen: "share", wi: 0, greeting });
    } else if (greeting) navigate(greetingPath(greeting.id, greeting.branding?.businessName), { greeting });
    else navigate("/");
  };

  /** Start over with a fresh list. */
  const more = () => {
    progressRef.current = {};
    listRef.current = [];
    setProgress({});
    setList([]);
    setNote("");
    setUnread("");
    setLeftOut({ rows: [], over: 0, upload: 0 });
    setDraft(EMPTY);
    setError("");
    setLimited(false);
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
          <BackButton onClick={back} className="self-start" />
        )}

        {greeting && (
          <nav aria-label="Steps" className={sending ? "mt-3" : ""}>
            <ol className="flex items-center gap-2">
              {["People", "WhatsApp", "Sending"].map((label, i) => (
                <li key={label} aria-current={i === at ? "step" : undefined} className="flex min-w-0 flex-1 items-center gap-2 last:flex-none">
                  <span className="inline-flex min-h-8 shrink-0 items-center gap-2">
                    <StepNumber n={i + 1} active={i === at} />
                    <span className={`text-[0.88rem] font-medium transition-colors duration-500 ${i === at ? "text-ink" : i < at ? "text-ink-dim" : "text-ink-faint"}`}>
                      {i === at && <span className="sr-only">Step {i + 1} of 3: </span>}
                      {label}
                    </span>
                  </span>
                  {i < 2 && <span aria-hidden="true" className={`floor-line min-w-3 flex-1 ${i < at ? "is-done" : ""}`} />}
                </li>
              ))}
            </ol>
          </nav>
        )}

        {linked && (
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="size-5 shrink-0 text-gold" strokeWidth={1.8} aria-hidden="true" />
            <span className="min-w-0 flex-1 text-[0.92rem] font-medium">Your WhatsApp is linked</span>
            <Button onClick={() => void logOut()} disabled={leaving} className="min-h-11 shrink-0 px-4">
              <LogOut className="size-4" strokeWidth={1.8} aria-hidden="true" />
              {leaving ? "Logging out…" : "Log out"}
            </Button>
          </div>
        )}
        {loggedOut && (
          <p role="status" className={`${card} text-[0.92rem] text-ink-dim`}>
            <strong className="text-ink">Logged out.</strong> We can't send anything from your WhatsApp now. You can check this on your phone under Linked devices.
          </p>
        )}
        {lost && !linked && !loggedOut && (
          <p role="status" className={`${card} text-[0.92rem] text-ink-dim`}>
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
              {!greeting ? "Send to many" : step === "people" ? "Who gets your film?" : step === "link" ? (inLine ? "You're in line" : "Scan once") : sending ? "Sending…" : limited ? "That's all for today" : "Paused"}
            </h1>
            <p className="text-[0.95rem] text-ink-dim text-pretty">
              {!greeting
                ? "Make your film first, then choose “Send to many people” from it."
                : step === "people"
                  ? "We find each person by their number. The name is what their film says."
                  : step === "link"
                    ? inLine
                      ? "Many people are sending just now. Your turn comes by itself."
                      : "Sending starts by itself as soon as you're linked."
                    : sending
                      ? `Keep this page open. Each number is matched, then sent on its own.${list.length > MAX_CONTACTS ? ` We stop at ${MAX_CONTACTS} today.` : ""}`
                      : limited
                        ? `${people(toGo)} still to go. To protect your number, we stop at ${MAX_CONTACTS} a day.`
                      : `${people(toGo)} still to go.`}
            </p>
          </header>
        )}

        {!greeting ? (
          <GoButton onClick={() => navigate("/")}>Make a New Year greeting</GoButton>
        ) : step === "people" ? (
          <div key="people" onInput={() => setAsked(0)} onSubmit={() => setAsked(0)} className="swap-in flex flex-col gap-4">
            <AddPerson code={code} onCode={setCode} draft={draft} onDraft={setDraft} onAdd={add} label="Add person" asked={asked} />
            <label className={`${ringLabel} self-start`}>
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
            <p role="alert" className="text-[0.92rem] text-alert text-pretty empty:hidden">
              {unread}
            </p>
            <LeftOut key={leftOut.upload} rows={leftOut.rows} over={leftOut.over} />
            {list.length > 0 && (
              <section aria-label="Your list">
                <h2 className="text-[0.82rem] font-semibold text-ink-faint">{people(list.length)} on your list</h2>
                {dayPlan(list.length) && <p className="mt-1 text-[0.95rem] text-ink text-pretty">{dayPlan(list.length)}</p>}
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
            <div className="sticky bottom-3 z-10 flex flex-col gap-3">
              {/* Beside the button that was tapped: a notice at the top of the screen goes unseen. */}
              <div role="alert" className="empty:hidden">
                {asked > 0 && (
                  <p key={asked} className="swap-in rounded-2xl bg-starlight px-4 py-3 text-center text-[0.95rem] font-medium leading-snug text-night-900 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.5)] text-balance [overflow-wrap:anywhere]">
                    {askText}
                  </p>
                )}
              </div>
              <GoButton className="w-full" onClick={next}>
                {linked ? "Next: send" : "Next: link WhatsApp"}
              </GoButton>
            </div>
          </div>
        ) : step === "link" ? (
          <div key="link" className="swap-in flex flex-col gap-4">
            {!canExport && <p className="text-alert">This browser can't make the video. Open this page in Chrome or Safari.</p>}
            {/* The user's request, 28 Dec 2026: the risk to their own number, said before they link and
                while the code is up. Not coral, which is only for errors. */}
            {!linked && (
              <p className="flex items-start gap-3 text-[0.95rem] leading-snug text-ink text-pretty">
                <TriangleAlert className="mt-px size-6 shrink-0 text-gold" strokeWidth={1.8} aria-hidden="true" />
                <span>
                  <strong className="font-semibold text-starlight">Please don't spam.</strong> WhatsApp may block your number for 2&nbsp;days or longer if you message too many people at once, or people who don't know you.
                </span>
              </p>
            )}
            {link?.state === "waiting" ? (
              <div className="flex flex-col items-center gap-3.5 py-2 text-center">
                <p role="status" className="flex flex-col items-center gap-1.5">
                  {link.ahead > 0 ? (
                    <>
                      <span className="font-display text-[3.4rem] font-semibold leading-none text-starlight">{link.ahead}</span>
                      <span className="text-[1.05rem] font-medium">{link.ahead === 1 ? "person" : "people"} ahead of you</span>
                    </>
                  ) : (
                    <span className="font-display text-[2.3rem] font-semibold leading-none text-starlight">You're next</span>
                  )}
                </p>
                <p className="text-[0.95rem] text-ink-dim text-pretty">Keep this page open, or you lose your place.</p>
                <Button variant="quiet" onClick={disconnect}>
                  Cancel
                </Button>
              </div>
            ) : link && link.state !== "closed" && link.state !== "linked" ? (
              <div className="flex flex-col items-center gap-3.5 py-2 text-center">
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
              <div className="flex flex-col gap-4">
                {link?.state === "closed" && <p className="text-alert">{link.note}</p>}
                {byPhone && (
                  <DraftField id="own-number" label="Your own WhatsApp number">
                    <input id="own-number" value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" placeholder="e.g. 98765 43210" className={fieldInput} />
                  </DraftField>
                )}
                <GoButton
                  onClick={() => void connect()}
                  disabled={!canExport || (byPhone && phone.replace(/\D/g, "").length < 8)}
                  icon={byPhone ? <Smartphone className="size-5 shrink-0" aria-hidden="true" /> : <QrCode className="size-5 shrink-0" aria-hidden="true" />}
                >
                  {byPhone ? "Get my code" : "Show the QR code"}
                </GoButton>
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
            <div className={`${card} flex items-center gap-3`}>
              <span className="font-display text-[1.8rem] font-semibold text-starlight">{list.length}</span>
              <span className="min-w-0 flex-1 truncate text-[0.9rem] text-ink-dim">
                {list.length === 1 ? "person" : "people"} will get it: {list.map((p) => p.name).join(", ")}
              </span>
            </div>
            {dayPlan(list.length) && <p className="-mt-2 text-[0.95rem] text-ink text-pretty">{dayPlan(list.length)}</p>}
            <p className="text-[0.82rem] leading-snug text-ink-faint text-pretty">
              By linking, you confirm these people know you. This isn't an official WhatsApp feature. We don't read your chats, and unlink when the sending is done.
            </p>
          </div>
        ) : (
          <div key="send" className="swap-in flex flex-col gap-4">
            {done ? (
              <div className="flex flex-col items-center gap-2 pb-2 pt-4 text-center">
                <span aria-hidden="true" className="mb-1 grid size-20 place-items-center rounded-full text-gold [box-shadow:inset_0_0_0_1.5px_var(--color-gold),0_0_28px_-6px_color-mix(in_srgb,var(--color-gold)_55%,transparent)]">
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
              <div className="flex flex-col gap-3">
                <p className="flex items-baseline gap-2">
                  <span className="font-display text-[2.6rem] font-semibold leading-none text-gold">{sent}</span>
                  <span className="text-ink-dim">of {list.length} sent</span>
                </p>
                <ProgressLine value={list.length ? ((list.length - toGo) / list.length) * 100 : 0} role="progressbar" aria-label="Sent" aria-valuenow={sent} aria-valuemin={0} aria-valuemax={list.length} />
              </div>
            )}
            {error && (
              <p role="alert" className="text-alert">
                {error}
              </p>
            )}
            {!done && !sending && (
              <div className="flex flex-col gap-3">
                {limited ? (
                  <GoButton onClick={saveRest} arrow={false} icon={saved ? <Check className="size-5 shrink-0" aria-hidden="true" /> : <FileDown className="size-5 shrink-0" aria-hidden="true" />}>
                    {saved ? "Saved" : "Save the remaining people"}
                  </GoButton>
                ) : (
                  <Button onClick={saveRest}>
                    {saved ? <Check className="size-4" aria-hidden="true" /> : <FileDown className="size-4" aria-hidden="true" />}
                    {saved ? "Saved" : "Save the remaining people"}
                  </Button>
                )}
                <p role="status" className={`text-[0.92rem] text-pretty [overflow-wrap:anywhere] empty:hidden ${unsaved && leaveAsked ? "swap-in font-medium text-ink" : "text-ink-dim"}`}>
                  {saved
                    ? `Look for ${restFile} in your downloads${isInAppBrowser() ? " (if it isn't there, open this page in Chrome or Safari)" : ""}. ${limited ? "Tomorrow morning" : "To go on later"}, open your greeting, choose “Send to many” and upload it. Nobody who already got your film is in it.`
                    : unsaved && leaveAsked
                      ? "Save this file first: we don't keep your contacts, so the people still to go would be lost. Or tap Back again to leave without it."
                      : limited
                        ? "We don't keep your contacts, so save this file before you leave the page. Upload it here tomorrow morning."
                        : ""}
                </p>
              </div>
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
                <GoButton onClick={more}>Send to more people</GoButton>
                <Button onClick={back}>Back to your film</Button>
              </>
            ) : sending ? (
              <>
                <details className="flex flex-col">
                  <summary className={`${ringLabel} list-none`}>Add one more person</summary>
                  <div className="pt-3">
                    <AddPerson code={code} onCode={setCode} draft={draft} onDraft={setDraft} onAdd={add} label={list.length >= MAX_CONTACTS ? "Add for tomorrow" : "Add and send"} />
                  </div>
                </details>
                <Button variant="quiet" onClick={() => stopper.current?.abort()}>
                  Stop sending
                </Button>
              </>
            ) : limited ? (
              saved && <Button onClick={back}>Back to your film</Button>
            ) : linked ? (
              <GoButton onClick={() => void run()}>Send the rest ({toGo})</GoButton>
            ) : (
              <GoButton onClick={() => setStep("link")}>Link again to send the rest</GoButton>
            )}
          </div>
        )}
        <MakerMark className="mt-2 self-center" />
      </div>
      </main>
    </div>
  );
}
