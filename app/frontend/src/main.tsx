import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { applyStoredPalette } from "./charts/palette";
import "./theme.css";
import "./fonts.css";
import "./styles.css";
import "./explore.css";
import "./seriesPicker.css";
import "./panorama.css";
import "./infoHint.css";
import "./correlations.css";
import "./pivot.css";
import "./methodology.css";
import "./extraction.css";
import "./arrets/arrets.css";
import "./components/copyLinkButton.css";
import "./components/multiSelect.css";
import "./components/compareRail.css";
import "./components/seriesDrawer.css";
import "./components/exportPngButton.css";
import "./components/viewSwitch.css";

// Avant le premier rendu : voir `applyStoredPalette`.
applyStoredPalette();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
