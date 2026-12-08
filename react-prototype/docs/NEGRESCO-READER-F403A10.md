# F4.03A.10 — Synthetic interface consolidation and IPC handoff boundary

## Verified baseline
F4.03A.9 push revision d6fa1c52425e2894745d8c1f4653c4847b2a3244, run 46212579315: Linux and Windows each passed 15 browser tests, 13 report contracts and 12 inventory contracts. Pair reconciliation verified 16 captures. No independent native isolation or visual appearance approval. Combined Windows native matrix remains failed. The previous packaged Linux renderer probe refused invalid-proc-command-line / single-argument evidence; do not waive the gate.

## Consolidation
The display-only diagnostic builder is the shared source for the report preview, summary and comparison. All 25 ordered scenario/reference pairs have a browser regression test. An additional browser test observes fetch/XHR/EventSource requests, downloads, page errors and local/session storage snapshots during synthetic controls. These are bounded observations, not a proof of no possible side effects, heap leaks or network isolation. Seventeen browser contracts per platform, existing 25 guard contracts per platform, 16 screenshot inventories.

## Future F4.04 boundary (design only)
- Synthetic report schema is display-only and cannot be admitted as runtime evidence.
- A future protocol must have a distinct versioned schema, strict validation, explicit message types and bounded payloads. Unknown input must fail closed.
- Runtime/renderer must not independently grant permission; a trusted independently verified admission layer must make any future authorization decision.
- IPC transport, handlers and preload exposure remain absent from this panel. No filesystem paths, native processes, real mods, telemetry, persistent reports or command execution through the Reader.
- Before any live integration: resolve Windows explicit network-denial contract and Linux packaged renderer kernel evidence; require independent review and native test gates. No waiver or release approval.
- F4.03A.10 is a candidate until its dedicated visual matrix and reconciliation pass; visual closure does not close native security gates.
