# Studio Dark Dimmed | Native preview (REGIA Decision 024)

For the Issue #227 implementation, native checkout and evidence, use the [Dark Dimmed Golden review guide](DARK_DIMMED_GOLDEN.md). This page records the preceding preview.

**Status:** DRAFT / OPT-IN / NOT REGIA-NATIVE-QUALIFIED / NOT MERGED  
**Product base:** `main@5be85870290b75f27a2eac8cb7ef091088afcc3c`  
**Authority:** [Architecture Lab Decision 024](https://github.com/OrbitFabric/OrbitFabric-Architecture-Lab/blob/main/decisions/studio/024-studio-dark-dimmed-visual-identity.md), [#223](https://github.com/OrbitFabric/OrbitFabric-Architecture-Lab/issues/223)  
**Previous light implementation:** [PR #362](https://github.com/OrbitFabric/orbitfabric-studio/pull/362) was rejected at native visual review; this candidate was created from official `main`, never from PR #362.

## Intent

Exercise the approved GitHub Dark Dimmed-**inspired** visual identity in the **real** Tauri Studio on Debian 12 NewMac without changing existing functional contracts or the default published appearance.

This is a **first bounded theme preview**, not GitHub product UI, not an association with GitHub and not a claim that the full design mockup is already implemented. Do not copy synthetic diagrams as Core source.

Visual tokens are defined only in `src/styles/dark-dimmed-preview.css` and scoped under `html[data-studio-visual-identity="dark-dimmed"]`. The stylesheet loads after `visual-workbench.css`. The entrypoint sets the attribute before React mounts **only** when `VITE_STUDIO_VISUAL_IDENTITY=dark-dimmed`. No app logic or local user-setting persistence is introduced.

Palette starting reference roles: background `#22272e`, pane `#2d333b`, raised `#373e47`, border `#535e6c`, stronger panel contour `#758595`, ink `#e6edf3`, accent `#539bf5`. Some values intentionally differ from raw Primer because Studio requires readable dense engineering panels and contrast.

## Checkout on NewMac

Stop any running `npm run tauri:dev` first. Fetch this branch in an isolated worktree from the canonical repo:

```bash
(
  set -euo pipefail

  CANON="$HOME/dev/orbitfabric-workspace/orbitfabric-studio"
  WT="$HOME/orbitfabric-dark-dimmed-preview"
  BRANCH="studio/dark-dimmed-native-preview-20261206"

  test -d "$CANON/.git" || git -C "$CANON" rev-parse --git-dir >/dev/null
  test ! -e "$WT"
  git -C "$CANON" fetch origin "$BRANCH"
  git -C "$CANON" worktree add --detach "$WT" FETCH_HEAD

  cd "$WT"
  npm ci
  git rev-parse HEAD
  git status --short
)
```

**Important:** verify the HEAD printed above against the exact final commit recorded on the PR before using it as qualification evidence.

Launch the opt-in preview:

```bash
cd "$HOME/orbitfabric-dark-dimmed-preview"

VITE_STUDIO_VISUAL_IDENTITY=dark-dimmed \
WEBKIT_DISABLE_DMABUF_RENDERER=1 \
CARGO_TARGET_DIR="$HOME/dev/greenfield/orbitfabric-studio-pr359-ux/target-pr359" \
npm run tauri:dev
```

Omit `VITE_STUDIO_VISUAL_IDENTITY=dark-dimmed` to see the **previous accepted dark UI** on the exact same source, useful for visual A/B. The theme is selected only at Vite startup; switching it requires a restart.

## Native REGIA review

1. **Scenarios:** open the real `payload_stop_acquisition_verification.yaml` in the Reference Mission. Source rail remains five **file candidates**, not five accepted Scenario instances. Expect 8 authored atoms, Declaration / Declared Context, transient Inspector and Return, exact `payload.stop_acquisition` command, expected status `PASSED` clearly NOT OBSERVED. Compare major pane contours / header rails to the approved Scenarios dark target.
2. **Operations:** 7 Core modes / 8 transitions, `STANDBY` initial but NOT current live mode, fault-triggered `auto_stop_payload_on_low_power` with exact declared fault/dispatch/source. Check readable labels, graph camera, mode text selector and native Inspect→Return.
3. **Common shell:** check Overview/Atlas, Mission Model, Explore/Relations, Integrations, Evidence, Inspector, Engineering Questions, Capture. Record any dark-navy exceptions, blurry labels, hidden panes, insufficient focus/selection, or miscolored errors. **Full cross-section palette convergence is NOT claimed by this first preview.**
4. Check at 1280 and compact 960/640 widths when possible. No UI color may claim execution, flight status, runtime success, or inferred Core relationships.
5. Native results need screenshots from actual NewMac, checked against exact HEAD/TREE. GitHub CI PASS alone is insufficient for a visual acceptance.

## Rollback and boundaries

The default Studio source/runtime remains the officially qualified original dark theme. The preview has no application state/schema changes. To exit the visual experiment simply stop and relaunch without the flag or return to official main. No merging, SP5, Core/adapter/Reference edits, data-model changes, theme catalog (#225), or visual North Star redesign authorized by this preview.

**STOP for REGIA at native visual review.**
