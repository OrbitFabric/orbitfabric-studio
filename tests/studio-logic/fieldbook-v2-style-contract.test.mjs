import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const entry = readFileSync("src/main.tsx", "utf8");
const stylesheet = readFileSync("src/styles/fieldbook-v2.css", "utf8");
const contract = readFileSync("docs/FIELDBOOK_V2_PREVIEW.md", "utf8");

test("Fieldbook V2 activates only by explicit preview flag", () => {
  assert.match(entry, /VITE_STUDIO_VISUAL_IDENTITY\s*===\s*"fieldbook-v2"/);
  assert.match(entry, /document\.documentElement\.dataset\.studioVisualIdentity\s*=\s*"fieldbook-v2"/);
  assert.ok(entry.indexOf('import "./styles/fieldbook-v2.css"') > entry.indexOf('import "./styles/visual-workbench.css"'));
});

test("Fieldbook V2 owns a scoped, light, reversible token vocabulary", () => {
  assert.match(stylesheet, /:root\[data-studio-visual-identity="fieldbook-v2"\]\s*\{/);
  assert.match(stylesheet, /color-scheme:\s*light;/);
  for (const token of ["--fb-paper", "--fb-panel", "--fb-pane-line", "--fb-ink", "--fb-teal", "--fb-ochre", "--fb-sage", "--fb-rust"]) {
    assert.ok(stylesheet.includes(token), `missing theme token ${token}`);
  }
  assert.ok(!entry.includes('document.documentElement.dataset.studioVisualIdentity = "fieldbook-v2";\n} else'), "do not force the preview theme as a default");
});

test("Fieldbook V2 separates authentic primary reading panes without authoring new runtime state", () => {
  for (const cls of [".scenario-sources", ".scenario-representation", ".scenario-content", ".experience-inspector", ".operational-state-map", ".mode-focus", ".operational-mode-node"]) {
    assert.ok(stylesheet.includes(cls), `missing primary pane ${cls}`);
  }
  assert.match(stylesheet, /border:\s*1\.5px\s+solid\s+var\(--fb-pane-line\)/);
  assert.match(stylesheet, /\[data-atom-role=action\]/);
  assert.match(contract, /NOT a release|NOT A RELEASE|NOT A RELEASE OR APPROVED/i);
});

test("Fieldbook V2 preserves semantic source ownership and native review gate in its contract", () => {
  assert.match(contract, /242\+ existing logic tests/);
  assert.match(contract, /seven|7 declared modes/i);
  assert.match(contract, /eight authored atoms/i);
  assert.match(contract, /Return/);
  assert.match(contract, /NOT claimed fully visually converged/);
});
