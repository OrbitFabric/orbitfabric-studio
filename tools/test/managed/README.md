# Managed projection qualification

## Locator contract

A read carries the canonical native path, the observed bytes and an optional binding to the precise supplied locator. A null binding is a refusal. Legacy exact-only readers without the field have no authority to equate two different spellings. Only the Rust reader supplies a binding after observing the existing filesystem object. The TypeScript consumer requires the requested locator and the returned canonical path to agree with the same observation.

| Boundary | Required identity |
| --- | --- |
| List and verify | The exact installed record, unique instance ID and five Core checks. Core owns installed package selection. No adapter lookup by name. |
| Hydration | Bind the installed manifest locator and exact digest to the descriptor’s canonical location. Preserve the raw inventory spelling for eligibility. |
| Prepare and authorize | Reopen the canonical package, verify its digest and schema, retain the Core and endpoint digests, state, operation, sources, output and attempt in consent. A fresh verification checks both descriptor and inventory paths. |
| Input | Resolve Studio’s own Windows export directory before constructing the Core request, since TEMP can be abbreviated. Assemble portable nested child names using the parent separator. Reject traversal and changed locators or bytes. |
| Reserve and run | Validate an existing root before exclusive single-directory creation. Recheck the new directory, retain the requested output spelling and check it again before managed invocation. No implicit reuse. |
| Receipt | Core executable, Core arguments, adapter prefix and arguments, operation, instance, exit status and reported Result path remain literal. Compare receipt JSON with parsed disk JSON and hash the exact disk text independently. |
| Evidence | Bind the requested Result locator on exact reads. The canonical Result is the reference parent. Explicit relocation requires the original digest. Correlation remains scoped by parent digest. |

On Linux the requested spelling must already match the canonical observation. On Windows only an absolute drive path in canonical case with backslashes, or its exact verbatim drive form, binds. Conventional and verbatim spellings must match the same observed drive and components byte for byte. No general case folding, prefix stripping, DOS short name substitution, slash conversion of protocol values, UNC equivalence, streams, device namespace aliases, trailing dots or spaces, or reparse traversal. A path selected for canonical reading such as a Profile is still resolved at selection. Its canonical location is then pinned. The two installed COSMOS manifests can have identical bytes and remain different allowed instances. A digest alone cannot bind a locator.

Relative producer artifact paths remain portable and are compared literally. Native schema, artifact and retained reference readers independently resolve and enforce containment under their actual parent. This model checks discrete observations. It does not prevent concurrent filesystem changes between observations or pin open handles through Core execution.

## Tests

Use the branch-only workflows in this checkout as the invocation reference. Use fresh private roots on both systems. Do not run these drivers in an existing user installation. Windows requires PowerShell 7, Windows x64 MSVC Rust, Python 3.11, Node 24, Git and WebView2. Linux uses WebKitGTK, Xvfb, xdotool and the related packages in the workflow.

The native probe shows the underlying spelling difference before and after the change. The comparison runs frozen R1 and candidate consumers on the same captured native reads, including a second COSMOS instance, and checks historical and relocated SP3-R1 bytes. The desktop drivers use production assets and actual IPC, seed recent Mission and Profile/output associations in isolated webview storage and operate the managed controls. Only the CI WebView2 process enables local debugging. No permanent system setting changes. Both drivers exercise Capture, changed artifact bytes, native replay pickers, relocation and receipt mutations. Linux adds the keyboard matrix and ordinary identity. The negative and schema matrices use isolated fault fixtures. Only the managed Run receipts qualify the two producer lanes. All generated files are data. Never execute a generated target.

The attached CI receipts contain ephemeral runner paths and generated IDs. Do not publish private workstation observations or binaries. A custom-protocol Cargo dev build is not an optimized distribution.
