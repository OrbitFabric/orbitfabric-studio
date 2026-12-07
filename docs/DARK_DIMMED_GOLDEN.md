# Dark Dimmed Golden | REGIA native review

[Architecture Lab #227](https://github.com/OrbitFabric/OrbitFabric-Architecture-Lab/issues/227) · [Draft PR #365, exact review HEAD, TREE and CI](https://github.com/OrbitFabric/orbitfabric-studio/pull/365)

The implementation checkpoint is `bf44c0b30109faa576b53b11086659729d67cba4`, tree `fa396b1f2d8cc58864a1d38eba63367e611786db`. Later evidence commits retain the same product code. The dedicated branch starts at preview `519cee718b21ecb7399274fc79fd289809442da7`. Official rollback baseline is `5be85870290b75f27a2eac8cb7ef091088afcc3c`.

## Visual review

Each plate pairs the approved REGIA target on the left with the running React application at the same viewport and 100% browser zoom on the right. Only the comparison plates contain target pixels.

| Surface | Implementation and visible differences | Evidence |
| --- | --- | --- |
| Atlas, 1672×941 | The horizon and orbit tracks sit behind the mission name and Core-derived metrics. Seven participant cards, six navigation destinations and the mission contract share the same reading order as the target. Earth artwork, system chrome, card text and the vertical position of the contract differ. | [Comparison](evidence/golden/atlas-comparison.webp) · [Browser](evidence/golden/final/atlas.webp) |
| Scenarios, 848×1855 | The expanded list shows the five real YAML names beside source controls and provenance. The declaration groups eight atoms by role. Longer fields and the independently scrollable workspace put the remaining engineering account below the first viewport. The full export expands every disclosure. | [Comparison](evidence/golden/scenarios-comparison.webp) · [Browser](evidence/golden/final/scenarios.webp) · [Declaration export](evidence/golden/final/capture-declaration.webp) |
| Mission Model, Inspector and Engineering Questions | Family markers, selected nodes, tools and inspection frames use the shared palette. The app preserves the camera, anchor and reading position through Inspector Return and Capture. | [Inspector](evidence/golden/final/model-inspector.webp) · [Questions](evidence/golden/final/questions.webp) · [Original exported PNG](evidence/golden/final/mission-model-capture.png) |
| Operations | Seven declared modes and eight transitions. The separate autonomy action `auto_stop_payload_on_low_power` from `onboard_autonomy` names fault `eps.low_battery_warning` and dispatch `payload.stop_acquisition`. Mode selection is an inspection action. | [Mode map](evidence/golden/final/operations.webp) · [Autonomy](evidence/golden/final/autonomy.webp) |
| Explore, Relations, Scenarios context | Exact entity selection, persisted Explorer query and Inspector history use the existing controls. Declared Context contains five Core entities and four relationships. The authored declaration canvas contains zero edges. | [Explore](evidence/golden/final/explore.webp) · [Relations](evidence/golden/final/relations.webp) · [Context export](evidence/golden/final/capture-context.webp) |
| Integrations, Lifecycle and Evidence | The installed inventory is read from an isolated empty Core state. Replay uses the retained Result and Evidence inputs. State and producer boundaries are expressed in text. | [Lifecycle](evidence/golden/final/lifecycle.webp) · [Replay](evidence/golden/final/replay.webp) |
| Compact and negative states | All eight atoms remain accessible at widths of 960 and 640 CSS pixels. The negative Scenario shows the actual Core diagnostic. Empty and pending states, keyboard focus and compact header bounds are exercised by the browser suite. | [960 Atlas](evidence/golden/final/atlas-960.webp) · [640 structured account](evidence/golden/final/structured-640.webp) · [Diagnostic](evidence/golden/final/negative.webp) |

## Reproduce the browser checks

The reference inputs use Core `5196e128974510b4cbd3bcd89ea971ff2b68301b` and Reference Mission `e8f4a392e0bc3075df1ea3b00b842ba6b9e6e5ca`. The browser runs the product components and replaces Tauri IPC and native file dialogs with retained producer reports and an in-memory save destination. Secondary screenshots taken with the replay fixture include its test banner. The two comparison screenshots use the ordinary mission entry. Original Capture pixels are retained as a Mission Model PNG and losslessly encoded Scenario WebPs.

Run from the Studio checkout. Supply the executable and reference checkout at the pinned revisions. Install Playwright separately from product dependencies. The recorded browser used Playwright 1.65.2 and Chromium 158.

```bash
npm ci
npm audit
npm run test:logic
export VITE_STUDIO_VISUAL_IDENTITY=dark-dimmed
npm run build
python tools/test/convergence/prepare.py "$REFERENCE_CHECKOUT" --core "$CORE_EXECUTABLE"

export PLAYWRIGHT_MODULE=/absolute/path/to/node_modules/playwright
export CHROMIUM_EXECUTABLE_PATH=/absolute/path/to/chromium
REVIEW_DIR="$(mktemp -d)"
VISUAL_SLICE_EVIDENCE_DIR="$REVIEW_DIR/model" node tools/test/convergence/visual-slice-1.1-check.cjs
node tools/test/convergence/scenarios-visual-check.cjs "$REVIEW_DIR/scenarios"
node tools/test/convergence/phase-b-smoke.cjs "$REVIEW_DIR/retina"
```

For the cross-section suite, start this server in one terminal and wait for Vite to print its address. Use the same exported browser settings in the second terminal.

```bash
VITE_STUDIO_VISUAL_IDENTITY=dark-dimmed ./node_modules/.bin/vite --config tools/test/scenario-browser/vite.config.ts --host 127.0.0.1 --port 1420 --strictPort
```

```bash
node tools/test/convergence/golden-sections.cjs "$REVIEW_DIR/sections"
(cd docs/evidence/golden/final && sha256sum -c SHA256SUMS)
```

Local results include [246 logic tests](evidence/golden/final/tests.txt), [production build](evidence/golden/final/build.txt), [dependency audit](evidence/golden/final/audit.txt), [model and Capture](evidence/golden/final/model-results.json), [Scenarios](evidence/golden/final/scenarios.txt), [DPR 2](evidence/golden/final/retina.txt), [cross-section checks](evidence/golden/final/sections.txt) and [input file hashes](evidence/golden/final/scenario-inputs.json). Vite emits a chunk-size advisory for the larger application and layout bundles. The five CI jobs and their logs are linked from the draft PR.

## Checkout and native walkthrough on NewMac

Stop the running Studio dev server. From the existing Studio Git checkout, create an isolated worktree. Compare the printed HEAD and TREE with the draft PR before recording observations.

```bash
git fetch origin studio/dark-dimmed-golden-convergence-20261207
git worktree add --detach ../studio-golden-regia FETCH_HEAD
cd ../studio-golden-regia
git rev-parse HEAD 'HEAD^{tree}'
npm ci
VITE_STUDIO_VISUAL_IDENTITY=dark-dimmed WEBKIT_DISABLE_DMABUF_RENDERER=1 npm run tauri:dev
```

1. Select the pinned Core executable and open the Reference Mission's `mission` directory. At 100% zoom compare Atlas with the plate. Check the horizon, metric values, all seven participants, keyboard focus, card boundaries and contract after scrolling.
2. Open Scenarios, associate its `scenarios` folder, and choose `payload_stop_acquisition_verification.yaml`. Check the five filenames, source digest, eight atoms, the command and expected `PASSED` field. Switch to Declared Context, inspect two entities, then Return. Check the five entities and four relations. Switch to a sibling file and back.
3. Pan the graph and export Declaration and Declared Context through Capture. Open the saved PNGs with an image viewer, inspect nodes, labels and edges, then check the live graph camera and disclosures. Repeat for Mission Model with Inspector and Engineering Questions open. Exercise native cancel and save. Check the compact source list at native display scale.
4. Open Operations and inspect the independent fault action. Return through Explore, Relations, Integrations, Lifecycle and Evidence. Retain the selected source and verify the loaded Result and Evidence producer labels. Record viewport dimensions, desktop scaling, WebKitGTK version, observed differences and exact commit with the screenshots.

Native visual review on REGIA NewMac is **NOT RUN**. The execution host lacks Cargo and WebKitGTK development files. The CI Rust/Tauri job covers the native build and command tests. Final window chrome, system dialogs, font rasterization and native PNG saves require the NewMac walkthrough.

To restore the official dark appearance, stop Studio and restart with the opt-in flag unset.

```bash
env -u VITE_STUDIO_VISUAL_IDENTITY WEBKIT_DISABLE_DMABUF_RENDERER=1 npm run tauri:dev
```

The default Atlas and default declaration screens were compared against qualified main at 1672×941. [Rollback pixel comparison](evidence/golden/final/rollback.txt)

## Implementation owners

The shell and route state are in `src/App.tsx`. Shared palette and scoped controls live in `src/styles/dark-dimmed-preview.css` and `src/styles/golden-workbench.css`, loaded after the existing section styles. Atlas uses `MissionAtlas.tsx`, its existing orbital horizon image and original SVG orbit tracks. `FamilyLabel.tsx` and `ToolGlyph.tsx` supply family and tool symbols. `ScenarioWorkspace.tsx`, `scenarioPresentation.ts` and `EngineeringGraph.tsx` present the authored groupings and read models. Capture uses the dedicated Scenario clone or the existing graph-aware export path with rasterizer-compatible colors. Core, adapter and Reference Mission inputs are pinned external dependencies.
