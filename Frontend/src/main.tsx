import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { MotionConfig } from "motion/react";
import "./styles/experience.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user"><App /></MotionConfig>
  </StrictMode>,
);

const isProduction = !(import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV;

if ("serviceWorker" in navigator && isProduction) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* Service worker is an optional enhancement. */
    });
  });
}
