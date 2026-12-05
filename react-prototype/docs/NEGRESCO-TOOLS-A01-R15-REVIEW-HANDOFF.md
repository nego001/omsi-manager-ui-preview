# A01.4-R15 — Independent final review handoff
Date: 2026-12-05. Evidence baseline: 055f8c50ef326c4cd05043c1538a4b504cd43ee4. Status: BLOCKED. This document is an index and decision checklist, not a review approval or a new qualification gate.

## Review packet
| Item | Evidence | Limit |
| --- | --- | --- |
| Integrated runtime | [47536168623 / 145723981008](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/47536168623/job/145723981008) | Strict single-argument refusal despite supplemental 8/8; original classifier remains authoritative |
| Official-runtime A/B/A | [47262053378 / 144803623939](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/47262053378/job/144803623939) and [A00 upstream record](NEGRESCO-TOOLS-A00-UPSTREAM-RENDERER-REVIEW.md) | Same title shape 3/3; plausible process-title rewrite, no original argv recovery or proven causal mechanism |
| Physical CachyOS reproduction | [A01 qualification](NEGRESCO-TOOLS-A01-F1-QUALIFICATION.md), native CachyOS section | Strict refusal reproduced; operator transcript, not independent attestation |
| Physical graphical picker and Auto | [isolated lab record at d3426fd](https://github.com/nego001/omsi-manager-ui-preview/blob/d3426fd65da37080382f722c6e5936407a7c4df0/react-prototype/docs/NEGRESCO-TOOLS-A01-GRAPHICAL-PILOT.md) | R12/R13 visual scope passed; no window ownership, portal backend, or sandbox proof |
| Dependencies | [47536174124](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/47536174124) | Audit zero at observation, 4/4 jobs |
| General integration | [47536404861](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/47536404861) | 1221 browser tests, Windows portable and standalone archive success; overall failure |
| Ubuntu host readiness | [Ubuntu protocol](UBUNTU24-HOST-REVIEW-PROTOCOL.md), [M45 readiness](PHASE2-M45-ADMIN-PILOT-READINESS.md) | Historical SIGTRAP and namespace restriction correlation is not causality; no authorized policy pilot |

## Reviewer decisions — all remain pending
1. Independent reviewer: assess current strict role-identification predicate and evidence from exact integrated revision. Explain whether any supported, independent method can establish actual renderer role without relying on mutable title or recovering guessed argv. Assess adversarial role-substitution and process-identity coverage. Record limitations and disposition in PR #171 / #173 as appropriate. No automatic classifier change or acceptance of single-argument data.
2. Authorized administrator: establish a disposable Ubuntu 24.04 environment, non-root baseline, rollback and verified package identity according to the existing protocol. Any app-specific policy experiment requires separate authorization and independent review. Do not modify global security settings or run with sandbox disabled. User has chosen physical CachyOS for supplementary visual tests; do not assume an Ubuntu environment is available or authorized.
3. Native reviewer: evaluate actual strict Linux acceptance and required Ubuntu 24.04 gate, process-owned window and independent renderer confinement evidence. A green diagnostic or visual pilot cannot substitute.
4. Packaging reviewer: after strict Linux acceptance, verify actual Linux archive and original mandatory Windows/Linux pair audit. Preserve unsigned status until signature/provenance criteria are met.
5. Governance reviewer: verify independent review and effective required checks before any merge or promotion; no review is implied by this document.

## Decision rules
- Missing reviewer, approved environment, or evidence: remain blocked.
- Different runtime/package digest or incompatible test scope: record mismatch; do not combine results as same-artifact proof.
- Repeated strict refusal: retain refusal and escalate with existing evidence. No equivalent hosted rerun just to accumulate counts.
- Visual pass with unresolved role identity or sandbox: visual scope only.
- Even a successful isolated experiment is not release authorization; all original gates and independent review still apply.

## Current explicit state
R12/R13 visual pilots and R14 evidence consolidation are complete in their limited scope. R15 prepares review material only. PR #171 and #173 were observed open with no submitted reviews and no requested reviewers at R14; no new review is asserted here. A01.4 remains blocked; A01.5/A02 promotion, merge, distribution, policy waiver and game operations remain unauthorized. Separate Windows AppContainer and collective-model failures remain tracked outside this handoff. No new runtime changes, tests, CI rerun requests, host operations or policy changes are part of R15. The next meaningful action requires a human reviewer or an authorized Ubuntu environment; if unavailable, keep the gate explicitly blocked rather than inventing another milestone.
