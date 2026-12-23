import { useLayoutEffect, useRef, useState } from "react";

/** The input inside a DraftField: transparent, the writing in starlight. */
export const fieldInput = "mt-1.5 block w-full bg-transparent text-[1.12rem] font-medium leading-snug text-starlight placeholder:font-normal placeholder:text-ink-faint focus:outline-none";

/**
 * A field on the gallery floor (src/styles.css, `.draft-field`): the label with its lamp above,
 * the writing standing on a floor that lights along its whole length on focus. Clicking anywhere
 * on it focuses the field.
 */
export function DraftField({
  id,
  label,
  error,
  hint,
  aside,
  className = "",
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  /** Set at the label's far end, such as a character count. */
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  // Whether anything is written, read from the field after every render (the parent owns the value).
  const boxRef = useRef<HTMLLabelElement>(null);
  const [written, setWritten] = useState(false);
  useLayoutEffect(() => {
    const el = boxRef.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
    setWritten(Boolean(el?.value));
  });

  return (
    <div className={className}>
      <label
        ref={boxRef}
        htmlFor={id}
        className={`draft-field ${error ? "is-invalid" : ""} ${written ? "is-written" : ""}`}
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="draft-label">{label}</span>
          {aside && <span className="text-[0.78rem] text-ink-faint">{aside}</span>}
        </span>
        {children}
      </label>
      {hint && !error && <p className="mt-1.5 text-[0.86rem] leading-snug text-ink-dim">{hint}</p>}
      <p id={`${id}-error`} role="alert" className={`text-[0.88rem] ${error ? "mt-1.5 text-alert" : ""}`}>
        {error}
      </p>
    </div>
  );
}
