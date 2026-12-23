import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export interface PickOption {
  value: string;
  label: string;
  /** Stands in the lamp's place: for an entry that does something else than name a value. */
  icon?: ReactNode;
}

/** The most of the list shown at once, before it scrolls. */
const TALLEST = 400;

/**
 * A short list to choose from, opened under the control that shows the choice. The browser's own
 * menu can't be dressed (square, blue, in the system's colours; the user's report, 22 Dec 2026), so
 * the page draws it, in the film's colours like everything else under `pageTheme`: a lamp to each
 * entry, as the studio's other choices have, lit on the one chosen.
 *
 * It behaves as a menu of its kind does: arrows, Home and End, the first letters typed, Enter to
 * choose, Escape to leave it as it was. Focus stays on the control throughout. The list stands in
 * the nearest positioned box and opens upwards when there is no room below.
 */
export function PickList({
  id,
  label,
  value,
  options,
  onPick,
  children,
  className = "",
}: {
  id: string;
  /** What is being chosen, for a screen reader; what is chosen is the control's own words. */
  label: string;
  value: string;
  options: readonly PickOption[];
  onPick: (value: string) => void;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState<{ up: boolean; max: number }>({ up: false, max: TALLEST });
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const listId = useId();
  const chosen = Math.max(0, options.findIndex((o) => o.value === value));

  const show = (at = chosen) => {
    setActive(at);
    setOpen(true);
  };
  const pick = (i: number) => {
    setOpen(false);
    const option = options[i];
    if (option) onPick(option.value);
  };

  // Where there is room for it: below, else above; measured again when a phone's keyboard leaves.
  useLayoutEffect(() => {
    if (!open) return;
    const fit = () => {
      if (!button.current || !list.current) return;
      const at = button.current.getBoundingClientRect();
      const screen = window.visualViewport?.height ?? window.innerHeight;
      const below = screen - at.bottom - 16;
      const above = at.top - 16;
      const up = below < Math.min(list.current.scrollHeight + 2, TALLEST) && above > below;
      setPlace({ up, max: Math.max(150, Math.min(TALLEST, up ? above : below)) });
    };
    fit();
    window.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("resize", fit);
      window.visualViewport?.removeEventListener("resize", fit);
    };
  }, [open]);

  // A tap anywhere else closes it (a phone doesn't always move focus for one).
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const to = e.target as Node;
      if (!list.current?.contains(to) && !button.current?.contains(to)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  // The entry in hand stays in sight, scrolling the list and never the page.
  useLayoutEffect(() => {
    const box = list.current;
    const row = box?.children[active] as HTMLElement | undefined;
    if (!open || !box || !row) return;
    if (row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop - 6;
    else if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight + 6;
  }, [open, active, place]);

  const onKey = (e: KeyboardEvent) => {
    const last = options.length - 1;
    const go = (at: number) => {
      e.preventDefault();
      if (open) setActive(Math.max(0, Math.min(last, at)));
      else show();
    };
    if (e.key === "ArrowDown") go(active + 1);
    else if (e.key === "ArrowUp") go(active - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(last);
    else if (e.key === "Enter" || (e.key === " " && Date.now() - typed.current.at > 700)) {
      e.preventDefault();
      if (open) pick(active);
      else show();
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "Tab" && open) pick(active);
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      const now = Date.now();
      const text = (now - typed.current.at > 700 ? "" : typed.current.text) + e.key.toLowerCase();
      typed.current = { text, at: now };
      const at = options.findIndex((o) => o.label.toLowerCase().startsWith(text));
      if (at >= 0) show(at);
    }
  };

  return (
    <>
      <button
        ref={button}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-label={label}
        onClick={(e) => {
          e.currentTarget.focus(); // Safari doesn't focus a tapped button, and the keys need it
          if (open) setOpen(false);
          else show();
        }}
        onKeyDown={onKey}
        onBlur={() => setOpen(false)}
        className={`pick ${className}`}
      >
        {children}
      </button>
      {open && (
        <div ref={list} id={listId} role="listbox" aria-label={label} className={`pick-list ${place.up ? "is-up" : ""}`} style={{ maxHeight: place.max }} onMouseDown={(e) => e.preventDefault()}>
          {options.map((o, i) => (
            <div
              key={o.value}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={o.value === value}
              onPointerMove={() => i !== active && setActive(i)}
              onClick={() => pick(i)}
              className={`pick-row ${i === active ? "is-active" : ""} ${o.icon ? "has-icon" : ""}`}
            >
              {o.icon}
              {o.label}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
