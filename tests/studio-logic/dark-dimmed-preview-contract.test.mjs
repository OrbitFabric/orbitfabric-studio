import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const entry = readFileSync("src/main.tsx", "utf8");
const css = readFileSync("src/styles/dark-dimmed-preview.css", "utf8");
const handoff = readFileSync("docs/DARK_DIMMED_NATIVE_PREVIEW.md", "utf8");
const prefix = ':root[data-studio-visual-identity="github-dark-dimmed"]';

test("Decision 024: dark preview is explicitly opt-in and mounted before React", () => {
  assert.match(entry, /VITE_STUDIO_VISUAL_IDENTITY\s*===\s*"github-dark-dimmed"/);
  assert.match(entry, /document\.documentElement\.dataset\.studioVisualIdentity\s*=\s*"github-dark-dimmed"/);
  assert.ok(entry.indexOf("dataset.studioVisualIdentity") < entry.indexOf("ReactDOM.createRoot"));
  assert.ok(entry.indexOf('import "./styles/dark-dimmed-preview.css"') >
    entry.indexOf('import "./styles/visual-workbench.css"'));
  assert.ok(!entry.includes('document.documentElement.dataset.studioVisualIdentity = "github-dark-dimmed";\n} else'));
});

test("Decision 024: dark slate tokens preserve literal truth semantics", () => {
  assert.ok(css.includes(prefix + " {"));
  assert.match(css, /color-scheme:\s*dark/);
  for (const token of ["--dd-canvas", "--dd-panel", "--dd-quiet-line", "--dd-pane-line", "--dd-ink", "--dd-blue", "--dd-amber", "--dd-green", "--dd-red"]) {
    assert.ok(css.includes(token), `missing material or semantic token: ${token}`);
  }
  assert.match(css, /--dd-canvas:\s*#22272e/);
  assert.match(css, /--dd-panel:\s*#2d333b/);
  assert.match(css, /--dd-quiet-line:\s*#444c56/);
  assert.match(css, /--dd-blue:\s*#539bf5/);
  assert.ok(!css.includes("color-scheme: light"));
});

test("Decision 024: distinct primary reading panes and Inspector are restyled", () => {
  for (const selector of [
    ".scenario-sources", ".scenario-representation", ".scenario-content > section",
    ".experience-inspector", ".operational-state-map", ".mode-focus",
    ".atlas .atlas-section", ".mission-model .engineering-node",
    ".context-map", ".integration-card", ".evidence-summary > div",
  ]) {
    assert.ok(css.includes(selector), `missing real app surface: ${selector}`);
  }
  assert.match(css, /border:\s*2px\s+solid\s+var\(--dd-pane-line\)/);
  assert.match(css, /\[data-atom-role=action\]/);
  assert.ok(!css.includes("!important"), "theme should not need specificity-forcing overrides");
});

test("Decision 024: native test contract retains existing Source and Return authority", () => {
  for (const required of [
    "payload_stop_acquisition_verification.yaml",
    "auto_stop_payload_on_low_power",
    "eps.low_battery_warning",
    "onboard_autonomy",
    "Capture", "Return", "1280", "960", "640",
    "No product merge", "LOW PRIORITY",
  ]) {
    assert.ok(handoff.includes(required), `missing native gate: ${required}`);
  }
});
