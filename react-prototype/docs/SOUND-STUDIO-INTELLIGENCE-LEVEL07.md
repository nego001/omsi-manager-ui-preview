# Negresco Audio Intelligence — Level 07 owner-approved target

Owner approved Level 07 on 2026-12-01. Parallel architecture track, not a waiver of R05.6 device/security gates or R06 professional multi-game work. Existing assistant is deterministic and read-only; no model or autonomous action yet.

## Progression
01 Contextual guidance (existing). AI07.01: typed, immutable capability registry and context-aware discovery; distinguish current manual tools, missing inputs/evidence, blocked exports, unqualified external tools and future capabilities. No tool executor.
02 Evidence and epistemic state: distinguish selected bytes, measured results, imported assertions, human observations, uncertain hypotheses and verified outcomes. Preserve scope and revision identity; invalidate stale results.
03 Conversational layer: bounded intent schema, optional model/provider, explicit privacy opt-in and no external transmission by default. Text first; voice optional after review. No arbitrary code execution from model text or imported files.
04 Supervised audio engineer: typed action plans for existing DSP, real preview/render on derivative data, explicit user review and approval, transaction/undo support and resource bounds. Separate analysis from execution; no silent writes.
05 Project memory: user-controlled project-scoped persistent decisions and preferences with clear provenance, edit/delete/export, schema migrations and no automatic cross-project leakage.
06 Supervised experiment engine: bounded alternative generation, objective signal measurements plus subjective human review, deterministic reproducibility, cancellation, sandbox and audit log. No self-modification or unrestricted host access.
07 Multimodal specialist orchestration: proposed DSP, mix/master, sound design, game adapter, acoustics, telemetry, software, performance and security roles. Shared evidence, typed tool calls, dependency DAG, conflict resolution, adversarial review, budgets, escalation and human approvals. Specialists may use rules or models; agent count is not quality evidence.

## Architectural invariants
- Read-only selection is not permission to edit; no assistant action can bypass desktop download, IPC or OS restrictions. No direct game writes, arbitrary shell, imported script execution, anticheat bypass or automatic uploads. Model outputs and project text are untrusted data.
- Independent generic audio engine and per-game adapter capability contracts. No fabricated compatibility, telemetry or hardware qualification.
- Local-first, CPU/RAM budget and optional model provider; do not assume Ryzen 5/16 GB hardware can sustain large local models concurrently with simulation. Benchmark before supported claims. Do not require GPU or cloud for core audio.
- Every proposed action has exact target, input revision/hash where appropriate, operation, risk, expected output and validation. Authorization is a separate execution boundary; registry metadata never grants authority.
- Product UX remains Simple, Professional and Engineering. Explanations and proposals should be understandable to novice users; technical evidence available on demand.
- Release gates: real WAV workflow, independent numerical reference, actual UI integration, physical listening/capture, adapter-specific compatibility, performance and security, reproducibility and rollback. No parity with commercial software claim without comparative evidence.

## Current implementation
AI07.01 registry and UI capability inspection, four regression contracts. No generative chat, persistent memory, autonomous execution or multiagent coordination. CI pending for this revision. Next AI07.02 typed evidence and revision invalidation. Continue R05.6C physical qualification and R05.6D security independently.

## AI07.02 — selected comparison evidence and revision identity

Core AI07.01 run 46741651483: Linux 558/558, Windows 557/558 (AppContainer). Browser-safe comparison hashes all three selected inputs plus canonical BUS/encoding settings into a revision identity. Current comparison-only epistemic projection distinguishes byte identity, integrity verification, unauthenticated declarations, calculated coverage, unproved causal hypothesis and missing human observation. Uses the existing UI invalidation callback (file/BUS/encoding change or cancel clears current report); no persistent ledger, cryptographic signature, hardware attestation or model integration. Four new Core contracts and expanded existing browser regression. Local report projection trusts the internal computation boundary, not arbitrary imported report objects; syntactic identity checks do not independently authenticate reports. CLI reports unchanged. CI pending. Next AI07.03A typed conversational intents and local routing, then optional provider review.

## AI07.03A — local Portuguese conversation entrypoint

AI07.02 CI run 46742359845 queued at audit start. Six bounded intents, accent/case normalization, anchored phrase patterns, 512-character limit, explicit unknown/compound-command refusal. One active question in memory, current response recomputed against current route and evidence; no stale chat transcript, model, execution, persistence or network. New collapsible conversation UI uses existing read-only assistant and capability/evidence projection, not new DSP or permission grants. Four Core and one browser contract, pending CI. Next AI07.03B controlled provider/intent schema design and privacy threat model; no provider assumed. Existing R05.6/R06 gates stay open.

## AI07.03B — transport-free model classification gateway

AI07.02 Core 562/562 Linux, 561/562 Windows; AI07.03A Core 566/566 Linux, 565/566 Windows (AppContainer only); adaptive browser 7/7 each (46742783129). Added one-shot bounded request preparation, minimized context, strict enum reply and stale context refusal, with local rules constructing answers. No transport, provider, credentials, model invocation, UI upload, execution authority or CSP/IPC changes. Five Core contracts pending. See SOUND-STUDIO-MODEL-GATEWAY.md for threat model and future opt-in/actual inference gates. Next AI07.03C reviewed local model path.

## AI07.03C — local inference adapter and evaluation CLI

