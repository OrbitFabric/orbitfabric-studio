/// <reference types="vite/client" />
import regular from "../../assets/fonts/inter-latin-400-normal.woff2?inline";
import semibold from "../../assets/fonts/inter-latin-600-normal.woff2?inline";
import bold from "../../assets/fonts/inter-latin-700-normal.woff2?inline";

// html-to-image normally fetches font URLs. The native CSP restricts fetch
// to IPC, and an isolated SVG cannot inherit the window's loaded faces.
// Embed the same local fonts that determined the measured text widths.
export const captureFonts = Object.entries({ 400: regular, 600: semibold, 700: bold })
  .map(([weight, url]) =>
    `@font-face{font-family:Inter;font-style:normal;font-weight:${weight};src:url("${url}") format("woff2")}`)
  .join("\n");
