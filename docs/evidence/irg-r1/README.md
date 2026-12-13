# IRG-R1 native UX refinement

[REGIA decision and operator findings](https://github.com/OrbitFabric/OrbitFabric-Architecture-Lab/issues/231#issuecomment-7650855359). FUNCTIONAL_WALKTHROUGH_PASS / UX_REFINEMENT_REQUIRED / MERGE_HOLD. Start fe2dd5ba60c0ae62355fa279dc0f18780acc6c42, tree c0735b37ea6c032b85e5572d9e49ea92a9ba8bb3. PR 367, same branch. The native operator accepted G01/G02, manual participation in the dense backlog, compact general use, unsupported execution/Return and local MiniLM compatibility.

| Finding | Source owner | Observable acceptance |
| --- | --- | --- |
| UX-R01 | Attention controller and CSS | Two bounded waves from result through graph to Inspector. Preserve G02 timing. |
| UX-R02 | ScenarioGraph controlled viewport, native Show inspected atom and Scenario reader | Distinguish page clipping, partial/off-camera and absent representation. Explicit reveal of exact target can replay once. |
| UX-R03 | QuestionAdvice, worker reply and admitted proposals | Ordered wrapping keyboard controls show native counts and open review. |
| UX-R04 | InvestigationPanel and reviewedTransition | A changed reviewed Scope confirms across visible controls and distinguishes retained matches. |
| UX-R05 | EngineeringNode in Scenario declaration | Persistent blue selection with a static shape visible at dense zoom. |
| GFX-R01 | App wordmark and MissionLauncher | Reuse assets/app-icon.png. |
| GFX-R02 | ScopeReview | Compact close, grammatical counts, retained/removed sources, native rationale and provenance. |

Use the [original sealed dossier](../intelligent-responsive-golden-v1/README.md) for all historical qualification and before captures. Preserve native state ownership and the existing graph camera until explicit reveal. REGIA retains the second native acceptance decision.

## Qualification and decision

**IRG-R1 automated qualification PASS. Second NewMac acceptance pending. MERGE_HOLD.**

[Qualified candidate CI 49137480024](https://github.com/OrbitFabric/orbitfabric-studio/actions/runs/49137480024) passed all five jobs. The [PR 367 handoff](https://github.com/OrbitFabric/orbitfabric-studio/pull/367) records the final evidence commit, its tree and its own CI result. The immutable product pin below reproduces the same application. PRODUCT_SHA256 covers the final delivery, including the synchronized browser driver.

The compiled Golden walkthrough used production Tauri IPC and pinned local Core on WebKitGTK at 1280×820. GitHub built its temporary PR integration commit `99de85cfed0af6758d2006135bd373ff0ce71ced`. Its complete tree equals the qualified branch tree. The mapped desktop screenshots show the off-camera cue, explicit reveal, Scope cards, review, two coordinated responses and the final dense selection. [Native PASS record](native/walkthrough.txt) · [Binary digest and provenance](native/provenance.json) · [Frame-by-frame review](MOTION.md).

The [CI receipt](ci/receipt.json) lists the job IDs and all five downloaded artifact archives. Sizes and SHA-256 digests matched GitHub. All archive members passed CRC checks and have individual digests in the receipt. The two IRG artifacts are fully retained under native and browser. The other three support the general regression suite. The five job logs are archived as gzipped UTF-8 in [ci](ci). Local Golden 1280 captures and measurements supplement the CI records.

## Candidate and evidence

[NewMac walkthrough](NEWMAC.md) · [Six before/after comparisons](COMPARISONS.md) · [SHA-256 manifest](SHA256SUMS) · [Product files and test-driver hashes](PRODUCT_SHA256)

| Milestone | Branch commit | Tree |
| --- | --- | --- |
| R1.0, native findings and scope | `63b008d044bde8d88f9185a09c683d86ae2e5ab5` | `91646eb4342bceba497ef3e8735a42056f1729cc` |
| R1.1, Attention and viewport | `30ab82c8203a508b8c3318bf532612ba80e0c890` | `dfaa22d0b8c813f5a934605d7010b6b8b476b54f` |
| R1.2, recommendations and Apply | `3a204791e9eb8a77e52416aa8cdc7d7d61821785` | `7e61631a47b829fde122619afd4e4067c08ea2dd` |
| R1.3, selection, logo and review polish | `09adcbe1aa67b231e0931a5090e1e4b2198b1d1c` | `e1f01ff158777daa7d4a646ea834e93994802268` |
| R1.4, UI and regression drivers | `f2cd03d866fd3f83b66691a330adcb296d45f74d` | `3d9facbaa4f464304a65b5dd883413912044b5e0` |
| R1.4, hardened native gate | `fc1ddd2b28ed31b4a74c959a40c50f4bad4e6de7` | `f3cdb313a6d6cd4179561785ce522cdc32618c01` |

### Running application checks

| Finding | Observation | Evidence |
| --- | --- | --- |
| UX-R01 | Two 2 s waves with a trough between peaks. Result, graph and Inspector start at 0, 450 and 900 ms. The final surface ends at 4.9 s. G02 keeps its 900 ms suggestion pulse. Repeating the same Inspect stays quiet. | [Seven Golden frames and computed styles](browser/golden), [default identity](browser/default), [static reduced-motion observation](browser/golden-1280/reduced-motion.json) |
| UX-R02 | Inspect after an actual pointer pan preserved the transform. The dock exposed the identity and explicit Show action. Enter revealed the exact target and allowed one bounded replay. Declared context presented the absent-representation message. | [Off camera](browser/golden/r1-outside-camera.png), [explicit reveal](browser/golden/r1-explicit-reveal.png), [absent representation](browser/golden-1280/absent-representation.png) |
| UX-R03 | Recommendation order and IDs matched the worker reply. Keyboard activation opened Current/Proposed review. The card showed eligible native references and selection delta. Up to three available row references are previewed per card. | [Recommendation list](browser/golden/r1-recommendations.png), [before/after](COMPARISONS.md) |
| UX-R04 | Explicit Apply took two selected declarations to one, with two still admitted. The Scope, context count and dock participated in the waves. The command still matched atom-0004. Cancel, stale review and no-op Apply produced no new wave. | [Six recorded observations and sample times](browser/golden/r1-apply-motion.json), [Apply frame 3](browser/golden/r1-apply-frame-3.png), [settled frame](browser/golden/r1-apply-frame-6.png) |
| UX-R05 | Manual backlog participation selected atom-0030 among 34 nodes. At zoom 0.20 the contour measured 3 screen CSS pixels and the diamond 12. At zoom 0.85 the contour measured 2.55 and the diamond 12. Ordinary selection produced zero attention marks. | [Overview](browser/golden/r1-backlog-overview.png), [detail](browser/golden/r1-backlog-detail.png), [zoom observations](browser/golden-1280) |
| GFX-R01 | In both identities the welcome image and the main header resolved to the same official image resource. | [Golden](browser/golden/v1-g01-native-selection.png), [default](browser/default/v1-g01-native-selection.png) |
| GFX-R02 | Review showed one retained and one removed declaration, grammatical counts, a 32 px close control and the exact source digest. Keyboard Escape returned to the original Scope. | [Review](browser/golden/v3-g04-review.png), [provenance and keyboard checks](logs/golden-1280.txt) |

The browser ran the actual Studio shell with IPC replay of exports from the pinned Core and Reference Mission. Compact keyboard inspection, Escape and explicit Read details were exercised at 640×800 in both identities. [Compact Inspector](browser/default/v4-compact-inspector.png) · [returned context](browser/default/v4-compact-result.png) · [reduced-motion capture](browser/golden-1280/reduced-motion.png).

The complete deterministic suite passed 261/261. The production build passed with the existing bundle-size advisory. The G1 browser suite exercised actual Capture in both identities. The [historical manifest verification](logs/previous-manifest.txt) covers all 101 original V4 entries. Check the R1 dossier from this directory with `sha256sum -c SHA256SUMS`. Check the changed source and test driver files from repository root with `sha256sum -c docs/evidence/irg-r1/PRODUCT_SHA256`.

### Operator boundaries

The declared atom and role identify a participation match. A retained match can coexist with a changed Scope. The review exposes available bindings, keeps coverage UNKNOWN and assessment UNAVAILABLE, and leaves execution questions UNSUPPORTED. DECLARED, PROJECTED, GENERATED, EXECUTED and OBSERVED retain their separate meanings.

The open configuration can cover part of the dock at narrower sizes. The context bar repeats the confirmation. The native Show action requires a target present in the current graph representation. Frame samples include screenshot overhead. Automated visual verification covers geometry, timing, identities and state transitions. REGIA judges perceptibility and visual comfort on the physical NewMac. Local MiniLM retains the earlier compatibility finding. TECH-01 remains a separate work item.

### Superseded native run

[Run 49136479619](https://github.com/OrbitFabric/orbitfabric-studio/actions/runs/49136479619) at f2cd03d reported five successes. Its WebKit screenshot request timed out at the last Apply sample before the backlog walkthrough. The pipeline returned the exit code of tee. We rejected that native result after reading the [original diagnostic](ci/superseded-native-timeout.txt.gz). The Golden qualification step now uses pipefail and captures the mapped Xvfb window independently of WebDriver's screenshot endpoint. The native driver additionally asserts the exact backlog atom ID. Product and browser code are byte-identical across this qualification correction.

### Compact keyboard driver correction

[Delivery run 49139029611](https://github.com/OrbitFabric/orbitfabric-studio/actions/runs/49139029611/job/151159393303) on d6f7d0d passed compiled Golden and failed the compact Chromium check. After a viewport resize, the test checked for the reader before the media-query transition had completed. The actual dialog still showed the previous command. The final driver waits for Return to context, compact layout and the focus restoration frame. It verifies keyboard focus on Inspect before pressing Enter, then requires the exact backlog atom. Product source and captured candidate evidence retain their original pins. See the final delivery run in PR 367 for the synchronized keyboard gate.
