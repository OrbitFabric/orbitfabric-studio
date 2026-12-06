# Engineering Fieldbook V2 | Opt-in Visual Preview (REGIA Decision 023)

**Status:** PREVIEW / DRAFT / NOT A RELEASE OR APPROVED PRODUCT VISUAL MERGE  
**Date:** 2026-12-06  
**Parent:** [Architecture Lab Decision 023](https://github.com/OrbitFabric/OrbitFabric-Architecture-Lab/blob/main/decisions/studio/023-engineering-fieldbook-v2-global-visual-identity.md), [Operations #221](https://github.com/OrbitFabric/OrbitFabric-Architecture-Lab/issues/221), [Global #222](https://github.com/OrbitFabric/OrbitFabric-Architecture-Lab/issues/222), [Rollout #223](https://github.com/OrbitFabric/OrbitFabric-Architecture-Lab/issues/223)  
**Product baseline:** `main@5be85870290b75f27a2eac8cb7ef091088afcc3c` (includes qualified B1/B2 #218 and Scenarios #217).

## What this preview is

This isolated DRAFT branch adds a removable **CSS-based visual identity overlay** for the *existing real Studio product*: shared mission shell, topbar, navigation, Engineering Questions, Inspector, **Scenarios** and **Operations**. It is not a second application and it does not change Core facts, React state, navigation logic, the authored Scenario contract or the Rust/adapter execution surface.

Visual language:
- warm ivory/mineral paper and graphite ink;
- restrained teal, sage, ochre and rust semantic roles;
- **strong, plainly visible outer boundaries** and header rails between Source Inventory, Declaration/Context, Inspector and Engineering Account; cross-section rule also applies to the Operations State Map, Mode Focus and protective-autonomy reading;
- no new glass cards, cyan glow, status inference or invented graph relationships.

The existing Studio dark UI remains the **default** until REGIA native acceptance of an integrated rollout.

## Native NewMac launch of the preview

Use the usual isolated worktree (do not replace a running Studio deployment), fetch this branch, and verify exact expected commit from the PR handoff.

```bash
cd ~/orbitfabric-fieldbook-v2-preview
npm ci
VITE_STUDIO_VISUAL_IDENTITY=fieldbook-v2 \
  WEBKIT_DISABLE_DMABUF_RENDERER=1 \
  CARGO_TARGET_DIR="$HOME/dev/greenfield/orbitfabric-studio-pr359-ux/target-pr359" \
  npm run tauri:dev
```

Without `VITE_STUDIO_VISUAL_IDENTITY=fieldbook-v2`, the existing accepted dark palette is used. Importing CSS is unconditional so Vite/build check the stylesheet; applying the theme is opt-in. The `html[data-studio-visual-identity]` attribute is set once before React mounts. No persistence or UX state migration is involved.

## REGIA reference and asset custody

Most recent **approved high-separation Scenarios visual target** (rendered design, not native product):
- `orbitfabric_payload_verification_dashboard.png`
- SHA-256 `dbd1c03824bd06e1b1c24d90ca0ec8493c074e51a4aaa4010224206072b3552e`

Earlier approved Operations composition target:
- `OrbitFabric_Studio_Operations_Engineering_Fieldbook_V2_Candidate.png`
- SHA-256 `ec00dadbd97546908d3ef2aac76a568a0dd1a375bdc41d999e3e444f9d97ebc2`

These remain **REGIA conversation assets**, NOT tracked in this code branch. An asset may contain illustrative visuals; actual entities, Core transitions, scenario source inventory and truth claims are always read from current producers. For durable custody an independently reviewable design-asset archive or GitHub attachment is needed before full rollout.

## Source and compatibility inventory (Stage 0)

Main inherited stylesheet owners:
- `src/styles/tokens.css`: primitive dark tokens (16 explicit hex values), global base.
- `src/styles/visual-workbench.css`: accepted dark visual slice overrides (about 180 explicit hex values), Atlas/Model/shell and Inspector, still intact.
- `src/styles/scenarios.css`: accepted Scenarios responsive layout and dynamic atom-family styling; retained intact.
- `src/styles/operations.css`: accepted 7-mode/8-transition layout, source-backed autonomous action reading and B2 map state; retained intact.
- `src/styles/experience.css`, `shell.css`, `context-map.css`, `family-markers.css`: various old dark embedded colors and graph emphases; staged migration remains needed.
- React Flow components and `RoutedEdge` may include hard-coded node/edge colors, requiring later source-aware review rather than blind global swapping.

The overlay in `src/styles/fieldbook-v2.css` is imported **after** the accepted visual-workbench overrides and is entirely scoped by `:root[data-studio-visual-identity="fieldbook-v2"]`. Reverting the preview is one environment-variable change. Deleting the single import and stylesheet removes the candidate without touching the old UI.

## Qualification contract

**Automated:** npm dependency audit, 242+ existing logic tests, TypeScript/Vite, Rust check/test/Tauri, pinned Core, Adapter Lifecycle and Reference Integration Package; targeted style activation tests assert opt-in and stylesheet ordering.

**Native visual REGIA checks (NOT RUN until the user actually opens the preview):**
1. **Scenarios** `payload_stop_acquisition_verification.yaml`: source inventory five file candidates, exactly eight authored atoms, DECLARED / expectation not observed, temporary Inspector with Return, source context and Capture. Check that primary panes are separated at ordinary viewing distance.
2. **Operations**: 7 declared modes and 8 source-owned transition arrows, STANDBY initial only, `auto_stop_payload_on_low_power`, exact fault/command/source. Test all-modes text picker, graph zoom/pan/Return, generation isolation and no invented triggering mode.
3. **Common shell**: no spurious Work/Attempt control, horizontal nav, mission compatibility, source failures/messages, keyboard focus, 1280/960/640 widths and Contrast review. Existing B1/B2/Scenarios approved behavior remains binding.
4. **Other sections**: Atlas, Mission Model, Explore, Relations, Integrations, Evidence are **NOT claimed fully visually converged** by the initial overlay. Log remaining dark exceptions as follow-up slices before any global default-theme GO.

**STOP for REGIA at native review.** No automatic merge, release, visual completion claim or SP5 implementation.
