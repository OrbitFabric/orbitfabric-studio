# Engineering workflow in Studio

The slice starts at cb9a260364eb2fc337cd6320ac16546d54e62142 (tree f035873e178415731a5224bd1b324d10a22d0249). Baseline logic tests passed 277/277.

* Keep session and generation in App. IntegrationsWorkspace owns the selected installation, preparation, revision-bound authorization, attempt and last accepted bytes. Keep AdapterLifecyclePanel and the separate local package path reachable. Use exact instance IDs even for identical releases.
* Inspect a selected Result in Integrations. Read the validated mappings and artifact checks, retain diagnostics and the receipt. Keep consent out of navigation. The only transfer is resultReference through the existing guarded reader. Preserve the initiating control on Return.
* EvidenceReplayWorkspace reads evidenceUnderstanding. Select within its exact observations. Keep the inventory, independent manifest and Result pickers, retry, relocation and failure notices. Separate direct atom, Scenario, Result and parent-scoped claims. Never join records by name or digest similarity.
* Reuse the shell, family marks and tokens. Test wide and stacked layouts, keyboard navigation, identity changes, unsupported accounting, zero and plural endpoints, missing references and retained observations. Exercise both visual identities, Scenario and the compiled managed projections independently of browser checks.

The principal risks are misrepresenting retained state as current, associating subjects across Results, and obscuring existing recovery or consent controls. Projection never invokes the target. Independent review and release are separate decisions.

## Regression checks for maintainers

Run `npm ci`, `npm run test:logic`, `npm run build`, then `cargo check --locked --manifest-path src-tauri/Cargo.toml` and `cargo test --locked --manifest-path src-tauri/Cargo.toml`. The logic runner generates the standalone profile validators. The default Rust command omits the separately configured native Scenario and Core compatibility checks. Keep their environment overrides local to the individual checks.

| Risk | Deterministic check | Compiled WebView check |
| --- | --- | --- |
| Ambiguous instance or consent reuse | A01, A03 and A04 in the managed projection tests | Two installations of one release. Check the exact instance in the receipt. Revoke authorization, change an input, and verify that Run requires a new preparation and consent. |
| Implied mapping edge | E04 in `tests/studio-logic/result-continuity.test.mjs` | Compare each displayed row with one producer mapping, including all endpoints. Compare each artifact with its own declared mapping IDs. Missing accounting stays unavailable. |
| Substitution during transfer | R04 to R06 in the same suite | Change a disposable copy at the same path before reading. Check the expected and observed digests. Restore the original and retry. Return must restore focus without another adapter invocation. |
| Loss of a prior success | R07 and the A04 failure cases | After a producer failure, check the last accepted receipt independently of the failed attempt. Verify navigation back to the same selection. |
| Stale or inferred evidence | R08 and E07 plus the subject resolution tests | Load the retained manifest without a Result or Scenario. Verify record browsing. Compare distinct Results with equal accounting bytes. Only the exact parent can resolve scoped subjects. Move the manifest, reject changed bytes, then accept the identical copy. |

For a native regression pass, use the compiled frontend in each identity and a separate application data directory. Inspect both desktop and compact windows. Include focus after Return, readable readiness indicators and access to the primary actions by keyboard. Recheck the upstream Golden walkthrough separately when its branch-specific CI steps are skipped. Never run generated procedures or suites as part of these checks.
