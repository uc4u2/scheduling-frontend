import React from "react";
import ReactDOM from "react-dom/client";
import AppBootstrap from "./AppBootstrap";
import "./index.css";
import "./i18n";
import "./utils/resizeObserverErrorGuard";
import { initGA } from "./analytics/ga";
import {
  isPlatformGaContextGuardEnabled,
  isTenantOrLegacyPublicSurface,
  shouldInitializePlatformGA,
} from "./analytics/platformGaGuard";

import { ThemeProvider, CssBaseline } from "@mui/material";
import { coolTheme } from "./theme"; // existing theme
import themeV2 from "./themeV2"; // enterprise variant

const useV2 =
  process.env.REACT_APP_SCHEDULAA_THEME_V2 === "true" ||
  (typeof window !== "undefined" &&
    window.localStorage &&
    window.localStorage.getItem("schedulaa_theme_version") === "v2");

const activeTheme = useV2 ? themeV2 : coolTheme;

// Optional platform GA is decided before ReactGA.initialize. A booking iframe,
// an embed, and a legacy public tenant route never start it. On a verified
// platform page, the historical call remains until the context guard is on.
const platformGaLocation = typeof window !== "undefined" ? window.location : null;
let platformGaFramed = false;
if (typeof window !== "undefined") {
  try {
    platformGaFramed = window.self !== window.top;
  } catch {
    platformGaFramed = true;
  }
}
const platformGaOptions = { framed: platformGaFramed };
if (
  !isTenantOrLegacyPublicSurface(platformGaLocation, platformGaOptions) &&
  (
    !isPlatformGaContextGuardEnabled() ||
    shouldInitializePlatformGA(platformGaLocation, platformGaOptions)
  )
) {
  initGA();
}

if (typeof window !== "undefined") {
  window.addEventListener("unhandledrejection", (event) => {
    const reason = String(event?.reason?.message || event?.reason || "");
    if (reason.includes("Failed to load Stripe.js")) {
      event.preventDefault();
    }
  });
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <ThemeProvider theme={activeTheme}>
      <CssBaseline />
      <AppBootstrap />
    </ThemeProvider>
  </React.StrictMode>
);
