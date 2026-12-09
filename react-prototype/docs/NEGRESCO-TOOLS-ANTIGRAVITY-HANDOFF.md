# Negresco Tools — Antigravity development handoff (2026-12-09)
Repository: nego001/omsi-manager-ui-preview
Working branch: lab/a04-reader-freshness
Last tested code revision: e9018faa9b17148ba028cf3925cf26273ad7e899
Core closed lab: lab/a03-core-crash-recovery, fe53a34d0f6fd803bdbcf25254a359fc97354554
Core final matrix: https://github.com/nego001/omsi-manager-ui-preview/actions/runs/48209021102 — 107/107 per OS (214 total), 44 controlled abrupt child deaths; not physical power-loss certification.
Reader final matrix: https://github.com/nego001/omsi-manager-ui-preview/actions/runs/48216025617 — 173/173 per OS (346 total), 0 failures/skips/cancellations.
This handoff is documentation-only descendant of tested revision; it is not new exact-head CI evidence.

## Read before changing code
Under react-prototype/docs:
- NEGRESCO-TOOLS-RECOVERY-AUDIT-20261202.md (ordered A00–A14, mandatory exit conditions)
- NEGRESCO-TOOLS-DELIVERY-PLAN.md and NEGRESCO-TOOLS-DELIVERY-STRATEGY.md
- PRODUCT-DECISIONS-REGISTER.md, SHARED-ANALYSIS-ECOSYSTEM.md, DISTRIBUTED-MOD-READER.md
- NEGRESCO-TOOLS-A01-F1-QUALIFICATION.md, NEGRESCO-TOOLS-A01-R15-REVIEW-HANDOFF.md, NEGRESCO-TOOLS-A01-R19-UPSTREAM-QUESTION.md
- NEGRESCO-CORE-A03-CRASH-LAB.md, NEGRESCO-READER-A04-FRESHNESS-LAB.md
- NEGRESCO-READER-F3-CLOSURE.md, NEGRESCO-READER-F409A55.md

## Current facts
Core V4 fixture publication: SQLite transactions, migration, persistent single-flight queue, two-phase cancellation, bounded cache, controlled actual process-death tests, adaptive advisory resource dispatch and paired benchmark. Not production, no certified power loss, no real source admission, no persistent parallel dispatch.
Reader L01-L05: same-bridge evidence comparison, conservative transitive impact, private bounded local parser memo (64 entries, 2 MiB serialized), full graph and diagnostic rebuild on every run. SUI four cold/zero unchanged/one changed; mixed eleven cold/zero unchanged/one audio edit, equivalent fixture outputs; call counts not speedup. Integrated opt-in reader uses Core adaptive queue, cooperative budget, and SQLite V3 history of canonical incomplete snapshots. V4 probable-only publication and cache remain deliberately separate. Full diagnostic report and Reader task journal not persisted. Reopening clears memo and revokes live report handles. No game compatibility, real source authenticity or operational authority established.

A01/A02 remain blocked: strict Linux renderer identity (single-argument /proc/PID/cmdline), mandatory Ubuntu24 native gate and Windows AppContainer network-denial qualification, independent review/transport/root handle evidence. Operator uses physical CachyOS/Hyprland and declined VM. Do not weaken sandbox or change host. No root/sudo, no --no-sandbox, no external issue publication, main merge, release, real game operations, credential disclosure, branch protection changes or destructive git commands. Keep existing work intact; no fabricated tests. All new scope remains isolated while mandatory gates unresolved.

## Next action
Inspect existing Library/D1 code and requirements before adding anything. A05 formal real-library promotion is blocked by A02/A04. Find the next independent vertical prerequisite (e.g. shared historical snapshot identity between Library and Diagnostics, honest stale/unavailable states and provenance) if not already implemented. Reuse existing implementation; avoid duplicate synthetic micro-stages or test-count inflation. Separate branch from the handoff if changes are needed. Provide a concrete gap, bounded plan, actual tests, exact commit and logs, limitations and review status. If no meaningful independent work remains, report the actual blocker rather than inventing a stage.
Keep project identity Negresco Tools, not Negresco Finance. Preserve existing product scope and original gates. Development in Portuguese; code conventions follow repo.
