# REGIA Decision 024 | Dark Dimmed Native Preview

**Status:** DRAFT / OPT-IN PREVIEW / NOT NATIVE-ACCEPTED / NO MERGE  
**Date:** 2026-12-06  
**Authoritative product base:** `main@5be85870290b75f27a2eac8cb7ef091088afcc3c`  
**Design authority:** [Studio Decision 024](https://github.com/OrbitFabric/OrbitFabric-Architecture-Lab/blob/main/decisions/studio/024-studio-dark-dimmed-visual-identity.md), [#223 gated rollout](https://github.com/OrbitFabric/OrbitFabric-Architecture-Lab/issues/223)  
**Related history:** [light Fieldbook PR #362](https://github.com/OrbitFabric/orbitfabric-studio/pull/362) was rejected visually after native review and must not be used as source.

## What this candidate actually implements

A genuine, reversible visual overlay for the **existing Studio product**:

- `src/styles/dark-dimmed-preview.css` is imported after the accepted `visual-workbench.css` and applies **only** when `html[data-studio-visual-identity="github-dark-dimmed"]` is present.
- `src/main.tsx` assigns that attribute **before React root mount** only when `VITE_STUDIO_VISUAL_IDENTITY=github-dark-dimmed`. Without the flag, the qualified existing main presentation remains the default.
- Source-informed material roles: dark slate canvas `#22272e`, pane `#2d333b`, subdued border `#444c56`, higher-contrast major pane border `#697582`, blue `#539bf5`, bright readable ink, muted supporting labels. Green/amber/blue differentiate initial declarations, expected facts and selected actions without representing runtime outcomes.
- The real Studio shell, Engineering Questions, Inspector, **Scenarios and Operations** are directly restyled. Selected Atlas / Mission Model / Relations / Integrations / Evidence components also receive cohesive material overrides, but **do not claim a complete app-wide color migration yet**.
- Strong **major-pane separation** retained from REGIA's accepted design: source inventory vs Scenarios representation vs Inspector vs engineering account; Operations State Map, Mode Focus and declared autonomy are also separate.
- Graph rendering, Core/adapter/Reference data, state/selection, Inspector/Return, Capture, camera, filter, expanded nodes, Mission-generation isolation and B1/B2 / Scenarios semantics are **not modified**.

**Important:** this overlay retains the actual Scenarios graph-based Declaration and current application layout. The approved visual image is a **design direction**, not a mandate to replace the functioning Studio with a static 3-column diagram or an invented workflow.

## NewMac: use a separate worktree

Stop any previous Studio `npm run tauri:dev` process before launching another instance, and verify that the canonical checkout exists.

```bash
(
set -euo pipefail

CANON="$HOME/dev/orbitfabric-workspace/orbitfabric-studio"
WT="$HOME/orbitfabric-dark-dimmed-preview"
BRANCH="studio/dark-dimmed-stage1-native-preview-20261206"

test -d "$CANON/.git" || git -C "$CANON" rev-parse --git-dir >/dev/null
test ! -e "$WT"
git -C "$CANON" fetch origin "$BRANCH"
git -C "$CANON" worktree add --detach "$WT" FETCH_HEAD
cd "$WT"
npm ci
echo "HEAD: $(git rev-parse HEAD)"
git status --short
)
```

Once REGIA has checked the exact candidate SHA supplied in the PR handoff:

```bash
cd "$HOME/orbitfabric-dark-dimmed-preview"

VITE_STUDIO_VISUAL_IDENTITY=github-dark-dimmed \
WEBKIT_DISABLE_DMABUF_RENDERER=1 \
CARGO_TARGET_DIR="$HOME/dev/greenfield/orbitfabric-studio-pr359-ux/target-pr359" \
npm run tauri:dev
```

Use the **same Reference Mission and Core 1.4.0** as the accepted native Scenarios and Operations tests. In a separate launch, omit `VITE_STUDIO_VISUAL_IDENTITY` to compare with the unchanged accepted dark theme. The flag is compile/dev-server scoped (Vite), **not a runtime user skin selector**.

## Native REGIA visual and functional checklist

1. **Scenarios:** load `payload_stop_acquisition_verification.yaml`. Verify five source **file candidates**, eight **authored atoms**, exact declaration source identity, readable grouped atom representation, active command Inspect, Return, Capture and source-backed Context. Expected `PASSED` is not actual runtime execution PASS. Compare pane silhouette/spacing at normal zoom with the approved visual direction.
2. **Operations:** 7 Core modes / 8 declared transitions, disconnected-mode text picker, `auto_stop_payload_on_low_power` fault `eps.low_battery_warning`, command `payload.stop_acquisition`, source `onboard_autonomy`, all clearly **DECLARED**. Inspect and Return must preserve focus and camera.
3. **Overview/Atlas, Mission Model, Explore/Relations:** check material consistency and graph text legibility at normal zoom. Return/path/filter/viewport must behave identically to prior B1/B2 native PASS. Note any surviving navy/glow surface rather than hiding or silently declaring the whole app converged.
4. **Integrations/Evidence:** distinguish registered source status, missing/unsupported/stale/error readings. Color may not claim execution or positive outcomes. Capture should match visible presentation.
5. **Widths:** 1280 (primary), then 960/640. Check labels, hover/focus, small text, controls, dividers and Inspector without a dark-on-dark invisible edge. Record any accessibility/contrast issues separately.

## Verification and release policy

- GitHub CI required on **final candidate HEAD**: npm audit, logic tests, TypeScript/Vite, Rust check/test/Tauri, pinned Core, Adapter Lifecycle and Reference Integration Package.
- Source-level preview contract test checks the opt-in gate, theme import order, distinct light/dark material semantics, major-pane borders and absence of layout/reducer edits.
- **No product merge, release or change of default theme** until positive REGIA native review. Preserve exact HEAD/TREE and any real visual screenshots.
- Nine fixed optional dark skins remain **LOW PRIORITY** in [Architecture Lab #225](https://github.com/OrbitFabric/OrbitFabric-Architecture-Lab/issues/225); this work is **one primary dark identity only**, no selector or editor.
- If the native result is unsatisfactory, stop and correct in the same isolated DRAFT, or abandon it with no impact on `main`.

**STOP gate:** provide exact HEAD/TREE, final CI and native captures for explicit REGIA review.
