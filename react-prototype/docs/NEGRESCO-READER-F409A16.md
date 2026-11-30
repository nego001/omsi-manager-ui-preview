# F4.09A.16 — Consolidated package integrity assessment

Disposition: F4.09A.16_PACKAGE_CORRESPONDENCE_OBSERVED_NATIVE_GATE_BLOCKED.

Evidence: [focused run 46330752029 / job 141560369758](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46330752029/job/141560369758), exact revision e439bd0a85f5511f2b55a99c8ed223f3f18aceb5. Job failed at original strict smoke; both subsequent package correspondence steps succeeded. Do not report overall CI pass.

Observed:
- Official Electron 45.5.0 Linux x64 archive digest, checksum manifest digest, manifest entry and packaged ELF correspondence all true.
- All 71 inherited regular files match, zero missing/changed/unsafe; default_app.asar excluded and absent; custom app archive present.
- Seven expected added files present; no unexpected regular files or unsafe entries. Bounded mode checks passed; launcher execute bits present; both copied helpers matched. No chrome-sandbox setuid bit observed; ownership not verified.
- All 19 Electron modules and nine dist files matched same-build source/output, 1,876,339 bytes. Exact dist inventory matched; existing static boundary passed.
- Native launcher rebuild matches with same runner compiler. Not independent reproducibility.
- All eight complementary renderer identity checks and three role substitution controls observed again. User namespace different, mount namespace same; capability categories none; not traced; positive seccomp filters; continuity and metrics matched.
- Required strict smoke still refuses invalid-proc-command-line / single-argument. No waiver.

Earlier 684/684 diagnostic contracts and 769/770 combined contracts remain separate historical matrices, not additive with these file counts. No new test count.

## Stop conditions and remaining decisions
Package byte correspondence is no substitute for authentication or sandbox qualification. Entire ASAR inventory/content not independently verified; added file inventory is not a content proof for every added file. No independent signature, source-to-binary reproduction, independent toolchain, complete permission/ownership attestation, genuine desktop qualification or independent reviewer approval. Windows native network denial remains unresolved.

The next meaningful work is independent reviewer disposition on the exact renderer identity evidence, and an authorized isolated Windows environment with observable positive audit controls and explicit denial evidence. Do not keep adding equivalent checks or rerun unchanged failing gates to inflate results. No gate policy changes, host changes, operational IPC, real mod reads, installation, merge or release authorized.
