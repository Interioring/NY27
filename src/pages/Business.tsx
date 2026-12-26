import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, Download, ImagePlus, Eraser, RefreshCw, RotateCcw, Trash2, Upload } from "lucide-react";
import { LIMITS, WISH_STYLES, cleanText, greetingPath, type Greeting } from "../../shared/greeting.ts";
import { AUDIENCES, AUDIENCE_WISHES, BUSINESS_LIMITS, validateLeadInput, type LeadField } from "../../shared/business.ts";
import { WISH_GROUPS, groupOfWish, wishGroup, type WishGroupId } from "../../shared/businessWishes.ts";
import { DEFAULT_FILM_STYLE, FILMS, FILM_GROUP_NAMES, NUMBERS_STYLE, filmEntry, filmStyleLine, filmStyleLook, studioFilm, type FilmStyleId } from "../../shared/filmStyles.ts";
import { MILESTONE_LIMITS, SAMPLE_MILESTONES, validateMilestones } from "../../shared/milestones.ts";
import { FilmPreview } from "../components/FilmPreview.tsx";
import { StyleArrow } from "../components/FilmPicker.tsx";
import { SceneCanvas } from "../components/SceneCanvas.tsx";
import { Button, MakerMark, StepNumber } from "../components/ui.tsx";
import { randomSeed } from "../greeting/random.ts";
import { ApiError, createGreeting, createLead, fetchLeads, fetchLeadsCsv, uploadLogo, type Lead, type TeamLead } from "../lib/api.ts";
import { recordVisit, track } from "../lib/analytics.ts";
import {
  BUSINESS_DRAFT_KEY,
  TEAM_DRAFT_KEY,
  TEAM_KEY_KEY,
  blankBusinessDraft,
  draftMilestones,
  isNumbersFilm,
  loadLead,
  numberRows,
  saveLead,
  type BusinessDraft,
} from "../lib/business.ts";
import { prefersReducedMotion } from "../lib/fonts.ts";
import { LOGO_ACCEPT, LogoError, prepareLogo } from "../lib/logoFile.ts";
import { rememberMine } from "../lib/mine.ts";
import { href, navigate, slipHomeUnder } from "../lib/router.ts";
import { midnightFilm } from "../midnight/film.ts";
import { nightLook } from "../midnight/ambience.ts";
import { ShareStep, type RecapPart } from "./BusinessShare.tsx";
import { BackButton, GoButton } from "../components/StudioButtons.tsx";
import { filmSky, pageTheme } from "../lib/pageTheme.ts";
import { usePageChrome } from "../lib/usePageChrome.ts";
import { pageIsUp, whenIdle } from "../lib/idle.ts";
import { DraftField, fieldInput } from "../components/DraftField.tsx";
import { HouseNumbers, type NumbersError } from "../components/HouseNumbers.tsx";

/** A field's own text inside its drafting frame. */

/**
 * The film step's preview: as large as fits with the style's words and its gold button on one
 * screen (shorter screens get a smaller film); beside the words on a computer.
 */
const FILM_BOX =
  "w-[max(8rem,min(13.5rem,calc(100vw-10.75rem),calc((100dvh-32rem)*9/16)))] sm:w-[max(7rem,min(15rem,calc((100dvh-34.5rem)*9/16)))] lg:w-[max(9rem,min(15rem,calc((100dvh-11rem)*9/16)))]";
/** The live film beside the details on a computer: as tall as the window allows. */
const LIVE_BOX = "w-[max(11rem,min(17rem,calc((100dvh-9rem)*9/16)))]";
const FILM_FRAME = "relative aspect-[9/16] shrink-0 overflow-hidden bg-night-950 [box-shadow:0_22px_44px_-20px_color-mix(in_srgb,var(--color-night-950)_60%,black)]";

/**
 * The wizard's screens, in order: one per step (the user's request, 21 Dec 2026: fewer steps,
 * and no step that seemed to repeat). Each lives in its own history entry, so the phone's
 * Back button steps back through them.
 */
type Screen = "film" | "details" | "share";
const SCREENS: readonly Screen[] = ["film", "details", "share"];
/** History entries left by the four-step studio, before 21 Dec 2026. */
const OLD_SCREENS: Record<string, Screen> = { business: "details", greeting: "details", preview: "details" };
const STEPS: readonly { n: 1 | 2 | 3; label: string; screen: Screen }[] = [
  { n: 1, label: "Film", screen: "film" },
  { n: 2, label: "Details", screen: "details" },
  { n: 3, label: "Send", screen: "share" },
];
const STEP_OF: Record<Screen, 1 | 2 | 3> = { film: 1, details: 2, share: 3 };

/** Where the wizard is, in the history entry. The last step keeps its greeting, so Back from /g/:id returns to it. */
interface WizardEntry {
  screen: Screen;
  wi: number;
  greeting?: Greeting;
}

function readEntry(): WizardEntry | null {
  const s = history.state as (Partial<WizardEntry> & { screen?: string }) | null;
  if (!s || typeof s.wi !== "number" || typeof s.screen !== "string") return null;
  const screen = SCREENS.includes(s.screen as Screen) ? (s.screen as Screen) : OLD_SCREENS[s.screen];
  return screen ? ({ ...s, screen } as WizardEntry) : null;
}

const LEAD_FIELD_ID: Record<LeadField, string> = { businessName: "lead-name", email: "lead-email", phone: "lead-phone" };

/** What a greeting is made from: going back and on again without changing anything doesn't make a second one. */
function draftKey(d: BusinessDraft): string {
  return JSON.stringify([cleanText(d.name, LIMITS.nameMax), d.message, d.style, d.sender, d.seed, d.filmStyle, d.displayName, d.email, d.showEmail, d.logoId ?? "", isNumbersFilm(d) ? [d.numbers, d.numbersNote] : ""]);
}

function loadDraft(team: boolean, lead: Lead | null, fromLink: string, wantsNumbers: boolean): BusinessDraft {
  const fallback = blankBusinessDraft();
  let d: BusinessDraft | null = null;
  try {
    const fromNav = (history.state as { draft?: BusinessDraft } | null)?.draft;
    const raw = sessionStorage.getItem(team ? TEAM_DRAFT_KEY : BUSINESS_DRAFT_KEY);
    d = fromNav ?? (raw ? (JSON.parse(raw) as BusinessDraft) : null);
  } catch {
    d = null;
  }
  const draft = d && typeof d.message === "string" && WISH_STYLES.includes(d.style) ? { ...fallback, ...d } : fallback;
  // a greeting in a retired film is edited in the film now in its place
  draft.filmStyle = studioFilm(draft.filmStyle, DEFAULT_FILM_STYLE);
  if (wantsNumbers) draft.filmStyle = NUMBERS_STYLE;
  // a draft kept from before the studio had numbers gets its four empty rooms
  draft.numbers = numberRows(Array.isArray(d?.numbers) ? d.numbers : []);
  draft.wishGroup = d?.wishGroup ? wishGroup(d.wishGroup).id : groupOfWish(draft.message, draft.style).id;
  // The business's name carries over from the saved details, or from the link that brought them.
  if (!draft.displayName) draft.displayName = cleanText(lead?.businessName ?? fromLink, BUSINESS_LIMITS.displayNameMax);
  if (!draft.email && lead?.email) draft.email = lead.email;
  if (!draft.senderTouched) draft.sender = cleanText(draft.displayName, LIMITS.senderMax);
  return draft;
}

