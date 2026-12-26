import { useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { DraftField, fieldInput } from "../components/DraftField.tsx";
import { Button } from "../components/ui.tsx";
import { ApiError, fetchLeads, fetchLeadsCsv, type TeamLead } from "../lib/api.ts";
import { TEAM_KEY_KEY } from "../lib/business.ts";
import { href } from "../lib/router.ts";

/**
 * /team: the business owners who left their details, and nothing else (the user's request,
 * 26 Dec 2026; until then the page was the whole business studio with this list under it).
 * The team key (the TEAM_KEY secret) opens it, once for the tab's session.
 */
export default function Team() {
  const [teamKey, setTeamKey] = useState(() => {
    try {
      return sessionStorage.getItem(TEAM_KEY_KEY) ?? "";
    } catch {
      return "";
    }
  });
  useEffect(() => {
    document.title = "Business owners · Team · New Year 2027";
  }, []);
  return teamKey ? <Owners teamKey={teamKey} onDenied={() => setTeamKey("")} /> : <TeamKeyGate onKey={setTeamKey} />;
}

/** Without a key: ask for it; the server checks it. */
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
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[26rem] flex-col justify-center px-6">
      <form onSubmit={open} noValidate className="rise-in flex flex-col gap-4">
        <h1 className="font-display text-[2.2rem] font-semibold leading-none text-starlight">Team</h1>
        <p className="text-[0.98rem] text-ink-dim">The business owners who left their details. Enter the team key to open.</p>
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

const when = (ms: number) => new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const link = "underline decoration-starlight/30 underline-offset-4 hover:text-starlight hover:decoration-current";

/** Every business owner, newest first: how to reach them and what they made, with the list as a file. */
function Owners({ teamKey, onDenied }: { teamKey: string; onDenied: () => void }) {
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
      } else setErr(error instanceof Error ? error.message : "We couldn't load the business owners.");
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamKey]);
  const day = new Date().toISOString().slice(0, 10);
  return (
    <main className="mx-auto w-full max-w-[64rem] px-6 pt-[max(2.5rem,env(safe-area-inset-top))] pb-16 md:pt-14">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-5">
        <div>
          <h1 className="font-display text-[2.15rem] font-semibold leading-none tracking-[-0.02em] text-starlight sm:text-[2.6rem]">
            Business owners {leads ? <span className="font-ui text-[1.05rem] font-medium tracking-normal text-ink-dim">({leads.length})</span> : null}
          </h1>
          <p className="mt-3 text-[1rem] text-ink-dim">Who left their details to make a film, newest first.</p>
        </div>
        <div className="-ml-3 flex flex-wrap gap-2 sm:ml-0">
          <Button variant="quiet" onClick={() => void load()} disabled={busy}>
            <RefreshCw className="size-4" strokeWidth={1.8} aria-hidden="true" />
            Refresh
          </Button>
          <Button
            onClick={async () => {
              try {
                saveFile(await fetchLeadsCsv(teamKey), `business-leads-${day}.csv`);
              } catch (error) {
                setErr(error instanceof Error ? error.message : "We couldn't export the list.");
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
      </header>
      <p role="alert" className={err ? "mt-5 text-[0.95rem] text-alert" : ""}>
        {err}
      </p>
      {!leads && busy && <p className="mt-8 text-ink-dim">Loading…</p>}
      {leads?.length === 0 && <p className="mt-8 text-ink-dim">No business owners yet. They appear here once they make a film.</p>}
      <ol className="mt-8 flex flex-col">
        {leads?.map((l) => (
          <li
            key={l.id}
            className="grid gap-x-8 gap-y-2 border-t border-starlight/15 py-5 last:border-b md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_minmax(0,1fr)]"
          >
            <div className="min-w-0">
              <h2 className="text-[1.12rem] font-semibold leading-snug text-ink [overflow-wrap:anywhere]">{l.businessName}</h2>
              <p className="mt-0.5 text-[0.86rem] text-ink-faint tabular-nums">
                {when(l.createdAt)}
                {l.source === "team" && " · added by our team"}
              </p>
            </div>
            <div className="flex min-w-0 flex-col items-start gap-1 text-[1rem] text-ink [overflow-wrap:anywhere]">
              {l.email && (
                <a href={`mailto:${l.email}`} className={link}>
                  {l.email}
                </a>
              )}
              {l.phone && (
                <a href={`tel:${l.phone.replace(/[^\d+]/g, "")}`} className={`${link} tabular-nums`}>
                  {l.phone}
                </a>
              )}
              {!l.email && !l.phone && <span className="text-ink-dim">No contact details</span>}
            </div>
            <div className="min-w-0 text-[0.92rem] text-ink-dim">
              {l.greetings.length > 0 ? (
                <ul className="flex flex-wrap gap-x-3 gap-y-1">
                  {l.greetings.map((g) => (
                    <li key={g.id}>
                      <a href={g.url} target="_blank" rel="noopener" className={g.live ? link : "text-ink-faint line-through"}>
                        For {g.recipientName}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-ink-faint">No greeting made</span>
              )}
              {l.sourceGreetingId && (
                <a href={href(`/g/${l.sourceGreetingId}`)} target="_blank" rel="noopener" className={`mt-1 block w-fit text-[0.85rem] text-ink-faint ${link}`}>
                  Came from greeting {l.sourceGreetingId}
                </a>
              )}
            </div>
          </li>
        ))}
      </ol>
    </main>
  );
}
