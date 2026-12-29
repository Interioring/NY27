import { useSyncExternalStore } from "react";

/** The same screens as the `phone:` variant in styles.css: narrow, or a phone on its side. */
const PHONE = "(max-width: 639.98px), (max-height: 34rem)";

const watch = (changed: () => void) => {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};

export const usePhone = () => useSyncExternalStore(watch, () => window.matchMedia(PHONE).matches);
