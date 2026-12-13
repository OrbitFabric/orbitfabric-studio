# Recorded Attention waves

Open frames in order to follow the same target through each response. These are unmodified application captures. Sampling overhead adds to the requested delays. The nominal times describe the CSS response, independent of the snapshot driver.

| Surface | Starts | First peak | Second peak | Ends |
| --- | ---: | ---: | ---: | ---: |
| Result row on Inspect, selection on Apply | 0 ms | 400 to 760 ms | 2400 to 2760 ms | 4000 ms |
| Graph on Inspect, context bar on Apply | 450 ms | 850 to 1210 ms | 2850 to 3210 ms | 4450 ms |
| Inspector on Inspect, dock on Apply | 900 ms | 1300 to 1660 ms | 3300 to 3660 ms | 4900 ms |

## Full-size frames

### Inspect

| Producer | Sequence |
| --- | --- |
| Golden compiled WebKitGTK | [1](native/native-g03-frame-0.png) · [2](native/native-g03-frame-1.png) · [3](native/native-g03-frame-2.png) · [4](native/native-g03-frame-3.png) · [5](native/native-g03-frame-4.png) · [6](native/native-g03-frame-5.png) · [7](native/native-g03-frame-6.png) |
| Golden Chromium, 1440×940 | [1](browser/golden/v2-frame-1.png) · [2](browser/golden/v2-frame-2.png) · [3](browser/golden/v2-frame-3.png) · [4](browser/golden/v2-frame-4.png) · [5](browser/golden/v2-frame-5.png) · [6](browser/golden/v2-frame-6.png) · [7](browser/golden/v2-frame-7.png) |
| Default Chromium, 1280×800 | [1](browser/default/v2-frame-1.png) · [2](browser/default/v2-frame-2.png) · [3](browser/default/v2-frame-3.png) · [4](browser/default/v2-frame-4.png) · [5](browser/default/v2-frame-5.png) · [6](browser/default/v2-frame-6.png) · [7](browser/default/v2-frame-7.png) |

### Apply

| Producer | Sequence |
| --- | --- |
| Golden compiled WebKitGTK | [1](native/native-apply-frame-0.png) · [2](native/native-apply-frame-1.png) · [3](native/native-apply-frame-2.png) · [4](native/native-apply-frame-3.png) · [5](native/native-apply-frame-4.png) · [6](native/native-apply-frame-5.png) · [7](native/native-apply-frame-6.png) |
| Golden Chromium, 1440×940 | [1](browser/golden/r1-apply-frame-1.png) · [2](browser/golden/r1-apply-frame-2.png) · [3](browser/golden/r1-apply-frame-3.png) · [4](browser/golden/r1-apply-frame-4.png) · [5](browser/golden/r1-apply-frame-5.png) · [6](browser/golden/r1-apply-frame-6.png) |
| Default Chromium, 1280×800 | [1](browser/default/r1-apply-frame-1.png) · [2](browser/default/r1-apply-frame-2.png) · [3](browser/default/r1-apply-frame-3.png) · [4](browser/default/r1-apply-frame-4.png) · [5](browser/default/r1-apply-frame-5.png) · [6](browser/default/r1-apply-frame-6.png) |

[WebKitGTK inspection styles](native/native-animation.json) · [Golden Inspect](browser/golden/v2-animation.json) · [Golden Apply](browser/golden/r1-apply-motion.json) · [default Inspect](browser/default/v2-animation.json) · [default Apply](browser/default/r1-apply-motion.json) · [reduced motion](browser/golden-1280/reduced-motion.json)

## Around the two responses

| Before explicit Show | After explicit Show |
| --- | --- |
| ![Native off-camera inspection](native/native-outside-camera.png) | ![Native explicit reveal](native/native-reveal.png) |

| Recommendation | Review |
| --- | --- |
| ![Native recommendation list](native/native-recommendations.png) | ![Native Scope review](native/native-g04.png) |

| Backlog overview | Backlog detail |
| --- | --- |
| ![Selected atom in native overview](native/native-backlog-overview.png) | ![Explicit native reveal with assistance off](native/native-backlog-detail.png) |