/** Is the window wide enough for the details and the live film side by side? */
function useWide(): boolean {
  const query = "(min-width: 64rem)";
  const [wide, setWide] = useState(() => typeof matchMedia !== "undefined" && matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query);
    const on = () => setWide(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return wide;
}

type GateErrors = Partial<Record<LeadField, string>>;

/**
 * The business studio (/business), and the team's version of it (/team): a wizard in three steps
 * (the user's request, 21 Dec 2026: fewer steps, simpler to start and to finish).
 *
 * 1. Film: a New Year film (the twenty-three, each playing in the picker, with the page's night dressed for the
 *    one shown), or the film made of the studio's own numbers (the Full House; the user's request, 22 Dec 2026).
 * 2. Details, on one screen: the numbers, when the film is made of them; the business (name, email and phone, kept for the tab's session so one
 *    business can make many greetings; the logo; whether the email shows), then the greeting (who
 *    it's for, the wish, who signs it). On a computer the film plays beside the form as it is typed.
 *    "Make my film" saves the details, uploads the logo and makes the greeting (the Worker checks the
 *    lead's token, so the details can't be skipped).
 * 3. Send: the film, every way to send it, and its details as a drawing's title block, each part
 *    a way back to change it.
 *
 * On /team, a team key (the TEAM_KEY secret) opens the page; the team makes greetings on a business's
 * behalf (email and phone optional) and lists and exports the leads.
 */
export default function Business({ team = false }: { team?: boolean }) {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const refId = params.get("ref") ?? "";
  const linkBusiness = cleanText(params.get("business") ?? "", BUSINESS_LIMITS.leadNameMax);
  /** "/business?film=numbers": straight to the film made of the studio's own numbers. */
  const linkNumbers = params.get("film") === "numbers" && !(history.state as { draft?: unknown } | null)?.draft && !readEntry();
  const wide = useWide();

  const [teamKey, setTeamKey] = useState(() => {
    try {
      return team ? (sessionStorage.getItem(TEAM_KEY_KEY) ?? "") : "";
    } catch {
      return "";
    }
  });
  const [lead, setLead] = useState<Lead | null>(() => loadLead(team));
  const [draft, setDraft] = useState<BusinessDraft>(() => loadDraft(team, loadLead(team), linkBusiness, linkNumbers));
  /** What "Make my film" is doing: saving the details, uploading the logo, making the greeting. */
  const [stage, setStage] = useState<"idle" | "lead" | "logo" | "greeting">("idle");

  // The business's contact details, until they are saved for the session.
  const [gate, setGate] = useState(() => ({
    businessName: lead?.businessName ?? (draft.displayName || linkBusiness),
    email: lead?.email ?? draft.email,
    phone: lead?.phone ?? "",
  }));
  const [gateErrors, setGateErrors] = useState<GateErrors>({});

  // the logo
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  /** A logo picked before the business's details were saved: uploaded with the greeting. */
  const [pendingLogo, setPendingLogo] = useState<Blob | null>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [nameError, setNameError] = useState("");
  const [displayError, setDisplayError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [numbersError, setNumbersError] = useState<NumbersError | null>(null);
  const group = wishGroup(draft.wishGroup);
  const [wishIndex, setWishIndex] = useState(() => Math.max(0, group.wishes.indexOf(draft.message)));

  const stageRef = useRef<HTMLDivElement>(null);
  // The film step's words, beside the picker on a computer: the night's scene keeps out of them.
  const asideRef = useRef<HTMLDivElement>(null);
  const wishRef = useRef<HTMLTextAreaElement>(null);
  const repeatRef = useRef(Boolean((history.state as { another?: boolean } | null)?.another));

  const displayName = cleanText(draft.displayName, BUSINESS_LIMITS.displayNameMax);
  const recipient = cleanText(draft.name, LIMITS.nameMax);

  // ——— The wizard ———

  /** The greeting made at step 2, shown at step 3 (and kept in its history entry). */
  const [created, setCreated] = useState<Greeting | null>(() => readEntry()?.greeting ?? null);
  const createdKey = useRef<string | null>(null);
  // Back from the greeting page: the greeting shown is the one this draft made, unless the draft has moved on.
  if (createdKey.current === null && created && created.seed === draft.seed && created.recipientName === recipient) createdKey.current = draftKey(draft);

  /** The screen asked for, or the details when there is no greeting to send yet. */
  const settle = (want: Screen, made: Greeting | null): Screen => (want === "share" && !made ? "details" : want);
  const [screen, setScreen] = useState<Screen>(() => {
    const entry = readEntry();
    const nav = history.state as { draft?: unknown } | null;
    // Edit, or "Make one for someone else", from a greeting: straight to the details.
    const want: Screen = entry ? entry.screen : nav?.draft ? "details" : "film";
    return settle(want, created);
  });
  const step = STEP_OF[screen];

  const posRef = useRef(readEntry()?.wi ?? 0);
  const trailRef = useRef<Record<number, Screen>>({});
  const pendingFocus = useRef<string | null>(repeatRef.current && screen === "details" ? "recipient" : null);
  const [focusTick, setFocusTick] = useState(0);
  const entryFor = (s: Screen, wi: number, made: Greeting | null) => ({ screen: s, wi, ...(s === "share" && made ? { greeting: made } : {}) });
  const here = () => window.location.pathname + window.location.search;

  // This entry now says where the wizard is (and lets go of the draft it brought, which is in the session now).
  useEffect(() => {
    // Opened straight from a link: Back goes to the maker, not off the site.
    if (!team) slipHomeUnder();
    trailRef.current[posRef.current] = screen;
    history.replaceState(entryFor(screen, posRef.current, created), "", here());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A page opened on the studio shows its first screen at once: the rise is for moving between screens.
  const [rises, setRises] = useState(pageIsUp);
  const show = (next: Screen, focus?: string) => {
    setRises(true);
    pendingFocus.current = focus ?? "screen-title";
    setScreen(next);
    setSaveError("");
    setFocusTick((t) => t + 1);
  };

  /** On to a screen (or back to one through the step list): a new history entry. */
  const go = (next: Screen, focus?: string, made: Greeting | null = created) => {
    const wi = posRef.current + 1;
    posRef.current = wi;
    trailRef.current[wi] = next;
    history.pushState(entryFor(next, wi, made), "", here());
    show(next, focus);
  };

  /** Back one screen: through history when that's where we came from, so the phone's Back agrees. */
  const back = () => {
    const prev = SCREENS[SCREENS.indexOf(screen) - 1];
    if (!prev) return;
    if (trailRef.current[posRef.current - 1] === prev) {
      history.back();
      return;
    }
    trailRef.current[posRef.current] = prev;
    history.replaceState(entryFor(prev, posRef.current, created), "", here());
    show(prev);
  };

  const onPopRef = useRef<() => void>(() => undefined);
  onPopRef.current = () => {
    const entry = readEntry();
    if (!entry) return; // leaving for another page
    posRef.current = entry.wi;
    const made = entry.greeting ?? created;
    if (entry.greeting) setCreated(entry.greeting);
    const next = settle(entry.screen, made);
    trailRef.current[entry.wi] = next;
    if (next !== entry.screen) history.replaceState(entryFor(next, entry.wi, made), "", here());
    show(next);
  };
  useEffect(() => {
    const onPop = () => onPopRef.current();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // A new screen: its heading takes focus (or the field to fix), from the top of the page.
  useLayoutEffect(() => {
    const id = pendingFocus.current;
    pendingFocus.current = null;
    if (!id) return;
    const el = document.getElementById(id);
    if (!el) return;
    if (id === "screen-title") window.scrollTo(0, 0);
    else el.scrollIntoView({ block: "center" });
    el.focus({ preventScroll: true });
  }, [focusTick]);

  // The night behind the page follows each screen's film box. It dips while it moves, so it
  // doesn't jump, and measures again once the screen has risen into place.
  const [stageKey, setStageKey] = useState(0);
  const [skyDip, setSkyDip] = useState(false);
  const firstScreen = useRef(true);
  useLayoutEffect(() => {
    const settleSoon = setTimeout(() => setStageKey((k) => k + 1), firstScreen.current ? 1000 : 650);
    if (firstScreen.current || prefersReducedMotion()) {
      firstScreen.current = false;
      setStageKey((k) => k + 1);
      return () => clearTimeout(settleSoon);
    }
    setSkyDip(true);
    const lift = setTimeout(() => {
      setStageKey((k) => k + 1);
      setSkyDip(false);
    }, 200);
    return () => {
      clearTimeout(lift);
      clearTimeout(settleSoon);
    };
  }, [screen, wide]);

  useEffect(() => {
    if (team) return;
    track("business_view", { once: true });
    recordVisit("business");
  }, [team]);

  useEffect(() => {
    document.title = team ? "Team · Business greetings · New Year 2027" : "Your New Year film, with your logo · Interioring";
  }, [team]);

  useEffect(() => {
    try {
      sessionStorage.setItem(team ? TEAM_DRAFT_KEY : BUSINESS_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // storage unavailable
    }
  }, [draft, team]);

  useLayoutEffect(() => {
    const fit = () => {
      const el = wishRef.current;
      if (!el) return;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [draft.message, screen]);

  // a picked logo's preview URL is ours to let go of
  useEffect(() => () => {
    if (logoPreview) URL.revokeObjectURL(logoPreview);
  }, [logoPreview]);

  const logoUrl = logoPreview ?? draft.logoUrl;
  const sceneData = useMemo(
    () => ({
      recipientName: recipient,
      message: draft.message,
      senderName: draft.sender,
      seed: draft.seed,
      look: filmStyleLook(draft.filmStyle),
      ...(displayName ? { branding: { businessName: displayName, businessEmail: draft.showEmail ? draft.email : undefined, ...(logoUrl ? { logoUrl } : {}) } } : {}),
    }),
    [recipient, draft.message, draft.seed, draft.sender, draft.showEmail, draft.email, draft.filmStyle, displayName, logoUrl],
  );
  // The film made of the studio's numbers: until there is one, the preview shows samples and says so.
  const numbersFilm = isNumbersFilm(draft);
  usePageChrome(draft.filmStyle);
  const milestones = useMemo(() => draftMilestones({ numbers: draft.numbers, numbersNote: draft.numbersNote }), [draft.numbers, draft.numbersNote]);
  const sampled = numbersFilm && !milestones;
  // The pickers' film: the greeting as it stands, with stand-ins until a name and a business are typed.
  const previewData = useMemo(
    () => ({
      ...sceneData,
      recipientName: sceneData.recipientName || AUDIENCES[0],
      branding: {
        businessName: displayName || "Your business",
        ...(sceneData.branding?.businessEmail ? { businessEmail: sceneData.branding.businessEmail } : {}),
        ...(logoUrl ? { logoUrl } : {}),
        ...(numbersFilm ? { milestones: milestones ?? SAMPLE_MILESTONES } : {}),
      },
    }),
    [sceneData, displayName, logoUrl, numbersFilm, milestones],
  );

  // The night behind the page is drawn after everything else on it: until then its sky is plain CSS in the same colours.
  const [night, setNight] = useState(pageIsUp);
  const nightFades = useRef(!night).current;
  useEffect(() => {
    if (night) return;
    // the film first (it says when it is on: `onReady`), then the night behind it; a screen without a film just gives the page a moment
    let soon: ReturnType<typeof setTimeout> | undefined;
    const first = whenIdle(() => (soon = setTimeout(() => setNight(true), 2000)));
    return () => {
      first();
      clearTimeout(soon);
    };
  }, [night]);
  const filmIsOn = () => {
    if (!night) whenIdle(() => setNight(true));
  };

  // The page behind the wizard takes on the world of the chosen style (midnight/ambience.ts).
  const skyData = useMemo(() => ({ recipientName: "", message: "", seed: draft.seed, look: nightLook(draft.filmStyle) }), [draft.seed, draft.filmStyle]);

  const update = (patch: Partial<BusinessDraft>) => setDraft((d) => ({ ...d, ...patch }));

  // ——— Step 1: the film style ———
  const styleIndex = Math.max(0, FILMS.findIndex((s) => s.id === draft.filmStyle));
  const filmStyle = filmEntry(draft.filmStyle);
  const stepStyle = (by: number) => update({ filmStyle: FILMS[(styleIndex + by + FILMS.length) % FILMS.length].id });
  /** The New Year film last shown, to come back to from the numbers film. */
  const lastStyle = useRef<FilmStyleId>(numbersFilm ? DEFAULT_FILM_STYLE : draft.filmStyle);
  if (!numbersFilm) lastStyle.current = draft.filmStyle;
  const chooseKind = (numbers: boolean) => {
    setNumbersError(null);
    update({ filmStyle: numbers ? NUMBERS_STYLE : lastStyle.current });
  };
  const [livePlay, setLivePlay] = useState(0);

  // ——— Step 2: the studio's numbers ———

  /** The numbers, when the film is made of them; else the field to fix (with its error shown). */
  const checkNumbers = (): string | null => {
    if (!numbersFilm) return null;
    const check = validateMilestones({ items: draft.numbers, note: draft.numbersNote });
    if (check.ok) return null;
    if (check.field === "note") return "numbers-note";
    const at = { index: check.index ?? 0, field: check.field === "label" ? ("label" as const) : ("value" as const) };
    setNumbersError({ ...at, message: check.error });
    return at.field === "label" ? `number-label-${at.index}` : `number-${at.index}`;
  };
  /** Leaving a room's number: an empty room is fine, one that can't be read is said now. */
  const checkRoom = (index: number) => {
    const check = validateMilestones({ items: [draft.numbers[index]] });
    if (!check.ok && check.field === "value" && draft.numbers[index]?.value.trim()) setNumbersError({ index, field: "value", message: check.error });
    else setNumbersError((e) => (e?.index === index && e.field === "value" ? null : e));
  };

  // ——— Step 2: the business ———

  /** Until the details are saved, the business's name and email are also what the film shows. */
  const setGateField = (key: LeadField, value: string) => {
    setGate((g) => ({ ...g, [key]: value }));
    setGateErrors((e) => ({ ...e, [key]: undefined }));
    if (key === "businessName") {
      const displayName = cleanText(value, BUSINESS_LIMITS.displayNameMax);
      setDraft((d) => ({ ...d, displayName, ...(d.senderTouched ? {} : { sender: cleanText(displayName, LIMITS.senderMax) }) }));
    }
    if (key === "email") update({ email: value.trim() });
  };

  /** Once the details are saved, the name on the film can still change. */
  const setDisplayName = (value: string) => {
    setDisplayError("");
    setDraft((d) => ({ ...d, displayName: value, ...(d.senderTouched ? {} : { sender: cleanText(value, LIMITS.senderMax) }) }));
  };

  /** The business's part of the form, else the field to fix (with its error shown). */
  const checkBusiness = (): string | null => {
    if (!lead) {
      const check = validateLeadInput(gate, { team });
      if (!check.ok) {
        setGateErrors({ [check.field]: check.error });
        return LEAD_FIELD_ID[check.field];
      }
    }
    if (!displayName) {
      if (lead) {
        setDisplayError("Add the name to show on the film.");
        return "display-name";
      }
      setGateErrors({ businessName: "Add your business name." });
      return "lead-name";
    }
    return null;
  };

  /** Who it's for. */
  const checkGreeting = (): string | null => {
    if (!recipient) {
      setNameError("Add who it's for, or pick one of the groups below.");
      return "recipient";
    }
    return null;
  };

  const focusField = (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    el?.focus({ preventScroll: true });
  };

  /** The lead for this session: the one already saved, or a new one from the details; else the field to fix. */
  const ensureLead = async (): Promise<Lead | { field: LeadField }> => {
    if (lead) return lead;
    const result = validateLeadInput({ ...gate, ...(refId ? { sourceGreetingId: refId } : {}) }, { team });
    if (!result.ok) {
      setGateErrors({ [result.field]: result.error });
      return { field: result.field };
    }
    setGateErrors({});
    setStage("lead");
    try {
      const saved = await createLead(result.value, team ? teamKey : undefined);
      saveLead(team, saved);
      setLead(saved);
      if (!team) track("business_lead");
      return saved;
    } catch (err) {
      if (err instanceof ApiError && err.field && ["businessName", "email", "phone"].includes(err.field)) {
        setGateErrors({ [err.field as LeadField]: err.message });
        return { field: err.field as LeadField };
      }
      throw err;
    }
  };

  /** Forget the saved lead, keeping what is typed: the business's fields show again. */
  const dropLead = () => {
    saveLead(team, null);
    setLead(null);
    setGate((g) => ({ ...g, businessName: g.businessName || draft.displayName, email: g.email || draft.email }));
  };

  const startOver = () => {
    saveLead(team, null);
    setLead(null);
    setGate({ businessName: "", email: "", phone: "" });
    setDraft((d) => ({ ...blankBusinessDraft(), filmStyle: d.filmStyle }));
    setNumbersError(null);
    setWishIndex(0);
    setLogoPreview(null);
    setPendingLogo(null);
    setCreated(null);
    createdKey.current = null;
    requestAnimationFrame(() => document.getElementById("lead-name")?.focus());
  };

  // ——— The logo ———

  const pickLogo = async (file: File | undefined) => {
    if (!file) return;
    setLogoError("");
    setLogoBusy(true);
    try {
      const prepared = await prepareLogo(file);
      setLogoPreview(prepared.previewUrl);
      // Uploaded with the greeting, unless the business's details are already saved.
      setPendingLogo(prepared.blob);
      update({ logoId: undefined, logoUrl: undefined });
      if (lead) {
        const { logoId, logoUrl } = await uploadLogo(prepared.blob, lead.token);
        setPendingLogo(null);
        update({ logoId, logoUrl });
        if (!team) track("business_logo");
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) dropLead(); // kept as pending; uploaded with the greeting
      else {
        setLogoPreview(null);
        setPendingLogo(null);
        setLogoError(err instanceof LogoError || err instanceof ApiError ? err.message : "We couldn't use that logo. Try another file.");
      }
    } finally {
      setLogoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const removeLogo = () => {
    setLogoPreview(null);
    setPendingLogo(null);
    update({ logoId: undefined, logoUrl: undefined });
    setLogoError("");
  };

  // ——— Who it's for, and the wish ———

  const wishesFor = (id: WishGroupId): Partial<BusinessDraft> => {
    const g = wishGroup(id);
    return { wishGroup: g.id, style: g.style, message: g.wishes[0], edited: false };
  };
  const chooseGroup = (id: WishGroupId) => {
    setWishIndex(0);
    update(wishesFor(id));
  };
  const onGroupKey = (e: React.KeyboardEvent, id: WishGroupId) => {
    const by = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    const at = WISH_GROUPS.findIndex((g) => g.id === id);
    const next = WISH_GROUPS[(at + by + WISH_GROUPS.length) % WISH_GROUPS.length].id;
    chooseGroup(next);
    requestAnimationFrame(() => document.getElementById(`wgroup-${next}`)?.focus());
  };
  const anotherWish = () => {
    const next = (wishIndex + 1) % group.wishes.length;
    setWishIndex(next);
    update({ message: group.wishes[next], edited: false });
  };
  /** A ready-made audience; its own wishes come with it, unless the wish has been written by hand. */
  const pickAudience = (a: (typeof AUDIENCES)[number]) => {
    setNameError("");
    if (draft.edited) update({ name: a });
    else {
      setWishIndex(0);
      update({ name: a, ...wishesFor(AUDIENCE_WISHES[a]) });
    }
  };

  // ——— Step 2 → 3: save the details, upload the logo, make the greeting ———

  const create = async () => {
    if (stage !== "idle" || logoBusy) return;
    const problem = checkNumbers() ?? checkBusiness() ?? checkGreeting();
    if (problem) {
      focusField(problem);
      return;
    }
    // Back from step 3 with nothing changed: the same greeting, not a second one.
    if (created && !pendingLogo && createdKey.current === draftKey(draft)) {
      go("share");
      return;
    }
    if (!team) track("create_start", { once: true });
    const message = cleanText(draft.message, LIMITS.messageMax) || group.wishes[0];
    const senderName = cleanText(draft.sender, LIMITS.senderMax);
    const email = draft.email.trim();
    setSaveError("");
    try {
      const theLead = await ensureLead();
      if ("field" in theLead) {
        setStage("idle");
        focusField(LEAD_FIELD_ID[theLead.field]);
        return;
      }
      let logoId = draft.logoId;
      if (pendingLogo && !logoId) {
        setStage("logo");
        const up = await uploadLogo(pendingLogo, theLead.token);
        logoId = up.logoId;
        setPendingLogo(null);
        update({ logoId: up.logoId, logoUrl: up.logoUrl });
        if (!team) track("business_logo");
      }
      setStage("greeting");
      const greeting = await createGreeting({
        recipientName: recipient,
        message,
        style: draft.style,
        seed: draft.seed,
        occasion: "newyear",
        look: filmStyleLook(draft.filmStyle),
        ...(senderName ? { senderName } : {}),
        branding: {
          leadToken: theLead.token,
          businessName: displayName,
          ...(email ? { businessEmail: email } : {}),
          showEmail: draft.showEmail && Boolean(email),
          ...(logoId ? { logoId } : {}),
          ...(numbersFilm && milestones ? { milestones } : {}),
        },
      });
      if (!team) track("business_created");
      rememberMine(greeting.id);
      createdKey.current = draftKey({ ...draft, logoId });
      setCreated(greeting);
      setStage("idle");
      go("share", undefined, greeting);
    } catch (err) {
      setStage("idle");
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        // The saved details are gone (another tab started over): the business's fields show again, filled in.
        dropLead();
        setSaveError("Check your business details, then try again.");
        requestAnimationFrame(() => focusField("lead-name"));
        return;
      }
      if (err instanceof ApiError && /logo/i.test(err.message)) {
        removeLogo();
        setLogoError(err.message);
        focusField("logo-pick");
        return;
      }
      setSaveError(err instanceof Error ? err.message : "We couldn't make the film. Please try again.");
    }
  };

  // ——— Step 3 ———

  const openGreeting = () => {
    if (!created) return;
    navigate(greetingPath(created.id, created.branding?.businessName), { greeting: created, fresh: true, skippable: repeatRef.current });
  };

  // Same business, logo, style and wish; a new name and a new seed: the quick way to make many.
  const another = () => {
    if (!team) track("create_another");
    repeatRef.current = true;
    update({ name: "", seed: randomSeed() });
    setNameError("");
    go("details", "recipient");
  };

  /** A part of the title block on step 3: back to where it is changed. */
  const changePart = (part: RecapPart) => {
    if (part === "film") go("film");
    else go("details", part === "recipient" ? "recipient" : part === "wish" ? "wish" : lead ? "display-name" : "lead-name");
  };

  /** Enter in a field, or the step's gold button. */
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (screen === "film") {
      if (!team) track("create_start", { once: true });
      go("details");
    } else if (screen === "details") void create();
  };

  if (team && !teamKey) return <TeamKeyGate onKey={setTeamKey} />;

  const showEmailOn = draft.showEmail && Boolean(draft.email.trim());
  const from = cleanText(draft.sender, LIMITS.senderMax);
  // The film signs off with the business's name; a "From" that only repeats it isn't drawn twice.
  const signed = Boolean(from) && from.toLowerCase() !== displayName.trim().toLowerCase();
  const busy = stage !== "idle" || logoBusy;

  return (
    // The page wears the chosen film's colours (pageTheme, as the maker does; the user's request, 21 Dec 2026),
    // so its fields, chips, words and buttons belong to each film and fade when the film changes.
    <div className="style-themed relative min-h-dvh overflow-x-clip bg-night-950 text-ink" style={pageTheme(draft.filmStyle)}>
      {/* The night behind the page, dressed for the chosen film style; the films play in their own frames. */}
      <div
        className={`pointer-events-none absolute inset-0 transition-opacity ${skyDip ? "opacity-30 duration-150" : "opacity-100 duration-500"}`}
        style={{ background: filmSky(draft.filmStyle) }}
      >
        {night && <SceneCanvas className={nightFades ? "night-in" : ""} mode="stage" film={midnightFilm} data={skyData} stageRef={stageRef} asideRef={asideRef} stageKey={stageKey} />}
      </div>
      {/* Behind the form the night steps back, so the fields read clearly. */}
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 bg-night-950 transition-opacity duration-500 ${screen === "details" ? "opacity-50" : "opacity-0"}`} />

      <main
        className={`relative mx-auto flex w-full max-w-[30rem] flex-col px-6 pt-[max(1rem,env(safe-area-inset-top))] md:max-w-[34rem] lg:max-w-[64rem] pb-16`}
      >
        <div className="lg:max-w-[31rem]">
          <StepRail step={step} onGo={(s) => go(s)} />
        </div>

        <form onSubmit={submit} noValidate className="mt-6">
          <div key={screen} className={rises ? "swap-in" : undefined}>
            {screen === "film" && (
              // A phone: the heading, the film, then the style's words with the gold button right under them.
              // A computer: the words and the button beside the film, so all of it is on the first screen,
              // centred in the window's height below the step list (up to a point on very tall screens).
              <div className="flex flex-col lg:grid lg:min-h-[min(calc(100dvh-6.5rem),44rem)] lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[1fr_auto_auto_1fr] lg:gap-x-16">
                <div className="lg:col-start-1 lg:row-start-2">
                  <ScreenHead hero title={team ? "A business's New Year film" : "Your New Year film, with your logo"}>
                    {team ? (
                      "Pick a style, add the business's details, send."
                    ) : (
                      // the step list above already names the steps; a phone keeps its height for the film
                      <>
                        Free, in three quick steps<span className="lg:hidden">.</span>
                        <span className="hidden lg:inline">: pick a style, add your details, send it on WhatsApp.</span>
                      </>
                    )}
                  </ScreenHead>
                  <FilmKinds numbers={numbersFilm} onChoose={chooseKind} />
                </div>

                {/* Twenty-three ways for 2026 to turn into 2027 before the logo; Previous and Next play each one. The numbers film is one of a kind. */}
                <section aria-label={numbersFilm ? "The film of your numbers" : "Film style"} className="mt-5 lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:mt-0 lg:self-center">
                  <div ref={stageRef} className="flex items-center justify-center gap-3">
                    {!numbersFilm && <StyleArrow dir={-1} label={`Previous style: ${FILMS[(styleIndex + FILMS.length - 1) % FILMS.length].name}`} onClick={() => stepStyle(-1)} />}
                    <div className={`${FILM_FRAME} rounded-[1rem] ${FILM_BOX}`}>
                      <FilmPreview data={previewData} playKey={numbersFilm ? -1 : styleIndex} onReady={filmIsOn} label={`The ${filmStyle.name} film: ${filmStyleLine(filmStyle.id, previewData.branding.businessName)}`} />
                      <span aria-hidden="true" className="star-ring pointer-events-none absolute inset-0 rounded-[1rem]" />
                    </div>
                    {!numbersFilm && <StyleArrow dir={1} label={`Next style: ${FILMS[(styleIndex + 1) % FILMS.length].name}`} onClick={() => stepStyle(1)} />}
                  </div>
                </section>

                {/* The style being shown, and the button that chooses it: one gold action, beside what it acts on. */}
                <div ref={asideRef} className="mt-3 flex flex-col items-center text-center lg:col-start-1 lg:row-start-3 lg:mt-9 lg:max-w-[31rem] lg:items-start lg:text-left">
                  <div aria-live="polite" className="flex flex-col items-center lg:items-start">
                    <p className="text-[0.85rem] tabular-nums text-ink-faint">
                      {!numbersFilm ? `Style ${styleIndex + 1} of ${FILMS.length} · ${FILM_GROUP_NAMES[filmStyle.group]}` : sampled ? "Playing with sample numbers" : "Playing with your numbers"}
                    </p>
                    <p className="mt-0.5 font-display text-[1.5rem] font-semibold leading-tight text-starlight lg:text-[2rem]">{filmStyle.name}</p>
                    <p className="mt-1 max-w-[34ch] text-[0.95rem] leading-snug text-ink-dim text-pretty lg:max-w-[40ch] lg:text-[1rem]">{filmStyle.line}</p>
                  </div>
                  <div className="mt-4 flex w-full flex-col items-center gap-2 lg:mt-6 lg:w-auto lg:flex-row lg:gap-4">
                    <GoButton type="submit" className="w-full max-w-[24rem] lg:w-auto">
                      {numbersFilm ? "Choose this film" : "Choose this style"}
                    </GoButton>
                    <p className="text-[0.88rem] text-ink-faint">Next: {numbersFilm ? (team ? "the studio's numbers" : "add your numbers") : team ? "the business's details" : "your details"}</p>
                  </div>
                </div>
              </div>
            )}

            {screen === "details" && (
              // A phone: one column, the gold button riding at the foot of the screen.
              // A computer: the form, and beside it the film playing as it is typed.
              <div className="lg:grid lg:grid-cols-[minmax(0,34rem)_auto] lg:justify-between lg:gap-x-16">
                {/* The numbers film's street of houses keeps to the preview's side: its lines ran behind the house the numbers are typed into */}
                <div ref={numbersFilm ? asideRef : undefined} className="relative min-w-0">
                  <ScreenHead title={team ? "The details" : "Your details"}>
                    {numbersFilm
                      ? team
                        ? "The studio's numbers, the business, and who the film is for."
                        : "Your numbers, your business, and who the film is for. About two minutes."
                      : team
                        ? "The business, and who the film is for."
                        : "Your business, and who the film is for. About a minute."}
                  </ScreenHead>

                  <div className="relative mt-8 flex flex-col gap-11">
                    {!wide && !numbersFilm && <StageMark stageRef={stageRef} />}

                    {/* The numbers the film is made of, typed into the house they will stand in */}
                    {numbersFilm && (
                      <section aria-labelledby="sec-numbers" className="flex flex-col gap-5">
                        <SectionHead id="sec-numbers">{team ? "The studio's numbers" : "Your numbers"}</SectionHead>
                        <HouseNumbers
                          rows={draft.numbers}
                          error={numbersError}
                          onChange={(numbers) => {
                            update({ numbers });
                            setNumbersError(null);
                          }}
                          onCheck={checkRoom}
                        />
                        <DraftField id="numbers-note" label="A line about your studio · optional" hint="Set into the ground under the house.">
                          <input
                            id="numbers-note"
                            value={draft.numbersNote}
                            maxLength={MILESTONE_LIMITS.noteMax}
                            autoComplete="off"
                            enterKeyHint="next"
                            placeholder="e.g. Hyderabad · Since 2014"
                            onChange={(e) => update({ numbersNote: e.target.value })}
                            className={fieldInput}
                          />
                        </DraftField>
                      </section>
                    )}

                    {/* The business */}
                    <section aria-labelledby="sec-business" className="flex flex-col gap-4">
                      <SectionHead id="sec-business">{team ? "The business" : "Your business"}</SectionHead>

                      {lead ? (
                        <>
                          <div className="swap-in flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[0.92rem]">
                            <p className="flex min-w-0 items-center gap-2 text-ink-dim">
                              <Check className="size-4 shrink-0 text-gold" strokeWidth={2.2} aria-hidden="true" />
                              <span className="min-w-0 truncate">
                                Saved for this visit{lead.email ? <span> · {lead.email}</span> : null}
                              </span>
                            </p>
                            <button type="button" onClick={startOver} className="-my-2 py-2 text-ink-dim underline underline-offset-4 hover:text-starlight">
                              {team ? "Another business" : "Not your business? Start again"}
                            </button>
                          </div>
                          <DraftField id="display-name" label="Business name on the film" error={displayError}>
                            <input
                              id="display-name"
                              value={draft.displayName}
                              maxLength={BUSINESS_LIMITS.displayNameMax}
                              autoComplete="organization"
                              enterKeyHint="next"
                              aria-required="true"
                              aria-invalid={Boolean(displayError)}
                              aria-describedby={displayError ? "display-name-error" : undefined}
                              onChange={(e) => setDisplayName(e.target.value)}
                              className={fieldInput}
                            />
                          </DraftField>
                          <DraftField id="display-email" label="Email · optional">
                            <input
                              id="display-email"
                              type="email"
                              inputMode="email"
                              value={draft.email}
                              maxLength={BUSINESS_LIMITS.emailMax}
                              autoComplete="email"
                              enterKeyHint="next"
                              placeholder="e.g. hello@apexstudio.in"
                              onChange={(e) => update({ email: e.target.value })}
                              className={fieldInput}
                            />
                          </DraftField>
                        </>
                      ) : (
                        <>
                          <GateField
                            id="lead-name"
                            label="Business name"
                            value={gate.businessName}
                            max={BUSINESS_LIMITS.leadNameMax}
                            error={gateErrors.businessName}
                            autoComplete="organization"
                            placeholder="e.g. Apex Studio"
                            onChange={(v) => setGateField("businessName", v)}
                          />
                          <div className="grid gap-4 sm:grid-cols-2">
                            <GateField
                              id="lead-email"
                              label={team ? "Email · optional" : "Email"}
                              type="email"
                              inputMode="email"
                              value={gate.email}
                              max={BUSINESS_LIMITS.emailMax}
                              error={gateErrors.email}
                              autoComplete="email"
                              placeholder="e.g. hello@apexstudio.in"
                              required={!team}
                              onChange={(v) => setGateField("email", v)}
                            />
                            <GateField
                              id="lead-phone"
                              label={team ? "Phone · optional" : "Phone"}
                              type="tel"
                              inputMode="tel"
                              value={gate.phone}
                              max={BUSINESS_LIMITS.phoneMax}
                              error={gateErrors.phone}
                              autoComplete="tel"
                              placeholder="e.g. +91 98765 43210"
                              required={!team}
                              onChange={(v) => setGateField("phone", v)}
                            />
                          </div>
                          {!team && (
                            <p className="-mt-1 text-[0.82rem] leading-snug text-ink-faint">
                              Interioring keeps these to talk to you about your film and our work. We don't share them.
                            </p>
                          )}
                        </>
                      )}

                      <button
                        type="button"
                        role="switch"
                        aria-checked={showEmailOn}
                        disabled={!draft.email.trim()}
                        onClick={() => update({ showEmail: !draft.showEmail })}
                        className="group inline-flex min-h-11 items-center gap-3 self-start text-left text-[0.98rem] text-ink disabled:opacity-50"
                      >
                        <span
                          aria-hidden="true"
                          className={`relative h-7 w-12 shrink-0 rounded-full transition-[background-color,box-shadow] duration-300 ${
                            showEmailOn ? "bg-gold" : "star-ring bg-night-900/60"
                          }`}
                        >
                          <span
                            className={`absolute top-1 size-5 rounded-full transition-[transform,background-color] duration-300 ease-[var(--ease-spring)] ${
                              showEmailOn ? "translate-x-6 bg-night-950" : "translate-x-1 bg-ink-dim"
                            }`}
                          />
                        </span>
                        Show the email on the film
                      </button>

                      {/* The logo: a cell of the same drawing, with a drop target on a computer. */}
                      <div>
                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDragging(true);
                          }}
                          onDragLeave={() => setDragging(false)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setDragging(false);
                            void pickLogo(e.dataTransfer.files[0]);
                          }}
                          className={`draft-field cursor-default ${logoError ? "is-invalid" : ""} ${dragging ? "is-over" : ""}`}
                        >
                          <span className="draft-label">Logo · optional</span>
                          <div className="mt-2 flex items-center gap-4 pb-1">
                            <div
                              className={`grid size-16 shrink-0 place-items-center overflow-hidden rounded-full ${
                                logoUrl ? "bg-[#f6f1e7] [box-shadow:0_0_0_2px_var(--color-gold),0_6px_18px_-6px_color-mix(in_srgb,var(--color-gold)_55%,transparent)]" : "logo-well"
                              }`}
                            >
                              {logoUrl ? (
                                <img src={logoUrl} alt="Your logo" className="size-[70%] object-contain" />
                              ) : (
                                <ImagePlus className="size-6 text-ink-dim" strokeWidth={1.6} aria-hidden="true" />
                              )}
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                              <div className="flex flex-wrap gap-x-1">
                                <button
                                  id="logo-pick"
                                  type="button"
                                  disabled={logoBusy}
                                  onClick={() => fileRef.current?.click()}
                                  className="-mx-1 inline-flex min-h-10 items-center gap-1.5 rounded-full px-1 text-[1rem] font-semibold text-starlight underline-offset-4 hover:underline disabled:opacity-60"
                                >
                                  <Upload className="size-4" strokeWidth={1.8} aria-hidden="true" />
                                  {logoBusy ? "Preparing your logo…" : logoUrl ? "Replace logo" : "Add your logo"}
                                </button>
                                {logoUrl && !logoBusy && (
                                  <button
                                    type="button"
                                    onClick={removeLogo}
                                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-[0.92rem] text-ink-dim underline-offset-4 hover:text-starlight hover:underline"
                                  >
                                    <Trash2 className="size-4" strokeWidth={1.8} aria-hidden="true" />
                                    Remove
                                  </button>
                                )}
                              </div>
                              <p className="text-[0.84rem] leading-snug text-ink-faint">
                                <span className="hidden sm:inline">Or drop it here. </span>PNG, JPG, WebP or SVG, up to 2 MB.
                              </p>
                            </div>
                            <input
                              ref={fileRef}
                              type="file"
                              accept={LOGO_ACCEPT}
                              className="sr-only"
                              tabIndex={-1}
                              aria-hidden="true"
                              onChange={(e) => void pickLogo(e.target.files?.[0])}
                            />
                          </div>
                        </div>
                        <p role="alert" className={`text-[0.88rem] ${logoError ? "mt-1.5 text-alert" : ""}`}>
                          {logoError}
                        </p>
                      </div>
                    </section>

                    {/* The greeting */}
                    <section aria-labelledby="sec-greeting" className="flex flex-col gap-4">
                      <SectionHead id="sec-greeting">The greeting</SectionHead>

                      <div>
                        <DraftField id="recipient" label="Who it's for" error={nameError}>
                          <input
                            id="recipient"
                            aria-required="true"
                            value={draft.name}
                            maxLength={LIMITS.nameMax}
                            autoComplete="off"
                            autoCapitalize="words"
                            enterKeyHint="next"
                            placeholder="A client's name, or pick a group"
                            aria-invalid={Boolean(nameError)}
                            aria-describedby={nameError ? "recipient-error" : "audience-hint"}
                            onChange={(e) => {
                              update({ name: e.target.value });
                              if (nameError) setNameError("");
                            }}
                            className={`${fieldInput} text-[1.25rem]`}
                          />
                        </DraftField>
                        <p id="audience-hint" className="mt-3 text-[0.88rem] text-ink-dim">
                          Or send one film to a whole group:
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {AUDIENCES.map((a) => (
                            <Chip key={a} on={draft.name.trim() === a} onClick={() => pickAudience(a)}>
                              {a}
                            </Chip>
                          ))}
                        </div>
                      </div>

                      <div className="mt-3">
                        <p id="wish-groups" className="text-[0.88rem] text-ink-dim">
                          Ready-made wishes for
                        </p>
                        <div role="radiogroup" aria-labelledby="wish-groups" className="mt-1.5 flex flex-wrap gap-2">
                          {WISH_GROUPS.map((g) => {
                            const on = group.id === g.id;
                            return (
                              <Chip
                                key={g.id}
                                id={`wgroup-${g.id}`}
                                role="radio"
                                aria-checked={on}
                                tabIndex={on ? 0 : -1}
                                on={on}
                                onClick={() => chooseGroup(g.id)}
                                onKeyDown={(e) => onGroupKey(e, g.id)}
                              >
                                {g.label}
                              </Chip>
                            );
                          })}
                        </div>
                        <DraftField
                          id="wish"
                          label="Your wish"
                          className="mt-4"
                          aside={
                            <span className="tabular-nums" aria-live="polite">
                              {draft.message.length}/{LIMITS.messageMax}
                            </span>
                          }
                        >
                          <textarea
                            id="wish"
                            ref={wishRef}
                            value={draft.message}
                            maxLength={LIMITS.messageMax}
                            rows={1}
                            placeholder="Write your own wish for 2027"
                            onChange={(e) => update({ message: e.target.value, edited: true })}
                            className="mt-1 block w-full resize-none overflow-hidden bg-transparent text-[1.08rem] leading-[1.5] text-ink placeholder:text-ink-faint focus:outline-none"
                          />
                        </DraftField>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <Button onClick={anotherWish}>
                            <RefreshCw className="size-4" strokeWidth={1.8} aria-hidden="true" />
                            Another wish
                          </Button>
                          <Button
                            variant="quiet"
                            onClick={() => {
                              update({ message: "", edited: true });
                              wishRef.current?.focus();
                            }}
                          >
                            <Eraser className="size-4" strokeWidth={1.8} aria-hidden="true" />
                            Write my own
                          </Button>
                        </div>
                      </div>

                      <DraftField
                        id="sender"
                        label="Signed by · optional"
                        className="mt-3"
                        hint={
                          signed
                            ? `Shown under the wish: “With love, ${from}”.`
                            : "The film already ends with your business's name. Add a person or team to sign the wish too."
                        }
                      >
                        <input
                          id="sender"
                          value={draft.sender}
                          maxLength={LIMITS.senderMax}
                          autoCapitalize="words"
                          enterKeyHint="done"
                          placeholder={displayName || "Your business"}
                          onChange={(e) => update({ sender: e.target.value, senderTouched: true })}
                          className={fieldInput}
                        />
                      </DraftField>
                    </section>
                  </div>

                  <StepBar onBack={back} error={saveError}>
                    <GoButton type="submit" className="min-w-0 flex-1 whitespace-nowrap" disabled={busy} aria-busy={stage !== "idle"} arrow={!busy}>
                      {stage === "lead"
                        ? "Saving your details…"
                        : stage === "logo"
                          ? "Uploading your logo…"
                          : stage === "greeting"
                            ? "Striking midnight…"
                            : logoBusy
                              ? "Preparing your logo…"
                              : saveError
                                ? "Try again"
                                : "Make my film"}
                    </GoButton>
                  </StepBar>
                  {!wide && numbersFilm && <StageMark stageRef={stageRef} foot />}
                </div>

                {/* A computer: the film beside the form, playing the greeting as it is typed. */}
                {wide && (
                  <aside aria-label="Live preview" className="sticky top-6 flex flex-col items-center self-start pt-2">
                    <div ref={stageRef} className={`${FILM_FRAME} rounded-[1rem] ${LIVE_BOX}`}>
                      <FilmPreview
                        data={previewData}
                        playKey={livePlay}
                        label={`Your greeting for ${previewData.recipientName}, in the ${filmStyle.name} style: ${filmStyleLine(filmStyle.id, previewData.branding.businessName)} Then the wish "${draft.message}".`}
                      />
                      <span aria-hidden="true" className="star-ring pointer-events-none absolute inset-0 rounded-[1rem]" />
                    </div>
                    <p className="mt-3 text-[0.82rem] uppercase tracking-[0.12em] text-ink-faint">{sampled ? "Live preview · sample numbers" : "Live preview"}</p>
                    <div className="mt-1 flex items-center gap-1 text-[0.92rem]">
                      <span className="font-display text-[1.1rem] font-semibold text-starlight">{filmStyle.name}</span>
                      <button type="button" onClick={() => go("film")} className="ml-2 inline-flex min-h-10 items-center px-1 text-ink-dim underline underline-offset-4 hover:text-starlight">
                        Change
                      </button>
                      <button type="button" onClick={() => setLivePlay((k) => k + 1)} className="inline-flex min-h-10 items-center gap-1.5 px-2 text-ink-dim hover:text-starlight">
                        <RotateCcw className="size-4" strokeWidth={1.8} aria-hidden="true" />
                        Replay
                      </button>
                    </div>
                  </aside>
                )}
              </div>
            )}

            {screen === "share" && created && (
              <ShareStep
                key={created.id}
                greeting={created}
                team={team}
                stageRef={stageRef}
                head={
                  <ScreenHead title="Your film is ready">
                    For {created.recipientName}. Send it on WhatsApp, or save it for your Status.
                  </ScreenHead>
                }
                onChange={changePart}
                onAnother={another}
                onOpen={openGreeting}
              />
            )}
          </div>
        </form>

        {team && <LeadsPanel teamKey={teamKey} onDenied={() => setTeamKey("")} />}

        <footer className="mt-12 flex flex-col items-start gap-3">
          <MakerMark />
          <p className="max-w-[44ch] text-[0.8rem] leading-snug text-ink-faint">
            Greetings and logos are kept for 45 days. Want one made for you, or a film for your whole client list?{" "}
            <a href="https://www.interioring.com" target="_blank" rel="noopener" className="underline underline-offset-4 hover:text-ink">
              Talk to Interioring
            </a>
            .
          </p>
        </footer>
      </main>
    </div>
  );
}

/**
 * The two kinds of film (the user's request, 22 Dec 2026: "a separate film with their details on
 * that film"): a New Year film in one of the twenty-three styles, or the film made of the studio's own
 * numbers. Two halves of one floor, the chosen one lit.
 */
function FilmKinds({ numbers, onChoose }: { numbers: boolean; onChoose: (numbers: boolean) => void }) {
  const onKey = (e: React.KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    onChoose(!numbers);
    requestAnimationFrame(() => document.getElementById(numbers ? "kind-style" : "kind-numbers")?.focus());
  };
  return (
    <div role="radiogroup" aria-label="Kind of film" onKeyDown={onKey} className="film-kinds">
      {([false, true] as const).map((n) => (
        <button
          key={String(n)}
          id={n ? "kind-numbers" : "kind-style"}
          type="button"
          role="radio"
          aria-checked={numbers === n}
          tabIndex={numbers === n ? 0 : -1}
          onClick={() => onChoose(n)}
          className="film-kind"
        >
          {n ? "Your work in numbers" : "New Year films"}
        </button>
      ))}
    </div>
  );
}

/** The three steps. Done steps can be gone back to; the one being worked on is lit champagne. */
function StepRail({ step, onGo }: { step: 1 | 2 | 3; onGo: (screen: Screen) => void }) {
  return (
    <nav aria-label="Steps">
      <ol className="flex items-center gap-2">
        {STEPS.map((s, i) => {
          const done = s.n < step;
          const current = s.n === step;
          return (
            <li key={s.n} className="flex min-w-0 flex-1 items-center gap-2 last:flex-none" aria-current={current ? "step" : undefined}>
              {done ? (
                <button
                  type="button"
                  onClick={() => onGo(s.screen)}
                  aria-label={`Back to step ${s.n}: ${s.label}`}
                  className="group -m-1.5 inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full p-1.5"
                >
                  <StepNumber n={s.n} />
                  <span className="text-[0.88rem] font-medium text-ink-dim transition-colors group-hover:text-starlight">{s.label}</span>
                </button>
              ) : (
                <span className="inline-flex min-h-8 shrink-0 items-center gap-2">
                  <StepNumber n={s.n} active={current} />
                  <span className={`text-[0.88rem] font-medium ${current ? "text-ink" : "text-ink-faint"}`}>
                    {current && <span className="sr-only">Step {s.n} of 3: </span>}
                    {s.label}
                  </span>
                </span>
              )}
              {i < STEPS.length - 1 && <span aria-hidden="true" className={`h-px min-w-3 flex-1 ${done ? "bg-starlight/35" : "bg-starlight/15"}`} />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** A screen's heading: it takes focus when the screen opens, so a screen reader starts there. */
export function ScreenHead({ title, hero = false, children }: { title: string; hero?: boolean; children?: React.ReactNode }) {
  return (
    <header>
      <h1
        id="screen-title"
        tabIndex={-1}
        className={`font-display font-semibold tracking-[-0.02em] text-starlight text-balance focus:outline-none ${
          hero ? "text-[2rem] leading-[1.03] min-[400px]:text-[2.25rem] sm:text-[3rem] sm:leading-[1]" : "text-[2.15rem] leading-[1.02] sm:text-[2.5rem]"
        }`}
      >
        {title}
      </h1>
      {children && <p className="mt-3 max-w-[38ch] text-[1.02rem] leading-snug text-ink-dim text-pretty">{children}</p>}
    </header>
  );
}

/** A part of the form: its name in the lettering face, ruled off like a sheet's section. */
function SectionHead({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <h2 id={id} className="shrink-0 font-display text-[1.45rem] font-semibold leading-none text-starlight">
        {children}
      </h2>
      <span aria-hidden="true" className="h-px flex-1 bg-[linear-gradient(to_right,color-mix(in_srgb,var(--color-starlight)_28%,transparent),transparent)]" />
    </div>
  );
}

/**
 * Where the night is drawn on the details screen on a phone: a box the picker's size, out of sight
 * at the top, or at the `foot` of the form, where the numbers film's street runs under the last
 * buttons instead of through the words.
 */
function StageMark({ stageRef, foot = false }: { stageRef: React.RefObject<HTMLDivElement | null>; foot?: boolean }) {
  return (
    <div ref={stageRef} aria-hidden="true" className={`pointer-events-none absolute inset-x-0 flex justify-center ${foot ? "-bottom-6" : "top-0"}`}>
      <div className={`aspect-[9/16] ${FILM_BOX}`} />
    </div>
  );
}

/**
 * Back, and the step's gold button, at the end of the form on a phone and a computer alike. A bar
 * pinned to the foot of a phone screen covered the last field, and a solid strip there cut across
 * the film's colours (the user's reports, 21 Dec 2026), so it simply follows the last field.
 */
function StepBar({ onBack, error, children }: { onBack?: () => void; error?: string; children: React.ReactNode }) {
  return (
    <div className="mt-10 flex flex-col gap-2.5 md:mt-12">
      {error && (
        <p role="alert" className="text-center text-[0.92rem] text-alert">
          {error}
        </p>
      )}
      <div className="flex items-center gap-2.5">
        {onBack && <BackButton onClick={onBack} />}
        {children}
      </div>
    </div>
  );
}

/** A choice in a row of them: a ring, filled starlight when chosen. */
function Chip({ on, className = "", children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { on: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={rest.role ? undefined : on}
      className={`min-h-10 shrink-0 rounded-full px-3.5 text-[0.92rem] font-medium transition-[transform,background-color,color,box-shadow] duration-300 ease-[var(--ease-spring)] active:scale-95 ${
        on ? "bg-starlight text-night-950 shadow-[0_8px_22px_-12px_color-mix(in_srgb,var(--color-gold)_70%,transparent)]" : "star-ring text-ink-dim hover:scale-[1.04] hover:text-starlight"
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

/** One of the business's contact details. */
function GateField(props: {
  id: string;
  label: string;
  value: string;
  max: number;
  error?: string;
  type?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
  placeholder?: string;
  required?: boolean;
  onChange: (value: string) => void;
}) {
  const { id, label, value, max, error, required = true } = props;
  return (
    <DraftField id={id} label={label} error={error}>
      <input
        id={id}
        type={props.type ?? "text"}
        inputMode={props.inputMode}
        value={value}
        maxLength={max}
        autoComplete={props.autoComplete}
        placeholder={props.placeholder}
        enterKeyHint="next"
        aria-required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => props.onChange(e.target.value)}
        className={fieldInput}
      />
    </DraftField>
  );
}

/** /team without a key: ask for it once for the session; the server checks it. */
function TeamKeyGate({ onKey }: { onKey: (key: string) => void }) {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const open = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim()) {
      setErr("Enter the team key.");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      await fetchLeads(key.trim());
      try {
        sessionStorage.setItem(TEAM_KEY_KEY, key.trim());
      } catch {
        // storage unavailable
      }
      onKey(key.trim());
    } catch (error) {
      setErr(error instanceof ApiError && error.status === 401 ? "That team key isn't right." : error instanceof Error ? error.message : "We couldn't check the key.");
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    document.title = "Team · Business greetings · New Year 2027";
  }, []);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[26rem] flex-col justify-center px-6">
      <form onSubmit={open} noValidate className="rise-in flex flex-col gap-4">
        <h1 className="font-display text-[2.2rem] font-semibold leading-none text-starlight">Team</h1>
        <p className="text-[0.98rem] text-ink-dim">Business greetings and leads. Enter the team key to open.</p>
        <DraftField id="team-key" label="Team key" error={err}>
          <input
            id="team-key"
            type="password"
            autoComplete="current-password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            aria-invalid={Boolean(err)}
            aria-describedby="team-key-error"
            className={fieldInput}
          />
        </DraftField>
        <Button type="submit" variant="flame" disabled={busy} aria-busy={busy}>
          {busy ? "Checking…" : "Open"}
        </Button>
      </form>
    </main>
  );
}

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** The team's list of leads, with their greetings, and exports. */
function LeadsPanel({ teamKey, onDenied }: { teamKey: string; onDenied: () => void }) {
  const [leads, setLeads] = useState<TeamLead[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    setErr("");
    try {
      setLeads((await fetchLeads(teamKey)).leads);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        try {
          sessionStorage.removeItem(TEAM_KEY_KEY);
        } catch {
          // ignore
        }
        onDenied();
      } else setErr(error instanceof Error ? error.message : "We couldn't load the leads.");
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamKey]);
  const day = new Date().toISOString().slice(0, 10);
  const fmt = (ms: number) => new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  return (
    <section aria-labelledby="leads-title" className="mt-16">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="leads-title" className="font-display text-[1.8rem] font-semibold leading-none text-starlight">
          Leads {leads ? <span className="font-ui text-[1rem] font-medium text-ink-dim">({leads.length})</span> : null}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="quiet" onClick={() => void load()} disabled={busy}>
            <RefreshCw className="size-4" strokeWidth={1.8} aria-hidden="true" />
            Refresh
          </Button>
          <Button
            onClick={async () => {
              try {
                saveFile(await fetchLeadsCsv(teamKey), `business-leads-${day}.csv`);
              } catch (error) {
                setErr(error instanceof Error ? error.message : "We couldn't export the leads.");
              }
            }}
          >
            <Download className="size-4" strokeWidth={1.8} aria-hidden="true" />
            CSV
          </Button>
          <Button
            disabled={!leads}
            onClick={() => leads && saveFile(new Blob([JSON.stringify(leads, null, 2)], { type: "application/json" }), `business-leads-${day}.json`)}
          >
            <Download className="size-4" strokeWidth={1.8} aria-hidden="true" />
            JSON
          </Button>
        </div>
      </div>
      <p role="alert" className={err ? "mt-3 text-[0.9rem] text-alert" : ""}>
        {err}
      </p>
      {leads && leads.length === 0 && <p className="mt-4 text-ink-dim">No leads yet. They appear here as businesses pass step 1.</p>}
      <ol className="mt-4 flex flex-col">
        {leads?.map((l) => (
          <li key={l.id} className="star-edge flex flex-col gap-1 py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="text-[1.08rem] font-semibold text-ink">{l.businessName}</span>
              <span className="text-[0.82rem] text-ink-faint tabular-nums">
                {fmt(l.createdAt)} · {l.source}
              </span>
            </div>
            <span className="text-[0.92rem] text-ink-dim [overflow-wrap:anywhere]">
              {[l.email, l.phone].filter(Boolean).join(" · ") || "No contact details"}
            </span>
            {l.sourceGreetingId && (
              <a href={href(`/g/${l.sourceGreetingId}`)} target="_blank" rel="noopener" className="w-fit text-[0.85rem] text-ink-faint underline underline-offset-4 hover:text-ink">
                Came from greeting {l.sourceGreetingId}
              </a>
            )}
            {l.greetings.length > 0 && (
              <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[0.88rem]">
                {l.greetings.map((g) => (
                  <li key={g.id}>
                    <a href={g.url} target="_blank" rel="noopener" className={`underline underline-offset-4 hover:text-starlight ${g.live ? "text-ink" : "text-ink-faint line-through"}`}>
                      For {g.recipientName}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
