# REGIA native acceptance | First Golden vertical slice

Use product candidate `8124f63ee197d792184ccd04d1a6aff8dac82aa6`, tree `999449373353cd198c7ac5f85f82052e66ce41dc`, on branch `studio/intelligent-responsive-golden-v1`. Keep any existing worktree intact. Do not merge or release during this walkthrough.

## Exact inputs

- Studio starting point: `5cbc821521cd59743bd93ff7eedfa7b86fcd17e8`, tree `a734bcd920eab15409002da006eda60bed1a75c1`.
- Core 1.4.0: `5196e128974510b4cbd3bcd89ea971ff2b68301b`.
- Reference Mission: `e8f4a392e0bc3075df1ea3b00b842ba6b9e6e5ca`.
- Stop acquisition YAML SHA-256: `b19ff6e1cf3c45cdb81e239d30aad97e8b6f037703c06f27102b762e69a1146a`.
- Backlog YAML SHA-256: `391d13970fd94e0989d113a331b5a785bde5e1865227f8d6989cea9289b7619a`.

In an isolated Studio checkout with normal Linux Tauri prerequisites and the pinned Core executable available:

```bash
git fetch origin studio/intelligent-responsive-golden-v1
git worktree add --detach ../orbitfabric-studio-irg-native-8124f63 8124f63ee197d792184ccd04d1a6aff8dac82aa6
cd ../orbitfabric-studio-irg-native-8124f63
test "$(git rev-parse HEAD^{tree})" = 999449373353cd198c7ac5f85f82052e66ce41dc
npm ci
VITE_STUDIO_VISUAL_IDENTITY=dark-dimmed npm run tauri -- build --debug --no-bundle
WEBKIT_DISABLE_DMABUF_RENDERER=1 ./src-tauri/target/debug/orbitfabric-studio
```

The later dossier-only commit on the same branch contains the identical product source, verified by PRODUCT_SOURCE_SHA256.txt. The immutable product pin above reproduces the qualified behavior without depending on later branch movement. Verify the existing Core and Reference Mission checkouts with `git rev-parse HEAD`; use an isolated virtual environment for the pinned Core if needed, and ensure its `orbitfabric` is the executable found by Studio.

Use the compiled binary. `tauri:dev` and TECH-01 stabilization are separate. Open the pinned Reference Mission directory, verify Core 1.4.0 compatibility and enter Scenarios. Use actual source inventory or Choose Scenario to open `payload_stop_acquisition_verification.yaml`.

## Four conditions

1. **G01:** Assistance off. Inspector atom selector → `4 · Command`. Verify ordinary blue selection, eight authored atoms, five context entities, four relationships, no attention pulse. Close the investigation disclosure; no empty advice rail is reserved. The authored expected PASSED value is not an execution outcome.
2. **G02:** Enable Investigation assistance. In atom-0004's Inspector explicitly click the referenced `commands:payload.stop_acquisition`. A suggested participation question appears beside this exact command. Ignore it or open All engineering questions: both paths remain available. Choosing the suggestion opens the investigation but leaves Anchor empty and Scope unchanged. Explicitly click Investigate inspected subject to acquire the Anchor. Select participation and Include loaded declaration.
3. **G03:** Close the configuration disclosure. In the compact native result dock, explicitly Inspect atom-0004. Observe two short border pulses across result, graph and Inspector, then static labels. Camera and eight authored atoms remain unchanged. The UI response is not a causal engineering edge. Repeat Inspect after the pulse: no repeated pulse for an unchanged outcome. Return to previous subject restores the command. Repeat with OS reduced-motion enabled: the same information and actions remain, without animation. At compact width use Read details and Return to context or Escape; the Inspector is explicitly accessible.
4. **G04:** Load `delayed_sband_downlink_backlog_pending.yaml` and Include loaded declaration; then reload stop acquisition. Keep the command Anchor and participation question. The admitted population and selected Scope are both two. Review the single stop-acquisition proposal. Verify current two → proposed one, atom-0004, source digest, local eligibility facts, coverage UNKNOWN, assessment UNAVAILABLE. Cancel or Escape retains two. Open again and Apply reviewed Scope: one selected, two admitted. Anchor and authored source remain unchanged. Full source details expose paths, digests and observation identity. An invalidated review requires a fresh selection, never silent Apply.

## Second context and refusal

Disable assistance. Load backlog, include it, explicitly choose Anchor `data_products:radiation_histogram`, participation and Representation `All declared roles`. Inspect its native match `atom-0030`. The stop-acquisition narrative must not be copied onto this context. Choose the execution question and verify UNSUPPORTED, then use Return to previous investigation. No execution or observation is inferred from expectations.

Check Capture, normal keyboard focus, 1440x940 or 1672x941, 1280x800 and compact layout. Record native screenshots, viewport, Studio commit/tree, Core and mission pins, and any finding. Automated CI outcomes and source replay do not constitute REGIA acceptance. **STOP for REGIA's decision.**
