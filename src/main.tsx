import React from "react";
import ReactDOM from "react-dom/client";
import "@xyflow/react/dist/style.css";

import App from "./App";
import "./styles/tokens.css";
import "./styles/reset.css";
import "./styles/shell.css";
import "./styles/features.css";
import "./styles/relations.css";
import "./styles/context-map.css";
import "./styles/operations.css";
import "./styles/integrations.css";
import "./styles/integration-plugin.css";
import "./styles/capture.css";
import "./styles/responsive.css";
import "./styles/scenarios.css";
import "./styles/evidence.css";
import "./styles/family-markers.css";

// Explicit REGIA Decision 024 preview only. Default theme is unchanged.
if (import.meta.env.VITE_STUDIO_VISUAL_IDENTITY === "dark-dimmed") {
  document.documentElement.dataset.studioVisualIdentity = "dark-dimmed";
}

// Studio owns contextual actions. Never expose the browser/WebView menu.
document.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

import "./styles/experience.css";

import "./styles/visual-workbench.css";
import "./styles/dark-dimmed-preview.css";
import "./styles/golden-workbench.css";



import "./styles/intelligent-attention.css";
import "./styles/engineering.css";
