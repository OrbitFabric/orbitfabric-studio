# Intelligent Responsive Studio Golden | REGIA review dossier

First Golden vertical slice under Architecture Lab [#231](https://github.com/OrbitFabric/OrbitFabric-Architecture-Lab/issues/231). IRG-V0 through IRG-V4 are complete. The product candidate passed all five CI jobs, including the compiled Golden Tauri/WebKitGTK walkthrough. The final dossier contains the verified original CI evidence. **REGIA native acceptance remains pending. No merge or release.**

[Draft PR #367](https://github.com/OrbitFabric/orbitfabric-studio/pull/367) · branch `studio/intelligent-responsive-golden-v1`.

## Exact custody

| Checkpoint | HEAD | TREE |
| --- | --- | --- |
| Accepted IRS-G1 baseline | `5cbc821521cd59743bd93ff7eedfa7b86fcd17e8` | `a734bcd920eab15409002da006eda60bed1a75c1` |
| IRG-V0 | `5c6d2c7c872eef63a2d8f86e676a320dfe348397` | `d5c58b3ebb06d6caa9332b8f78d116b2bdfb9cbe` |
| IRG-V1 | `4957c97c645c73840179d06252c1c7c70b128965` | `feba9384fc263a91503503a9c0297c239d84be1d` |
| IRG-V2 | `08afba5a773c4b4795f2643634f751da06649da7` | `c54a7c275fb35388f02ef8db83602ed1f3573ebd` |
| IRG-V3, independently verified by REGIA | `fd22ef860264a7919aafa83a7cd4459584063726` | `bb14fce2e2778cbfdb1c5869356607360e08993c` |
| IRG-V4 product candidate | `8124f63ee197d792184ccd04d1a6aff8dac82aa6` | `999449373353cd198c7ac5f85f82052e66ce41dc` |

Subsequent commits only seal this dossier and evidence. The final delivery HEAD/TREE and its CI disposition are recorded on the PR. `PRODUCT_SOURCE_SHA256.txt` pins every changed product file and verifies that the delivered code is identical to the product candidate. The original ZIP, contract and source mapping were verified before editing; custody is in [SOURCE_MAP.md](SOURCE_MAP.md), [CONTRACT.md](CONTRACT.md) and [V3_CI_ARTIFACTS.json](V3_CI_ARTIFACTS.json).

## Delivered behavior

| Condition | Actual source behavior | Evidence |
| --- | --- | --- |
| G01 Silent Intelligence | Discreet toggle; collapsed configuration; manual exploration; ordinary blue selection | G01 capture and assistance-off manual backlog |
| G02 Emerging Intent | Admitted local suggestion by the exact inspected command; explicit question choice; no automatic Anchor/Scope | G02, keyboard selection, neutral/unavailable regression |
| G03 Responsive Investigation | Native participation result, explicit Inspect, exact atom-0004, three coordinated surfaces, static labels and Return | Before/after, five actual frames, animation measurements, preserved eight atoms/camera |
| G04 Explainable Intelligence | Two selected declarations to one, population unchanged; native matches/bindings/provenance; Cancel and revalidated Apply | G04, source digest, stale context rejection and refusal |

IRG-V1/V2 checkpoint capture gates were initially pending. Those gates were completed by V3 production replay and compiled WebKitGTK, then extended by V4 at 1280x800/compact. Earlier development-server failures are retained as history and are not passed qualification. No worker, CSP or deadline changes were made to bypass TECH-01.

## Qualification

- Local final source: **259/259 logic tests PASS**, TypeScript/Vite build PASS, diff whitespace PASS. Logs: [logic](logs/v4-logic.txt), [build](logs/v4-build.txt), [1280x800 and compact browser journey](logs/v4-golden-browser.txt).
- V3: [CI 48607150878](https://github.com/OrbitFabric/orbitfabric-studio/actions/runs/48607150878), five jobs PASS, including compiled Golden WebKitGTK. All five artifacts downloaded and SHA-256 verified on 2026-12-11.
- V4 source: [CI 48748657852](https://github.com/OrbitFabric/orbitfabric-studio/actions/runs/48748657852). **5/5 PASS**, including Golden/default browser regression and compiled native Golden walkthrough. [Artifact and job receipt](ci/48748657852/RECEIPT.json); every original artifact file is persisted under that directory, plus gzip-compressed full logs for all five jobs. [Log custody](ci/48748657852/LOG_CUSTODY.json) includes hashes of both decoded logs and compressed files. Native viewport was 1280x820. GitHub tested merge-ref commit `27fbfda4cf1e0c8a2ab1917f0caeb810f2461110`, whose tree exactly equals the product candidate tree `999449373353cd198c7ac5f85f82052e66ce41dc`. [Native provenance and binary SHA-256](ci/48748657852/irg-native-webkitgtk/provenance.json).
- Optional lab-parity checkout and real optional MiniLM model execution: NOT RUN in this slice. Accepted algorithms remain unchanged. Deterministic fallback and unavailable-worker manual access are part of the existing G1 regression.
- REGIA NewMac native visual acceptance, independent engineer usefulness and performance qualification: PENDING, separate gates.

Browser replay substitutes desktop IPC/file selection with retained exports from the exact Core and Reference Mission. It executes the real App, native consumer/reducer/evaluator and worker. Compiled WebKitGTK runs the actual Tauri binary and production IPC against local Core. These are separately identified in the final evidence; browser replay is never labelled native desktop execution. No entire prior native qualification campaign is claimed repeated.

## Review and reproduction

- [Native NewMac walkthrough](NATIVE_WALKTHROUGH.md): exact pins, isolated worktree, compiled binary, G01 through G04, backlog and refusal.
- [Actual visual comparisons](VISUAL_EVIDENCE.md): default/Golden, native and compact captures, before/after and frames.
- [Design mapping and deviations](DESIGN_COMPARISON.md), [V4 qualification scope](V4.md).
- `SHA256SUMS`: all dossier files except the manifest itself, paths relative to this directory. Run `sha256sum -c SHA256SUMS` here. Run `sha256sum -c docs/evidence/intelligent-responsive-golden-v1/PRODUCT_SOURCE_SHA256.txt` at repository root.

The native source and runtime pins are Core `5196e128974510b4cbd3bcd89ea971ff2b68301b` and Reference Mission `e8f4a392e0bc3075df1ea3b00b842ba6b9e6e5ca`. Authored expected PASSED is not observed execution; coverage remains UNKNOWN and assessment UNAVAILABLE. Core, adapters, Reference Mission, inference algorithms and TECH-01 are unchanged. [Boundary verification](BOUNDARY_VERIFICATION.txt) compares immutable Git objects for the native evaluator, inference modules and complete Rust source tree against the accepted baseline.

## Known limits

The result dock consumes vertical space. Explicit Inspect scrolls only the Scenario reader to expose the matched node and never pans, zooms or fits the graph. Other atoms and source details remain available through ordinary scrolling. At 640px the native Inspector becomes an explicit modal reader with Escape/Return to context, rather than a simultaneous side rail. Native WebKitGTK font rendering and scrollbar overlays can differ from Chromium captures; REGIA's visual judgment remains required. Vite's existing large-chunk warning remains, without build failure. No product performance claim is made.

Other product surfaces keep their existing inline Scope review. This delivery does not promote SP5, implement Mission Authoring, train or tune models, introduce a backend, or claim engineering execution. **STOP for REGIA native acceptance.**
