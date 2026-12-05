# F4.08A.10 — Native qualification review: diagnostic closure, qualification blocked

## Actual A.9 evidence, revision 093e4bbd87f20eb7040900d6a600488bc4e0608a

- Diagnostic run [46323719916](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46323719916): 287/287 each, 574 total, zero fail/skip/cancel; workflow success. Windows job 141537556346: blocking watchdog timeout; separate startup/socket success; file marker incomplete; inherited pipe reached preconnect marker in the same restricted worker, then watchdog. Both matched pipe controls succeeded, token/SID/zero capabilities and cleanup reported. No explicit connection denial or corroborated return.
- Linux packaged [job 141537574646](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46323725196/job/141537574646): 8/8 reported identity review checks, 12/12 threads sampled restricted, two successful workload/correlation trials; strict gate still refuses single-argument cmdline. Build failed.
- Windows combined [job 141537573717](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46323725150/job/141537573717): 384/385; original AppContainer gate refused timeout, no matching audit events.

The checked-in snapshot contains sanitized actual log records, not fabricated fixtures. Reconcile fixed revision/job metadata, rederive Windows validator results and five Linux observation-derived checks. Three Linux checks (metric pair, continuity proof, restricted surface) are retained as reported booleans only; no raw inputs were logged, and no independent re-derivation or attestation is claimed. The snapshot/digests are not signatures or independent verification of GitHub provenance. CI replays historical review, not native qualification. Seven new tests per OS, 294 per OS / 588 expected pending CI.

## Decision
Diagnostic investigation closes with unresolved native qualification. No runtime admission, real mod reading, operational IPC, merge, or release. No gate relaxed. Do not keep adding equivalent synthetic review layers.

## F4.09 next engineering work
1. Linux: independent reviewer examines version-specific Chromium process-title behavior, source of role evidence and stricter composite alternative. Any revised gate requires review, explicit negative controls, live tests and no bypass flags; do not treat the current review candidate as approval.
2. Windows: investigate read-only kernel event availability for the exact disposable connection (PID, destination/port and lifetime matched in memory; only categories retained). Use native Winsock result independently from managed wrapper; retain positive controls. If audit data is unavailable, record the limitation rather than enabling host audit/firewall changes or treating timeouts as denial.
3. Re-run required native checks. All operational controls remain fail-closed until explicit qualification and release authorization.
