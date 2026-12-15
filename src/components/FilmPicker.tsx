import { ChevronLeft, ChevronRight } from "lucide-react";
import { FILMS, FILM_GROUP_NAMES, type FilmStyleId } from "../../shared/filmStyles.ts";

/** A round Previous / Next button for stepping through the films. */
export function StyleArrow({ dir, label, onClick }: { dir: -1 | 1; label: string; onClick: () => void }) {
  const Icon = dir < 0 ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="star-ring grid size-12 shrink-0 place-items-center rounded-full bg-night-950/50 text-ink backdrop-blur-[2px] transition-[transform,color,background-color] duration-300 ease-[var(--ease-spring)] hover:scale-[1.06] hover:bg-night-900/60 hover:text-starlight active:scale-95"
    >
      <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}

/**
 * The maker's stage and its film picker (the user's request, 15 Dec 2026: every film in the
 * final app). The canvas draws the chosen film and the typed name inside the `stageRef` box;
 * Previous and Next step through the twenty films, the Drawing Set first. On a phone they sit
 * either side of the film's name under the box; from `md` up, where that row would fall
 * below the fold on a laptop, they sit on the box's own edges and the name stays below it.
 * (The studio's picker, pages/Business.tsx, is the same idea with the film between its arrows.)
 */
export function FilmStage({ stageRef, film, onChange }: { stageRef: React.RefObject<HTMLDivElement | null>; film: FilmStyleId; onChange: (id: FilmStyleId) => void }) {
  const at = Math.max(0, FILMS.findIndex((f) => f.id === film));
  const shown = FILMS[at];
  const move = (by: number) => FILMS[(at + by + FILMS.length) % FILMS.length];
  const previous = <StyleArrow dir={-1} label={`Previous film: ${move(-1).name}`} onClick={() => onChange(move(-1).id)} />;
  const next = <StyleArrow dir={1} label={`Next film: ${move(1).name}`} onClick={() => onChange(move(1).id)} />;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="relative">
        <div ref={stageRef} aria-hidden="true" className="card-studio-stage h-[min(23rem,46svh)] w-full sm:h-[min(30rem,58svh)]" />
        <div className="absolute inset-y-0 left-3 hidden items-center md:flex">{previous}</div>
        <div className="absolute inset-y-0 right-3 hidden items-center md:flex">{next}</div>
      </div>
      <section aria-label="Film" className="flex items-center justify-between gap-3 md:justify-center">
        <div className="md:hidden">{previous}</div>
        <div aria-live="polite" className="min-w-0 flex-1 text-center">
          <p className="text-[0.85rem] tabular-nums text-ink-dim">
            Film {at + 1} of {FILMS.length} · {FILM_GROUP_NAMES[shown.group]}
          </p>
          <p className="mt-0.5 font-display text-[1.35rem] font-semibold leading-tight text-starlight text-balance">{shown.name}</p>
          <p className="mx-auto mt-1 hidden max-w-[34ch] text-[0.92rem] leading-snug text-ink-dim text-pretty sm:block">{shown.line}</p>
        </div>
        <div className="md:hidden">{next}</div>
      </section>
    </div>
  );
}
