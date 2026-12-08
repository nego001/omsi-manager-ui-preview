# F4.09A.6 — Independent qualification review packet

**Status: REVIEW REQUIRED — NOT APPROVED.** This packet is prepared for an external reviewer; authoring it is not independent review.

## Verified baseline

- F4.08A.9 historical Linux packaged job [141537574646](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46323725196/job/141537574646): 8/8 reported checks, 12 restricted sampled threads, two correlated workload trials. Original strict single-argument refusal remained. F4.08A.10 historical reconciliation recomputed five checks, retained three reported-only; neither is independent attestation.
- F4.09A.4 [46328032678](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46328032678): 668 diagnostic tests approved and closure completed.
- F4.09A.5 revision 1975b830240f6324a736760e51de08078bcd7eaf, [46328487643](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46328487643): Linux 342/342; Windows job 141552633525 still running at capture. No 684 total claimed yet. Version and actual role controls not yet observed in a completed A.4/A.5 packaged run.
- Windows: direct Winsock and managed worker reach preconnect marker then watchdog; WFP 5156/5157 no matching events even for successful positive controls; audit configuration unknown flags, Security channel enabled. No explicit denial. Original Windows gate remains refused.

## Source review
Electron 45.5.0 DEPS at https://github.com/electron/electron/blob/v45.5.0/DEPS references Chromium 156.0.8078.109. Generic Chromium source https://chromium.googlesource.com/experimental/chromium/src/+/HEAD/content/zygote/zygote_linux.cc and https://chromium.googlesource.com/chromium/src/+/HEAD/base/process/set_process_title.h describe process title updates after fork. This supports a hypothesis that proc cmdline is not always original argv. Exact tag files https://chromium.googlesource.com/chromium/src/+/refs/tags/156.0.8078.109/content/zygote/zygote_linux.cc and https://chromium.googlesource.com/chromium/src/+/refs/tags/156.0.8078.109/base/process/set_process_title.cc could not be retrieved in this review. Electron patch stack not verified. Do not infer exact deployed semantics or package authenticity from generic upstream text.

## Required independent decisions
| Question | Evidence to inspect | Current disposition |
|---|---|---|
| Is the exact upstream zygote/title behavior established? | Exact Chromium revision and Electron patches; inspect title update and argv storage semantics | Missing |
| Is deployed runtime/version correspondence observed? | A.4 packaged main samples and M68 ELF evidence | Pending native logs |
| Are wrong-role metrics rejected? | A.5 actual Browser and GPU/Utility controls, substitutions | Pending native logs |
| Is identity evidence bound to actual process lifetime? | M50 start markers, ancestry and executable identity; inspect reuse risks | Supplemental, review required |
| Are kernel restrictions sufficient for intended threat model? | Seccomp/NNP, capabilities, namespace relation, policy behavior; review coverage gaps | Not certified |
| Is Windows native denial explicit? | Original Winsock refusal or independently matched kernel evidence | Missing |
| Are production roots and IPC authorized? | Existing fail-closed admission controller; authenticated transport and root handles | Blocked |

Reviewer must inspect original source and code, repeat tests on relevant native hosts, assess negative controls and sign off outside this authoring process. Any revised gate requires explicit review and authorization; no mutable title alone, no weakened bypass checks, no timeout promotion. Do not use the report as runtime input or permission.

## Focused CI
New branch-scoped workflow runs the existing dependency lock, build, disposable fixture evidence, Playwright GUI dependencies, existing package and identity verification, then **the original strict portable smoke**. No continue-on-error, no synthetic success substitution, no test-only sandbox disable flags, no publication or upload. It is a separate early evidence run, not a replacement for the full required validation. No privileged policy changes (standard test dependency installation only). First execution pending, prerequisites and timing not yet verified. Full React workflow remains unchanged. No new synthetic unit count. Next inspect focused logs and actual Windows A.5 result, then obtain external review and unresolved Windows evidence rather than indefinitely increasing wrapper counts.
