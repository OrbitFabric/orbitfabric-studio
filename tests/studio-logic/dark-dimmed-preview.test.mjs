import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const entry = readFileSync("src/main.tsx", "utf8");
const css = readFileSync("src/styles/dark-dimmed-preview.css", "utf8");
const handoff = readFileSync("docs/DARK_DIMMED_NATIVE_PREVIEW.md", "utf8");

test("Decision 024: Dark Dimmed preview is explicitly opt-in and loads last", () => {
  assert.match(entry, /VITE_STUDIO_VISUAL_IDENTITY\s*===\s*"dark-dimmed"/);
  assert.match(entry, /document\.documentElement\.dataset\.studioVisualIdentity\s*=\s*"dark-dimmed"/);
  assert.ok(entry.indexOf('import "./styles/dark-dimmed-preview.css"') > entry.indexOf('import "./styles/visual-workbench.css"'));
});

test("Decision 024: scoped Dark Dimmed tokens do not replace the default tokens", () => {
  assert.match(css, /:root\[data-studio-visual-identity="dark-dimmed"\]/);
  assert.match(css, /color-scheme:\s*dark/);
  for (const token of ["--dd-canvas", "--dd-surface", "--dd-raised", "--dd-strong-line", "--dd-text", "--dd-blue", "--dd-green", "--dd-yellow", "--dd-red"]) {
    assert.ok(css.includes(token), `missing token: ${token}`);
  }
  assert.ok(css.includes("#22272e") && css.includes("#2d333b") && css.includes("#539bf5"));
});

test("Decision 024: Scenarios, Operations, Inspector, and pane boundaries covered", () => {
  for (const selector of [".scenario-sources", ".scenario-representation", ".scenario-content > section", ".experience-inspector", ".operational-state-map", ".mode-focus", ".operational-mode-node"]) {
    assert.ok(css.includes(selector), `missing key surface selector: ${selector}`);
  }
  assert.match(css, /border:\s*2px\s+solid\s+var\(--dd-strong-line\)/);
  assert.match(handoff, /NOT REGIA-NATIVE-QUALIFIED/);
  assert.match(handoff, /NOT OBSERVED/);
});

test("Decision 024: original default remains and native qualification is mandatory", () => {
  assert.ok(!entry.includes('document.documentElement.dataset.studioVisualIdentity = "dark-dimmed";\n} else'));
  assert.match(handoff, /without the flag/);
  assert.match(handoff, /STOP for REGIA at native visual review/);
});
