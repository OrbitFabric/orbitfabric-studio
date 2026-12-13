# Actual running product evidence

All images on this page are actual application captures. They are not generated boards. The exploration boards supply design intent only; exact engineering facts come from the pinned Reference Mission. [DESIGN_COMPARISON.md](DESIGN_COMPARISON.md) records the mapping and deliberate deviations.

## Golden, 1280x800, final product source

| G01: native selection, assistance off | G02: exact command suggestion |
| --- | --- |
| ![G01](images/golden-1280/v1-g01-native-selection.png) | ![G02](images/golden-1280/v1-g02-contextual.png) |

| G03 before explicit Inspect | G03 after bounded response |
| --- | --- |
| ![Before](images/golden-1280/v2-g03-before.png) | ![After](images/golden-1280/v2-frame-5.png) |

The same native atom and graph camera are retained. The Scenario reader scrolls enough to expose the result. The response is explicitly labelled as inspected by the user. Remaining authored nodes are not removed.

![G04: current two, proposed one](images/golden-1280/v3-g04-review.png)

## Motion evidence

The five actual snapshots below were taken after Inspect, with additional delays of 0, 200, 300, 500 and 1300 milliseconds between captures. Capture overhead is additional; these are not claimed exact frame timestamps. [Computed animation observations](images/golden-1280/v2-animation.json) show result/graph/Inspector delays 0/180/360 ms and a final static state. Browser assertions also verify termination, duplicate suppression, reduced motion and no presentation-generated intent events.

| Initial response | During response | Final static response |
| --- | --- | --- |
| ![Frame 1](images/golden-1280/v2-frame-1.png) | ![Frame 3](images/golden-1280/v2-frame-3.png) | ![Frame 5](images/golden-1280/v2-frame-5.png) |

[Frame 2](images/golden-1280/v2-frame-2.png) · [Frame 4](images/golden-1280/v2-frame-4.png).

## Compact second context, 640x800

Assistance is off. This is the real backlog data-product expectation atom-0030, reached through manual participation with all declared roles. Native keyboard Inspect opens the reader; Escape retains the result and explicit Read details access.

| Inspector reader | Returned context and accessible result |
| --- | --- |
| ![Reader](images/golden-1280/v4-compact-inspector.png) | ![Context](images/golden-1280/v4-compact-result.png) |

## Final CI producer replay: Golden and default

CI run 48748657852, product source 8124f63. Golden viewport 1440x940, default viewport 1280x800. Both execute the full four-condition journey and then the compact manual backlog. This is production-bundled browser replay of retained Core reports, not desktop IPC.

| Golden G03 | Default G03 |
| --- | --- |
| ![Golden](ci/48748657852/irg-browser-review/golden/v2-frame-5.png) | ![Default](ci/48748657852/irg-browser-review/default/v2-frame-5.png) |

| Golden G04 | Default G04 |
| --- | --- |
| ![Golden review](ci/48748657852/irg-browser-review/golden/v3-g04-review.png) | ![Default review](ci/48748657852/irg-browser-review/default/v3-g04-review.png) |

Complete original [Golden capture set](ci/48748657852/irg-browser-review/golden) and [default capture set](ci/48748657852/irg-browser-review/default), including both frame sequences, are persisted. [Existing G1 regression captures and worker measurements](ci/48748657852/irs-browser-review) are separate regression evidence; worker timings are not a product performance qualification.


## Accepted IRS-G1 composition and retained surface

The first image is historical evidence already present in the accepted IRS-G1 baseline, not a new execution. Both images show Golden Evidence association review. This surface deliberately retains the inline Scope composition; the richer current/proposed dialog above is limited to Scenarios. Different capture scroll positions are retained honestly.

| Accepted IRS-G1 Golden Evidence | IRG-V4 Golden Evidence regression |
| --- | --- |
| ![Historical accepted inline review](../intelligent-responsive-g1/screens/golden-review.jpg) | ![Current inline review](ci/48748657852/irs-browser-review/golden-review.jpg) |

## Compiled native Golden, 1280x820

Actual Tauri binary with production IPC, pinned Core 1.4 and Reference Mission. The source tree is exactly the V4 candidate. The native harness passed; this does not constitute REGIA NewMac visual acceptance. Native scrollbar overlays and font rendering remain visible in these unedited captures.

| G01 | G02 |
| --- | --- |
| ![Native G01](ci/48748657852/irg-native-webkitgtk/native-g01.png) | ![Native G02](ci/48748657852/irg-native-webkitgtk/native-g02.png) |

| G03 static response | G04 review |
| --- | --- |
| ![Native G03](ci/48748657852/irg-native-webkitgtk/native-g03-frame-4.png) | ![Native G04](ci/48748657852/irg-native-webkitgtk/native-g04.png) |

[Native five-frame sequence](ci/48748657852/irg-native-webkitgtk) · [Native animation observations](ci/48748657852/irg-native-webkitgtk/native-animation.json) · [Native walkthrough log](ci/48748657852/irg-native-webkitgtk/walkthrough.txt).
