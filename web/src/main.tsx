import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/grenze/500.css";
import "@fontsource/grenze/600.css";
import "@fontsource/grenze/700.css";
import "@fontsource/source-sans-3/400.css";
import "@fontsource/source-sans-3/600.css";
import "@fontsource/source-sans-3/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/600.css";
import "./styles/tokens.css";
import "./styles/global.css";
import "./styles/theme.css";
import "./styles/motion.css";
import { App } from "./App";
import { installCheckboxStamp } from "./lib/motion";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Installable app (PWA): only in the production build and only where the browser allows service workers
// (localhost on the PC; a plain http LAN address on a phone is not a secure context).
installCheckboxStamp();

if (import.meta.env.PROD && "serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}
