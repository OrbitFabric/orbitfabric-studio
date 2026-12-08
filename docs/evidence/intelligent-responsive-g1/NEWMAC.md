# REGIA native walkthrough on NewMac

Use the review head recorded on Draft PR #366. A separate worktree lets you keep the current Studio checkout and installed Core.

```bash
git fetch origin studio/intelligent-responsive-g1
git worktree add --detach ../studio-irs-g1 FETCH_HEAD
cd ../studio-irs-g1
git show -s --format='%H %T'
npm ci
npm run test:logic
npm run build
VITE_STUDIO_VISUAL_IDENTITY=dark-dimmed npm run tauri:dev
```

These commands assume Studio's existing Node, Rust and Linux Tauri prerequisites. Select the local Core executable in the launcher. For the two browser-qualified cases use Reference Mission at `e8f4a392e0bc3075df1ea3b00b842ba6b9e6e5ca` and Core at `5196e128974510b4cbd3bcd89ea971ff2b68301b`. Open the Reference Mission checkout root containing both `mission/` and `scenarios/`. Studio resolves the child mission and offers the sibling Scenario inventory. Selecting only `mission/` requires associating the Scenario folder explicitly. The Studio worktree contains the exact retained R1 Result and Evidence Set under `tests/fixtures/sp3-r1`.

| Step | Action | Expected observation |
| --- | --- | --- |
| 1 | Open Engineering questions. Leave Investigation assistance off. Inspect Operations, then the low-power autonomy action. Find `payload.stop_acquisition` in Explore and inspect the command. | The original navigation works. Inspecting the command preserves Scope and Anchor until you choose **Investigate inspected subject**. |
| 2 | From a fresh mission session, enable assistance before inspecting a subject. Expand Intelligence Monitor with the keyboard. | Initially the monitor shows zero signals. The default participation question is displayed. The proposal area asks for explicit question choice. |
| 3 | Inspect the command, acquire it as Anchor, explicitly choose participation, then open native Scenarios. Load `payload_stop_acquisition_verification.yaml`. Inspect `atom-0004` and use **Return to previous subject**. | The represented atom receives emphasis. Eight authored atoms remain. Return restores the previous subject. Use Capture and check the exported PNG against the visible representation. |
| 4 | Include the loaded declaration. Choose a Scope proposal, read the exact source, then apply it. | The preview identifies the Scenario and digest. Only Apply changes the reviewed bindings. The command appears as the declared action on `atom-0004`. |
| 5 | In Evidence load `cosmos/integration_result.json` and then `evidence-set.json` from the R1 fixture directory. Choose projection, review, then apply. Repeat with association. | The Result digest starts with `21eafa806e75`. The Evidence Set digest starts with `75d08de8486b`. The selected Result changes only after Apply. Coverage stays UNKNOWN and assessment stays UNAVAILABLE. |
| 6 | Choose the execution question, then Return to previous investigation. Also use **Return to investigation context** after native navigation. | Execution is UNSUPPORTED and has no Scope proposal. Native Return restores its stored context. Advisory history resets. |
| 7 | From Scenario sources load and include `delayed_sband_downlink_backlog_pending.yaml`. Choose `data_products:radiation_histogram` as Anchor, choose participation and apply the backlog proposal. | The declared participation row identifies `atom-0030`. The first Scenario remains available in the manually admitted population. |
| 8 | At 640 pixels wide, use Tab and Enter to show and hide the monitor. Turn assistance off and repeat a native inspection. Restart with `env -u VITE_STUDIO_VISUAL_IDENTITY npm run tauri:dev` for the default visual identity. | Navigation, explicit question choice, keyboard controls, Inspector, Return and Capture remain available. Record image, window size, theme, HEAD and TREE for each discrepancy. |

## Optional local MiniLM

The base install uses the deterministic worker. To test neural ranking, separately supply an isolated local Python 3.11+ environment with the LAB-04 versions (`onnxruntime==1.22.1`, `tokenizers==0.21.4`, `numpy==2.2.6`). The directory layout is `tokenizer.json` and `onnx/model.onnx`. Use the pinned publisher revision `eeed17e3bfc6fa06a790f2d12a9501fec587fccf` of `cross-encoder/ms-marco-MiniLM-L6-v2`.

| File | Expected SHA-256 |
| --- | --- |
| tokenizer.json | `d241a60d5e8f04cc1b2b3e9ef7a4921b27bf526d9f6050ab90f9267a1f9e5c66` |
| onnx/model.onnx | `5d3e70fd0c9ff14b9b5169a51e957b7a9c74897afd0a35ce4bd318150c1d4d4a` |

Set `ORBITFABRIC_MINILM_PYTHON` to the absolute path of the environment's Python executable and `ORBITFABRIC_MINILM_DIR` to the absolute model directory before starting Studio. In the monitor select **Try configured local MiniLM** and explicitly select projection with R1 loaded. Observe the backend and the four raw scores. Repeat with the environment variables unset to verify visible BM25 fallback. A missing model affects assistance only. Mission opening still uses Studio's existing Core executable.

For a separate native command check, use the same environment variables and run this from Studio.

```bash
cargo test --locked --manifest-path src-tauri/Cargo.toml real_local_question_rank -- --ignored --nocapture
```

## Reproduce the browser replay

The two UI identities use the production React shell and local worker. The browser test replaces file selection and IPC with retained public producer output. Install Playwright in a separate test environment and set `PLAYWRIGHT_MODULE` to its absolute module directory. A system Chromium path can be supplied through `CHROMIUM_EXECUTABLE_PATH`. The optional model environment activates an additional real inference test through the browser test transport.

```bash
python tools/test/convergence/prepare.py "$REFERENCE_CHECKOUT" --core "$CORE_EXECUTABLE"
bash tools/test/intelligence/review.sh golden /tmp/irs-golden
bash tools/test/intelligence/review.sh default /tmp/irs-default
(cd docs/evidence/intelligent-responsive-g1 && sha256sum -c SHA256SUMS)
```