AI07.03B Core 571/571 Linux, 570/571 Windows (AppContainer only), targeted browser workflow succeeded. Implemented standalone Ollama loopback adapter for explicit installed qwen2.5:1.5b manifest digest and fixed endpoints, bounded responses/time, CPU-oriented options and strict enum classification. Added 18 public evaluation cases and five Core transport/protocol/evaluation contracts; actual model not available in current execution environment, no inference performed. Client options are not enforced OS limits, daemon provenance/egress unverified. No UI transport or renderer permission changes. Runbook SOUND-STUDIO-LOCAL-MODEL-EVALUATION.md. Next AI07.03C.1 actual inference and hardware measurements; keep other gates open.

## AI07.03C.1 — resource observation lab

AI07.03C Core run 46752798952 Linux 576/576, Windows 575/576 (historical AppContainer only); native and targeted browser workflows succeeded. Environment check found no Ollama/llama-cli executable, GGUF in working data or responsive local endpoint. Added operator-only resource wrapper: weighted OS CPU, free memory, client RSS/CPU, optional explicitly selected Linux PID RSS/raw ticks with start identity and missing/reuse refusal; sampled intervals bounded, no hard quotas. Five Core contracts include actual OS sampling, deterministic calculations and incomplete evaluation. Actual model inference NOT EXECUTED; Windows per-daemon sampling and full process tree accounting remain open. CI pending. Next C.2 review actual operator report when available; advance AI07.04 deterministic supervised engineering independently without claiming model qualification.

## AI07.04A — measured non-destructive engineering proposals

AI07.03C.1 Core run 46766723628 Linux 581/581, Windows 580/581 (AppContainer only). Added local supervised engineering session over explicitly selected original PCM16 WAV, 8 MiB separate budget. Two goals: attenuation above -3 dBFS sample peak (never boost) and fixed 80 Hz highpass experiment, not inferred noise diagnosis. Private source snapshot, SHA-256 input/output identities, cooperative existing rack DSP and independently recomputed PCM metrics, one-shot approval, cancellation/supersession and input digest recheck. UI shows numeric candidate before approval; explicit approval replaces existing in-memory whole derivative, existing playback/export controls unchanged; no preapproval audition, persistent undo transaction or direct file writes. Metadata discarded per existing renderer. Four Core and one browser test, CI pending. Actual model inference/hardware qualification remains open; no generative model control. Next AI07.04B candidate A/B audition and transaction history.

## AI07.04B — bounded A/B audition and whole-copy transactions

AI07.04A Linux 585/585, four new Core contracts passed; Windows still running at audit start. Add explicit original/candidate first 3 seconds, identical source frame alignment and 0.25 monitor gain through shared playback/stop lifecycle; no loudness matching, full preapproval export, or physical listening proof. Candidate sample arrays are private copies; approval still checks source digest and one-shot ID. Whole-copy history in parent workspace (separate from range edits), four states/32 MiB retained, oldest eviction, undo/redo branch handling, manual rack changes/render or new WAV reset history. Prior copy state may be null. Four Core and one browser test; pending CI. No new permissions, external model or writes. Next AI07.04C parameterized supervised goals and evidence-backed evaluation.

## AI07.04C — parameterized supervised engineering

B Core 589/589 Linux, 588/589 Windows (AppContainer only); browser 9/9 both, runs 46790218342 and 46790218314. Previous A dashboard failure was stale/null latest after delayed HTTP checks; deterministic injected clock in header/access test only, separate freshness test and actual UDP test retained, no production timeout change. Add explicit headroom target -12..-1 dBFS, highpass frequency/Q, single peaking EQ frequency/Q/gain ±12 dB; strict exact typed parameter snapshot, rate-specific limits, measured peak/RMS deltas and protection gain. UI edits invalidate proposal. No automatic optimization ranking, perceived improvement or clipping restoration claim. Four new Core and one browser contract, CI pending. Next AI07.04D bounded multi-candidate experiments with objective comparisons and manual selection. Physical/model/security gates remain open.

## AI07.04D — bounded multiple-candidate optimization

C Core 593/593 Linux, 592/593 Windows (AppContainer only); dashboard test passed both. C browser Linux succeeded, Windows still running at audit start. Three distinct deterministic settings around selected headroom/frequency/EQ gain with bounded edge handling; shared immutable settings and one source snapshot/measurement, sequential real DSP, independent candidate measurements and hashes, atomic publication, explicit selection/A-B and one-shot approval invalidates all siblings. Up to 24 MiB retained candidate WAV bytes (3 x 8 MiB), excluding source snapshot, previews, history and temporary allocations. Not a total heap limit. Identical rendered bytes possible; no quality ranking or model-selected action. Four Core and one browser test, pending CI. Next AI07.04E objective-specific experiment review and auditable decisions; physical listening, inference and release gates remain open.

## AI07.04E — objective review and evidence-bound decisions

D Core 597/597 Linux, 596/597 Windows (AppContainer only), run 46792191321; D browser Linux passed, Windows pending at audit. Advisory criteria: minimum sample peak or minimum absolute change in linear RMS, explicit manual default; ties preserved, duplicate WAV hashes flagged, no perceptual ranking or automatic selection. Core reviews internally prepared candidates and consumes them on approval, records exact selected plan and comparative metrics, explicit declared reason, no physical listening attestation. Decision stored with reversible whole-copy state, resets with source/manual copy, no disk persistence. Four Core and one browser test pending CI. Next AI07.05A project-scoped persistent decision memory design/validation. Model inference and physical/security gates open.
