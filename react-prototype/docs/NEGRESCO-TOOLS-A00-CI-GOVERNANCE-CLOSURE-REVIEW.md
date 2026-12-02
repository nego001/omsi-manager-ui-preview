# A00.1 — completed CI, governance and F1 prerequisite observations
Baseline bb51531c95cee7dc780dbf273e642a0a511ea4f8, 2026-12-02. A00 remains active. No code, permission, workflow or policy changes. Independent inventory is preparation only, not A01 promotion.

## Exact-head general workflow
[46806754908](https://github.com/nego001/omsi-manager-ui-preview/actions/runs/46806754908), completed failure, 21 jobs: 12 success, 3 failure, 6 skipped. Primary build job 143208228728: packaged Linux ELF GUI synthetic game-folder step failed. M68 identity reported Electron 45.5.0 and matched actual ELF SHA256 7daeab5c35ae8416f7aa05fd9a0401e4482ead8316b43c571ec503ffa8aabcc6 (234638664 bytes). Renderer probe refused invalid-proc-command-line, single-argument shape, continuity matched-samples, expected-basename, retry single-argument, Seccomp filter and NoNewPrivs enabled. Original refusal preserved; rendererIdentityCertified:false, fullElectronSandboxCertified:false. Error PACKAGED_RENDERER_KERNEL_EVIDENCE_NOT_VERIFIED. Do not interpret this as proven absent sandbox or as a harmless parser error; need independent identity proof at A02. Remaining failures: comparison of direct exits and sanitized host evidence artifact download. Six dependent jobs skipped including native strict X11, Arch ELF runtime, archive pair audit, Ubuntu24 syscall triage and both direct exit observations. Windows portable unsigned and standalone native lab succeeded.
Other exact-head workflows: lock proposal, WASAPI compile, comparison performance, adaptive browser and Reader visual successful; Core/combined/Reader/model qualification failed. No new model work opened. Existing PR workflows may rerun on documentation changes; do not treat reruns as feature work. Check-runs endpoint returned 40 completed entries, separate overlapping suites, not 40 independent gates.

## Governance corroboration
Direct main metadata protected:false, classic required status checks off/empty. Direct /rulesets and /rulesets?includes_parents=true both returned empty arrays; required_status_checks protection endpoint 403. Exact-head CI read-only reports:
- 143208228877 default branch rollout: zero reported active rules, status and PR rules; CODEOWNERS absent, maximum observed review count zero, allEffectiveRuleSourcesVerified:false, classicProtectionDetailsVerified:false, needsVerifiedIndependentCodeowner, requiredChecksConfigured:false, mergeAllowed:false.
- 143208228693 base branch observation: exact head/base matched, draft, zero observed review/check rules, classic details not verified, CODEOWNERS absent, requiredChecksSatisfied:false.
- 143208228739 independent review: zero submitted reviews/current-head independent approvals; draftPendingIndependentReview, verifiedRealHumanIdentity:false.
- 143208228454 CI context readiness: defaultBranchWorkflowMissing, workflowPresentOnDefaultBranch:false, candidate job count 21, candidate expanded names 22, exactRequiredCheckContextsVerified:false, safeToEnforceRequiredChecks:false. Do not register candidate names as mandatory yet.

No complete effective policy claim. Need owner read-only screenshots or equivalent authorized evidence of Settings > Branches and Settings > Rules > Rulesets for main including inherited/applicable controls, review requirements and bypasses. No settings change, no secret/token requested. Independent review acceptance remains required before merge/release, not an approval claimed here.

## Independent F1 prerequisite inventory (not phase advancement)
- react-prototype/package.json name omsi-manager-nine-screens, version 0.1.0, main electron/main.cjs, Electron exact 45.5.0.
- Versioned package-lock.json: same name/version, lockfileVersion 3, resolved Electron 45.5.0. Latest lock workflow success, not full packaged Linux approval.
- Visible product name Negresco Tools, README explicitly preserves legacy package/IPC/executable identifiers. Linux package uses OMSI-Manager-Preview and OMSI-Manager-Preview.sh; desktop file org.omsi_manager.Preview.desktop retained with Name/Name[pt_BR] Negresco Tools; legacy brand supported for exact removal. Windows package documented OMSI-Manager-Preview-Windows-x64.zip and OMSI-Manager-Preview.exe. Do not rename identity-sensitive contracts until tested migration is specified.
- Next A01: validate exact current shortcut/package evidence, inventory remaining identity names, produce migration decision and operator acceptance. No implementation or phase advancement here.

A00 exit still blocked on full governance evidence. Preserve ordered recovery and do not manufacture another micro-stage to evade the blocker. No local tests executed for this documentary record.

## Independent identity preparation — 2026-12-02
Inspected immutable baseline f1d36177a567233c88d61b1d895faf7a925ff914. Compared against bb51531c95cee7dc780dbf273e642a0a511ea4f8: only two documentation files changed. No implementation changes. The N09.8 shortcut test suite in job 143208228728 (run 46806754908) passed 11/11, including explicit install/removal, idempotence, symlink/refusal, legacy-brand and legacy-shell exact ownership. No physical shortcut or packaged Linux GUI qualification; latest run 46883988356 still in progress at observation, Windows portable job 143470171280 succeeded.

| Surface | Current identity | Proposed A01 treatment |
|---|---|---|
| react-prototype/index.html:1 | Negresco Tools — Gerenciador de Simuladores | Retain visible name |
| electron/main.cjs:58 | OMSI Manager · Prévia segura | Correct initial window title to Negresco Tools · Prévia segura; verify effective title and startup; leave security preferences, navigation and IPC untouched |
| scripts/linux-desktop-integration.cjs:9–10,36–37 | org.omsi_manager.Preview.desktop, X-OMSI-Manager-ReadOnly-Preview=true; Negresco Tools menu labels | Keep exact ID, ownership marker and old byte templates; no automatic migration or deletion |
| scripts/package-linux.mjs, scripts/package-windows.mjs | OMSI-Manager-Preview executable/package; Linux Auto/shell/helper names | Retain names until dedicated compatible migration with packaging, native identity and rollback evidence |
| scripts/portable-build-manifest.mjs:4,13 | OMSI-Manager-Preview-build.json, OMSI Manager Preview, schemaVersion 1 | Treat as versioned exact schema; no cosmetic string substitution; later versioned migration only with explicit compatibility tests |
| electron/preload.cjs:9; electron/main.cjs:95 | omsiPreview, preview:inspect-game | Keep bridge and IPC names/capability boundary |
| package.json/package-lock.json | omsi-manager-nine-screens, 0.1.0, Electron 45.5.0 | Retain dependency identity/lockfile; no package rename just for appearance |
| native-launcher/omsi-manager-auto.c; main.cjs startup | OMSI_MANAGER_* environment/protocol markers and fixed ELF basename | Preserve native contracts and refusal codes; not display strings |

Proposed low-risk first A01 implementation after A00 exit: change only BrowserWindow initial title; regression test startup and existing renderer title, preserve both security and compatibility. Full identity migration, signed naming, physical menu validation and matching portable archives remain separate acceptance obligations. Do not claim initial title is what a user necessarily sees after document load. Governance still blocked: public branch protection off, inherited-inclusive ruleset query empty; detailed effective policy not certified. No further product or documentation changes solely to poll CI. No local tests run and no owner settings altered.
