# Intelligent Responsive Studio G1 | REGIA candidate

[Draft PR #366](https://github.com/OrbitFabric/orbitfabric-studio/pull/366) · [Architecture Lab #229](https://github.com/OrbitFabric/OrbitFabric-Architecture-Lab/issues/229) · [NewMac walkthrough](NEWMAC.md)

The existing Engineering Questions panel now offers session-local question ordering and reviewed Scope proposals. Assistance starts off. An engineer can inspect a subject, explicitly acquire its Anchor, compare eligible bindings and apply a proposal through the native investigation transition. The deterministic path uses TypeScript and a local Web Worker. Free exploration, question selection and native answers remain available with assistance off or worker construction unavailable.

## Checkpoint custody

| Checkpoint | Published HEAD | TREE |
| --- | --- | --- |
| Golden starting point | `b36a1921adcfabf9a2161b641035360f003db383` | `a82498a04138565bef7f3978f1b92b3dcb722ff5` |
| IRS-01 controller, explicit origins and gateway | `f806eaf1139ece3fd7c0d99ee0ad0c534f31c215` | `9fa84caf0dde88f699ef2a0041c6543ed38f4429` |
| IRS-02 questions and reviewed proposals | `6889dde24986a19097593771b24fb1238f6c56ae` | `bd5877034a8950b9f4e49f4c0d75855c466b09e6` |
| IRS-03 monitor, optional MiniLM and graph emphasis | `02395814c1629d68018beeb9e37bfd6657aa7edf` | `aca93ff915ce0568050e323c8bf2b200dc75e8a9` |
| IRS-04 first evidence checkpoint | `4305a61f578697511755d93379051acbc5b77f9d` | `89ebf6ceb45ea00938098a413e60181cee1678cf` |
| Final product changes, intent and read invalidation | `95b4f145d61ba9ba77f64729c229b2db70162dd7` | `dd6e4dc9db858b34cb822c098c0fa31cf464e9fd` |
| Extended qualification harness | `0363a86e9f7304519f9905ce017df48041aadbd8` | `2d11ff3b17018e8cd4f9bddddd2bee16ebc2995c` |

The immutable Intelligence Lab handoff is `bcf1925fc742b0aa175c9cb6e27829357cd53a1b`. The implementation uses independently written scoring and proposal code. An optional parity test reads the frozen lab dataset and report as external oracles. Artifact 16053235474 was verified against its published SHA-256.

## Qualification

| Gate | Result and scope |
| --- | --- |
| Existing Studio baseline | PASS, 246/246 logic tests before source changes. |
| Product logic and parity | PASS, 257/257 with the LAB-04 oracle enabled. This includes the full Studio suite and all 14 frozen BM25 cases. The regular CI suite contains 256 tests. TypeScript/Vite production build passed. npm audit reported zero vulnerabilities for the locked frontend environment. |
| Identity and invalidation | PASS for explicit origins, neutral initialization, repeat suppression, bounded event prefix, revision changes, ABA, malformed/nonfinite scoring, missing or foreign bindings and retained read failures. Exact declaration, ordered compare operands and explicit Result restrict eligibility. A selected Scope constrains the proposal population. |
| Real producer walkthrough | PASS in Chromium on Golden and default. R1 stop acquisition includes the low-power autonomy context, exact command, authored action, COSMOS accounting and verified Evidence Set association. Backlog includes the exact data-product reference on atom-0030. Unsupported execution abstains from Scope generation. |
| Presentation and fallback | PASS for monitor hidden/shown, compact keyboard access, exact graph emphasis, eight graph atoms, Capture callback, both Return paths, offline native controls in the browser, disabled assistance and unavailable worker. Neural initialization/scoring failure, timeout, cancellation and supersession preserve BM25 or native controls as appropriate. |
| Real optional inference | PASS on the admitted four-question R1 catalog through the browser test transport and production Python runner. Actual CPU ONNX scores and runtime/model identities are retained. The model stays external to the Studio distribution. |
| Compiled Tauri window, Linux/WebKitGTK | PASS, the production-path debug build opened the pinned Reference Mission and its R1 declaration through native Core. The native participation table displayed atom-0004. The worker supplied a proposal, explicit Apply succeeded, and the monitor displayed BM25. [Disabled](screens/native-disabled.png) · [Monitor](screens/native-monitor.png). |
| Compiled optional Rust command | PASS, pinned local ONNX ranked the same four admitted questions in 1.161 s with the same four scores as browser replay. The native gateway rejected absent configuration, mismatched model bytes and a deliberately blocked process. [Raw outputs](native-gateway.json). |
| REGIA on NewMac | NOT RUN on Fabrizio's machine. The native manual review requires the target machine and REGIA observation. |
| Independent engineer usefulness | NOT RUN. The journeys demonstrate functionality. Relative intent and relevance scores have no calibrated confidence or productivity interpretation. |

The corrected desktop qualification and all five CI jobs passed on HEAD `7116588b0dbc7ac59c479fc27bfd0d79a0d66d5f`, TREE `d9807b54074050ee736b7725d13790f00abbaf71`. The final handoff adds the native evidence bytes and this result to the same source and test configuration. [Qualified CI run](https://github.com/OrbitFabric/orbitfabric-studio/actions/runs/48031201239) · [Final PR HEAD/TREE](https://github.com/OrbitFabric/orbitfabric-studio/pull/366). The first desktop walkthrough confirmed mission opening but selected the child mission directory, which intentionally has no authority over sibling Scenario files. The corrected test selects the workspace root through the existing launcher.

## Producer authority and presentation

Source and artifact digests are in [producer-identities.json](producer-identities.json). The replay archive retains the exact Core outputs. The historical defaults, assistant suggestions, manually selected question, readiness and accepted Scope remain distinct in the UI. With assistance disabled the engineer selects declarations and Result bindings manually. Enabled, the engineer can review the exact eligible Result before applying it. Both routes use the same native answer evaluator. The browser walkthrough observed both paths; elapsed user effort and improvement in investigation quality were not measured.

The session keeps at most 64 explicit events. Limits are 12 declarations, 24 Results and 48 evidence records. Native preprocessing additionally bounds the per-declaration atom count, references per atom and identity size. Exceeding an advisory bound reports unavailability. The optional model receives fixed vocabulary for the signal, intent and questions. Paths, raw mission text, history and accepted Scope stay outside that subprocess.

## Measurement

Local Linux x86_64 review host, Intel Xeon Platinum 8573C, Chromium 158. The worker measurement uses the admitted R1 request, four questions, four ordered events, one declaration and one eligible Result binding. Cold samples include constructing a fresh worker with the code already served locally. Warm samples use the same worker. Browser heap is page-level and includes Studio.

| Path | Samples | p50 | p95 |
| --- | ---: | ---: | ---: |
| Golden worker, cold | 12 | 13.2 ms | 26.1 ms |
| Golden worker, warm | 100 | 0.2 ms | 1.0 ms |
| Default worker, cold | 12 | 13.4 ms | 22.4 ms |
| Default worker, warm | 100 | 0.1 ms | 0.3 ms |
| Local ONNX runner, fresh one-request process | 12 | 597.9 ms | 1094.1 ms |

The 50 ms provisional warm target was met on this case. Model size is 91,011,230 bytes, tokenizer size 711,396 bytes, peak runner child RSS 206,688 KiB. Each call initializes the interpreter and model. Filesystem caches could already be warm. The browser-to-runner observations were 1,416 ms and 912 ms including the test transport. NewMac timings and maximum-population latency are unmeasured.

The compiled native harness ZIP had SHA-256 `a865209b70c9a02a890f100cea524764d2cf29c7a50c7b8f431fbae67dd766bf`. The native screenshots ZIP had SHA-256 `e23d860234a10c77c172f6168a48e7fe363e4b15365be4594904f0f3374fd72d`. Both archives were checked against GitHub Actions artifact digests.

The injected native blocking case returned the expected deadline error. The external harness took 5.013 s, including test startup, child termination and reaping. This exceeded five seconds by 13 ms at the harness boundary. The UI deadline is configured at five seconds. Exact end-to-end deadline compliance on NewMac remains open.

## Evidence and limitations

- [Golden reviewed Scope](screens/golden-review.jpg), [Golden monitor](screens/golden-monitor.jpg), [default reviewed Scope](screens/default-review.jpg), [default monitor](screens/default-monitor.jpg). Disabled and compact screenshots for both identities are in the same directory.
- [Final logic and parity log](logs/candidate-tests.txt), [production build](logs/candidate-build.txt), [Golden journey](logs/golden.txt), [default journey](logs/default.txt), [CPU model measurements](local-model-measurements.json).
- [Optional environment inventory](optional-environment.json) records the exact Python packages, declared licenses and installed license-file hashes. The pinned model card declares Apache-2.0. No weights, interpreter or optional third-party wheels are distributed. Any future redistribution requires its own packaging and notice review.
- [Earlier checkpoint logs and screenshots](previous-checkpoints.tar.gz) include the initial failed browser assertion, followed by corrected qualification. [Retained producer replay](producer-replay.tar.gz) contains outputs from the pinned public Core and Reference Mission.
- Coverage remains UNKNOWN and assessment UNAVAILABLE. G1 uses existing producer accounting and exact verified Result associations. A missing or unresolved binding suppresses the affected proposal. B4/B5 producer work remains with its existing authority.
- Decision requested from REGIA: review the native NewMac behavior. Merge, release, SP5 and product promotion are separate decisions.
