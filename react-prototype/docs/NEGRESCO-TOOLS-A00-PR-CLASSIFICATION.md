# A00.1 — full historical PR head classification
Baseline e7e378ef1e155e3a843392be8dcbfc207d3c487a, main fc903eab1e4c0bf8871e45a6365c0d8a9f1cd65e. 2026-12-02.
 
## Scope and method
Read the previously recorded 169 open PR head SHAs against the immutable baseline using GitHub commit-list pagination, 100 per page, pages 1–21. First 20 pages contained 100 records each; final page 33. Checked adjacent parent links within pages and page boundaries. The first 1,000 records were unique, connected and linear. Pages 11–21 continued the same boundary sequence. Main appeared at zero-based offset 19 of page 21, position 2019 from tip. Compare API reports ahead 2019, behind 0, same main/merge-base SHA. Total returned 2033 records includes main and older history. Not a line-by-line code review or independent local Git-object verification; historical PR list is a snapshot, not an assertion that each ref is currently unchanged.
 
## Classification
| Group | PR count | Decision |
|---|---:|---|
| Main stacked chain, head in ancestry | 163 | Existing history, no reapplication justified solely by PR existence |
| Main stacked chain, parent-only correction not in ancestry | 3 | #102, #112, #119: source correction present at tip, verified previously in A00-ANCESTRY-RECONCILIATION |
| Off-chain review-only heads in ancestry | 2 | #172 and #173 point to same exact head d84177bfdf0062a21b4886ead9ab8850043486d4; direct refs and PR metadata confirmed; both compare to tip ahead 145, behind 0. Distinct review bases; never merge as separate deliveries. |
| Off-chain CI documentation probe | 1 | #30 unique commit 3d600a8b186484ae04e8f8a64d7185e8d2a8cddf; compare to tip +765/-1, common base 7879d10780c4a89c11350e137f71600ce34d19d0. Only addition docs/ci-m26-docs-only-trigger-probe.md (25 lines), absent at tip (404). Preserve as isolated historical CI probe, no product code missing from this PR. |

All 169 inventoried PRs classified; 165 PRs ancestral (164 distinct head SHAs), 3 source-equivalent corrections, 1 separate documentation-only probe. No cherry-pick, close, deletion or merge justified or performed. This does not prove all original features remain semantically intact. Full source review and test evidence remain separate.
 
## Page reconciliation
Pages 1–10: ancestor matches #171, #172/#173 (same SHA), #170, #169, #168, #166–#94 except #119/#112/#102 and absent numbers, #93–#43, #42–#23 except #30, #22–#5, #1 (only PRs in inventory). Page 10 last 769702d8981be8f62d800440c78ec6064929a190 → page 11 first 1adacfe32ecdbda6e9299ea962f30152ef890edb. Pages 11–21 contain none of four previously absent heads. Page 21 starts 0c54ecdbdcb16b41058ea12c6ec51effc038d042, ends dc0cfd2a6e09c33f73a5792cf36f0118c8140ead.
 
## Governance / exact-tip checks
Public main branch endpoint reports protected:false, protection.enabled:false, required_status_checks.enforcement_level:off, contexts/checks empty. Detailed classic protection endpoint previously 403; rules/branches/main endpoint unsupported by connector (400). Do not infer organization/ruleset or independent-review policy solely from this public summary. Earlier M23 document is advisory, not approval. Need current authorized owner evidence of Settings > Branches and Rules > Rulesets. No policy change requested.
 
Exact-tip check-runs endpoint returned 18 entries: 11 successful, 4 failed (Windows snapshot/combined/reader, cpu-lab), 3 in progress (Windows adaptive browser and both Reader visual jobs). General React workflow 46805734608 pending, jobs endpoint empty. Dependency lock 46805734690, WASAPI compile 46805734613, comparison performance 46805734637 succeeded. Core 46805734609 Linux succeeded, Windows failed. Model 46805734549 failed, no new AI analysis or remediation opened. These are observed check runs, not verified required checks. Preserve prior actual 5/10 pilot evidence for A11. No independent reviewer approval established.
 
## Next action
A00.1 remains active, historical PR classification complete for the recorded snapshot. Reconcile canonical requirements, current CI/review policy and general workflow results, then decide A00 exit against original criteria. Documentation-only; no product code changed and no local tests run.
