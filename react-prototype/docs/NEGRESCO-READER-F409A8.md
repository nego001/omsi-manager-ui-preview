# F4.09A.8 — Native kernel isolation assessment / reviewer handoff

Status: **live kernel context observed; independent review pending; native qualification blocked**.
Scope: unsigned Linux preview, disposable Windows AppContainer fixture; no production admission.

## Evidence pinned to original runs

- [A.5 matrix](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46328487643), revision `1975b830240f6324a736760e51de08078bcd7eaf`: Linux and Windows each 342 tests, 342 pass, 0 fail, 0 skip; reconciliation job success. Diagnostic contracts only.
- [Focused Linux run](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46328739511/job/141553424013), revision `d225d71f3e04ab570a5a7ecb50ff6d5ad7a7b99b`: eight reported identity criteria true, version tuple Electron 45.5.0 / Chromium 156.0.8078.109 / Node 24.22.3 matched, three actual nonrenderer metric role substitutions refused. Strict kernel gate still refused `invalid-proc-command-line`, single argument. Refusal diagnostic reports sampled continuity, expected executable basename, Seccomp filter and NoNewPrivs enabled. No independent attestation.
- [A.7 source](https://github.com/nego001/omsi-manager-ui-preview/commit/1eb741b7114821e1ad9286b69982a7957ac73d51) and [focused A.7 run](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46329370584/job/141555383201): completed with package build and identity verification successful, original strict smoke failure. Exactly one packaged-main pre-gate context record observed in the job; both namespace links complete, expected privilege categories true, metric and sampled continuity matched. See assessment below.
- [Windows native observations](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46328487643/job/141552633525): startup/socket separate controls completed; direct Winsock worker reported preconnect marker then watchdog timeout; no explicit denial; listener unreached; positive connectivity before and after; WFP no events in all three intervals; positive audit controls unmatched; audit flags unknown; Security channel enabled. Disposable cleanup reported. No host policy changes.

## Linux assessment rubric (read-only, independent review required)

Inspect the A.7 job for exactly one `NEGRESCO_RENDERER_PRE_GATE_KERNEL_CONTEXT` record in the packaged-main scenario, and correlate its revision and strict refusal in the same job. Treat absent/null observation as unavailable, not failure or success of the sandbox. Require metricMatched and sampledContinuityMatched before accepting categories. Accept only known categories; do not persist raw PIDs, namespace inodes, masks or process birth ticks.

| Observation | Interpretation | Limit |
| --- | --- | --- |
| userNamespace / mountNamespace: same, different, unavailable | Relation to packaged main at sampled instant | Neither same nor different alone proves sandbox status |
| effective / permitted / ambient capabilities: none or present | Process status categories | None does not prove complete isolation |
| tracer: not-traced or tracer-present | Sampled tracer state | Not-traced does not establish authenticity |
| seccompFilters: positive or zero | Sampled filter count category | Positive does not establish filter coverage |
| continuity and Tab metrics matched | Correlation across sampled interval | Not independent kernel role attestation |

M49 classifier requires Seccomp=2 and NoNewPrivs=1 before returning categories; null may also reflect unavailable or malformed status. Do not interpret null as an observed absent privilege. Existing M47–M50 three-scenario contracts are not satisfied by this single pre-gate sample.

## A.7 live assessment (observed, not certification)

The focused job on revision `1eb741b7114821e1ad9286b69982a7957ac73d51` reported:
- userNamespace: different; mountNamespace: same.
- effectiveCapabilities, permittedCapabilities, ambientCapabilities: none.
- tracer: not-traced; seccompFilters: positive.
- metricMatched, sampledContinuityMatched, namespaceLinksComplete, expectedPrivilegeCategories: true.
- Original strict refusal immediately followed: invalid-proc-command-line / single-argument; Seccomp filter and NoNewPrivs enabled, sampled continuity matched.
- Eight complementary identity checks and all three metric substitution controls were again reported successful; runtime versions corresponded again.

Disposition: `F4.09A.8_NATIVE_CONTEXT_OBSERVED_REVIEW_REQUIRED`. This is one live scenario, not independent attestation or M47–M50 full qualification. No additional synthetic tests counted. All gate and authorization flags remain false.

## Independent reviewer acceptance questions

1. Establish correspondence of the exact Electron/Chromium build to authoritative upstream source and independently authenticated package provenance; explain whether the observed single-argument renderer title is expected for the relevant launch path. Do not modify the required gate based on title alone.
2. Reproduce renderer identity and sandbox restrictions with the strict gate intact; evaluate actual security boundary and negative controls, not only metric classification. Record environment and revision; document unresolved observations.
3. On Windows, obtain explicit connection-denial evidence or independently correlated kernel denial with functioning positive audit controls in an authorized isolated environment. Missing audit events and watchdog timeouts remain inconclusive.
4. Record the reviewer's evidence and disposition separately. No self-approval, no inference of signature from version correspondence, no authorization from synthetic contracts.

Stop adding redundant diagnostic wrappers unless a specific demonstrated defect requires correction. This document adds no executable code, tests, policy modifications or new qualification claims. Existing strict gates, operational IPC block, real file read block, install/uninstall block, merge and release restrictions remain in place.
