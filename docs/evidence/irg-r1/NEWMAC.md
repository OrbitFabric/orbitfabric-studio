# Second REGIA native acceptance on NewMac

Use the existing pinned Core 1.4.0 environment and Reference Mission from the first walkthrough. Verify Core checkout `5196e128974510b4cbd3bcd89ea971ff2b68301b` and mission checkout `e8f4a392e0bc3075df1ea3b00b842ba6b9e6e5ca` with `git rev-parse HEAD`. Activate the Core virtual environment so `command -v orbitfabric` points to that installation. From the Studio repository, use a fresh worktree on the qualified product commit.

```bash
git fetch origin studio/intelligent-responsive-golden-v1
git worktree add --detach ../studio-irg-r1-native fc1ddd2b28ed31b4a74c959a40c50f4bad4e6de7
cd ../studio-irg-r1-native
test "$(git rev-parse HEAD^{tree})" = f3cdb313a6d6cd4179561785ce522cdc32618c01
npm ci
VITE_STUDIO_VISUAL_IDENTITY=dark-dimmed npm run tauri -- build --debug --no-bundle
WEBKIT_DISABLE_DMABUF_RENDERER=1 ./src-tauri/target/debug/orbitfabric-studio
```

Open the mission with **Open Mission** and enter Scenarios. Compare the welcome and workspace logos. Start at 1280×800 or larger.

1. Open `payload_stop_acquisition_verification.yaml`. Leave assistance off and select **4 · Command** in the Inspector atom selector. Check the blue contour and diamond on one of eight atoms. Enable assistance and click the Inspector reference `commands:payload.stop_acquisition`. Choose the contextual participation question and observe that the Anchor is still empty. Click **Investigate inspected subject**, choose participation and **Include loaded declaration**. Close the investigation disclosure.
2. Use **Inspect atom** in the persistent result. Follow the first and second champagne waves from the result to the graph and Inspector. Compare them with ordinary blue selection. Repeat Inspect after the waves finish. The same selection stays quiet. Use **Return to previous subject**.
3. Pan the graph until the command lies outside its camera. Inspect from the persistent result again. Check the exact atom name in the dock cue and the unchanged graph camera. Tab to **Show atom-0004 in graph** and press Enter. Check the native reveal and one bounded replay. Switch to **Declared context**. The cue explains the missing representation and offers no reveal. Switch back to **Declaration**. Separately scroll only the Scenario reader and inspect from the dock. A page reveal leaves the graph transform intact.
4. Open `delayed_sband_downlink_backlog_pending.yaml` through Scenario sources. Open Engineering questions and **Include loaded declaration**, then switch back to stop acquisition. Keep the command Anchor and participation question. In the recommendations, Tab to the single stop-acquisition proposal and press Enter. Inspect the retained stop-acquisition declaration, the removed backlog declaration, the exact atom and the expandable source bindings. Escape keeps both declarations. Reopen and **Apply reviewed Scope**. Watch the Scope selection, context count and dock. Expect **1 selected / 2 admitted** and **Matching references unchanged**. Apply the same Scope again and check for a quiet result.
5. Turn assistance off. Open the backlog and include it. Choose participation, Anchor `data_products:radiation_histogram` and Representation **All declared roles**. Close the disclosure and inspect the match. Compare `atom-0030` among 34 atoms at overview zoom and after **Show inspected atom**. The contour and diamond stay visible. Check keyboard focus separately by tabbing. At compact width, Enter on Inspect opens the Inspector, Escape returns to the persistent result and **Read details** reopens it.
6. Repeat the stop-acquisition inspection with desktop reduced motion enabled. Expect the same labels and controls with static feedback. Check Capture and Return with the usual native procedure. To check the default identity, quit, rebuild with `env -u VITE_STUDIO_VISUAL_IDENTITY npm run tauri -- build --debug --no-bundle` and relaunch the same binary.

Record viewport, display scaling, desktop motion setting and any finding with the exact source pin. REGIA decides wave readability, ease of finding the dense selection and final acceptance on NewMac.
