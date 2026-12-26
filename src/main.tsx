import { StrictMode, startTransition } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { App, readyToOpen } from "./App.tsx";

const root = createRoot(document.getElementById("root")!);
// as a transition, React draws the first page in short slices instead of holding the browser for all of it
void readyToOpen().then(() =>
  startTransition(() =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  ),
);
