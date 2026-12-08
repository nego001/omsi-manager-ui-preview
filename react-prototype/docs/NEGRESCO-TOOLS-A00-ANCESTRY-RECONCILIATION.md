# A00.1 — three divergent PR bases: content equivalence and CI inventory
Baseline 86db86878e1c1fdcf5395cc5b8f80e8f1b61181d; 2026-12-02. Read-only investigation; no code changes or branch merges.

## Ancestry
| PR | Parent PR | Recorded PR base | Live parent head | Child head | Live parent → child | Live parent → tip |
|---|---|---|---|---|---|---|
| #103 | #102 | 719d5e3395e2b005e93528632d5195ac8bc75684 | 4cf1527d11ecd305ae6a8992b6d48da63f229ba8 | b74391f74da74e737a4c137907bbf46a7484c112 | diverged +2/-1 | +590/-1 |
| #113 | #112 | ab5f8f1394fd50ccd86ac755fe431f96bd7a4067 | db5f5bac226686a523ab7e26792c54cdba24c68e | a59a361500b221d2fa3e67827b5de07ec886d4c3 | diverged +2/-1 | +579/-1 |
| #120 | #119 | 3b2046c2cce60ed9a4c3ac8d7c4f4b5a46f34793 | 399de479855fd2784b950c286edff0411b851bf9 | de602674e39ec9147b6e29946ca927832412b062 | diverged +2/-1 | +571/-1 |

Direct refs match each parent PR head, child PR metadata retains original base SHA. Each live parent is exactly one commit ahead of original base, touching one file. Each child is ancestral to tip (respectively +588, +577, +569, zero behind). The parent-only commits are not ancestors, but the exact changed text survives:
- #103: electron/m94-multifile-restore-rehearsal.test.cjs replaces .map(run) with .map(scenario=>run(scenario)); parent/child/tip full retrieved text equal.
- #113: tests/library-filters.spec.ts replaces count 4 with 5 and exact named combobox visibility checks; parent/child/tip full retrieved text equal.
- #120: native-lab/ConfigReadFixtureM112.cs splits M112FileType(handle) != 1 refusal from M112QueryStandard check; parent/child full retrieved text equal, current tip evolved from 228 to 315 lines but exact replacement present and old combined condition absent.
No cherry-pick of these three parent-only changes justified from content evidence. This is source-text comparison, not proof of semantic correctness or all-chain coverage. Connector diff lists limited to 300 files. Other 163 chain edges and off-chain content need classification, no assumption of redundancy.

## Exact-tip observed CI
- Core [46805182515](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46805182515): Linux 657/657; Windows 656/657, AppContainer only.
- Combined [46805182520](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46805182520) and Reader [46805182530](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46805182530): Linux jobs success; Windows 850/851 each, AppContainer only. Overlapping tests, not additive totals.
- Comparison benchmark 46805182521 and native WASAPI build 46805182483 success. General 46805182734 pending; dependency lock 46805182763, adaptive browser 46805182457 and visual reader 46805175644 in progress at observation.
- PR #171 review submissions and inline threads empty via connector; no approval inferred. Branch protection GET returned 403, required checks/approval rules not verified. Need authorized read-only evidence; do not change policy.
- Real model pilot [46805182591](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46805182591): actually received 10 positions across 4 provider calls in isolated CI setup; 5 correct, 4 contradictions, 1 abstention, 0 missing, 10/10 deterministic baseline, exit 3. Digest 65ec06548149b04c096a120e4a6da9d4017ea809c91734ea5631e89f96ddc57b. Case durations 9560.85 and 9098.02 ms. Host CPU observation 46.96%, Node client sampled RSS 71483392 bytes, not daemon RSS or local notebook measurement. Report flags modelInferenceVerified false, no independent daemon attestation; synthetic fixtures, no acoustic competence. Artifact 15567838237; full report recorded in logs. Earlier two attempts 46804049844/46804324853 completed failure; causes not reexamined here. No AI expansion, defer remediation to A11.

## Exit decision
A00.1 remains active: three known divergences reconciled, not a complete commit or required-policy audit. Next classify remaining chain edges, review unique content, collect current required-check policy and general CI. No tests run locally for this documentation-only change. Preserve A00–A14 order.
