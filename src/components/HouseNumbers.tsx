import { ChevronDown, PencilLine } from "lucide-react";
import { MILESTONE_LABELS, MILESTONE_LIMITS, cleanValue, type Milestone } from "../../shared/milestones.ts";
import { PickList, type PickOption } from "./PickList.tsx";

const OTHER = "other";
/** One example a room, in the order they stand. */
const EXAMPLES = ["148", "130", "12", "5"];
const isPreset = (label: string) => (MILESTONE_LABELS as readonly string[]).includes(label);

export interface NumbersError {
  /** The room at fault. */
  index: number;
  field: "value" | "label";
  message: string;
}

/**
 * The studio's numbers, typed into the house they will stand in (the Full House, the user's request
 * of 22 Dec 2026): four rooms in section, each a number and what it counts, and a room lights up
 * once its number is in. What it counts is chosen from a list (which offers only what no other room
 * says) or written in. The film leaves out the rooms left empty.
 */
export function HouseNumbers({
  rows,
  error,
  onChange,
  onCheck,
}: {
  rows: readonly Milestone[];
  error: NumbersError | null;
  onChange: (rows: Milestone[]) => void;
  /** A number has been left: say so now if it can't be read, rather than at the end of the form. */
  onCheck: (index: number) => void;
}) {
  const set = (index: number, patch: Partial<Milestone>) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const choices = (index: number): PickOption[] => [
    ...MILESTONE_LABELS.filter((label) => !rows.some((r, i) => i !== index && r.label === label)).map((label) => ({ value: label, label })),
    { value: OTHER, label: "Write my own", icon: <PencilLine className="size-4 shrink-0" strokeWidth={1.8} aria-hidden="true" /> },
  ];
  /** From the list: one of its labels, or an empty line to write one on. The label's control may be another element after it, so focus follows. */
  const pick = (index: number, value: string) => {
    if (value !== OTHER) set(index, { label: value });
    else if (isPreset(rows[index]!.label)) set(index, { label: "" });
    requestAnimationFrame(() => document.getElementById(`number-label-${index}`)?.focus());
  };

  return (
    <div>
      <div className="house">
        {rows.map((row, i) => {
          const wrong = error?.index === i ? error.field : null;
          const listed = isPreset(row.label);
          const describe = wrong ? "numbers-error" : "numbers-hint";
          return (
            <div key={i} className={`house-room ${row.value.trim() ? "is-written" : ""} ${wrong ? "is-invalid" : ""}`}>
              <input
                id={`number-${i}`}
                value={row.value}
                maxLength={MILESTONE_LIMITS.valueMax + 3}
                autoComplete="off"
                enterKeyHint="next"
                placeholder={`e.g. ${EXAMPLES[i]}`}
                aria-label={`${row.label || "Number"}, room ${i + 1}`}
                aria-invalid={wrong === "value"}
                aria-describedby={describe}
                onChange={(e) => set(i, { value: e.target.value })}
                onBlur={() => {
                  const tidy = cleanValue(row.value, row.label);
                  if (tidy && tidy !== row.value) set(i, { value: tidy });
                  onCheck(i);
                }}
                className="house-number"
              />
              <span className="house-label">
                {listed ? (
                  <PickList id={`number-label-${i}`} label={`What the number in room ${i + 1} counts`} value={row.label} options={choices(i)} onPick={(value) => pick(i, value)}>
                    <span className="truncate">{row.label}</span>
                    <ChevronDown className="pick-arrow" strokeWidth={2.2} aria-hidden="true" />
                  </PickList>
                ) : (
                  <>
                    <input
                      id={`number-label-${i}`}
                      value={row.label}
                      maxLength={MILESTONE_LIMITS.labelMax}
                      autoComplete="off"
                      autoCapitalize="sentences"
                      placeholder="e.g. Villas"
                      aria-label={`What the number in room ${i + 1} counts`}
                      aria-invalid={wrong === "label"}
                      aria-describedby={describe}
                      onChange={(e) => set(i, { label: e.target.value })}
                    />
                    <PickList id={`number-list-${i}`} label={`Choose what the number in room ${i + 1} counts from the list`} value={OTHER} options={choices(i)} onPick={(value) => pick(i, value)} className="is-arrow">
                      <ChevronDown className="pick-arrow" strokeWidth={2.2} aria-hidden="true" />
                    </PickList>
                  </>
                )}
              </span>
            </div>
          );
        })}
      </div>
      <p id="numbers-error" role="alert" className={`text-[0.88rem] ${error ? "mt-4 text-alert" : ""}`}>
        {error?.message}
      </p>
      {!error && (
        <p id="numbers-hint" className="mt-4 text-[0.88rem] leading-snug text-ink-dim">
          One is enough, four fill the house. Rooms you leave empty are left out.
        </p>
      )}
    </div>
  );
}
