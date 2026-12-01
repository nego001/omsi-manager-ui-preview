# AI07.03B — model gateway threat model and protocol

Status: transport-free contract implemented; no provider integration or UI sending. Renderer CSP connect-src none remains unchanged. Existing local conversation remains default.

The caller explicitly prepares one question with shareQuestion=true. This is local packet preparation, NOT an authorization to send it to a third party. Future UI must show the exact recipient/provider, packet and purpose, provide per-request opt-in, and handle cancellation. Text is user-entered and may contain secrets; the gateway does not guarantee redaction. Automatically collected context is limited to current route and whether current comparison evidence exists. No raw audio, CFG, session JSON, filenames, paths, hashes, BUS, project memory or credentials are included by the gateway. These restrictions do not censor the user's own question.

Provider contract: classify the question into next, diagnosis, adjust, preserve, evidence, capabilities or unknown. Response is a JSON object with exactly schemaVersion:1, requestId matching the packet, intent from the enum. Maximum 1024 UTF-8 bytes. No free-form model explanation, arbitrary tool call, action plan, arguments or confidence claim. A classification is untrusted and may be semantically wrong; local rules construct the answer, and no executor is available. Request ID binds one response, not provider authenticity. Local context key includes route, desktop/WAV flags, active guide step and evidence revision; compare at review, consume once, clear or supersede. This detects differing current context, not every transient change back to an identical state. No timestamp, historical ledger or persistence. Output flags describe gateway operations only, not an external transport that may later call it.

## Future integration gates
- Local model candidate: evaluate reviewed engine/dependencies and license, measure CPU/RAM/latency under simulation load; process lifetime, resource ceilings and cancellation. No arbitrary command invocation or downloads by the renderer.
- External model candidate: explicit separate provider review, secure credentials outside renderer, narrow audited transport with destination allowlist, TLS and bounded response/time, retention and cost disclosure, no retries without defined policy, no automatic upload. Do not weaken existing CSP or IPC to make a demo work.
- Prompt injection and model errors: inputs and output are untrusted. Never interpret source files as instructions, never execute generated code or treat a model's classification as permission. Local evidence and authorization determine tool eligibility, independently of model selection.
- Verify actual inference separately from deterministic contracts. Evaluate unknown/ambiguous requests and multilingual paraphrases against a curated held-out corpus; report measured accuracy rather than claimed intelligence. No physical qualification or commercial parity implied.

Next AI07.03C: an explicitly reviewed local inference integration path and bounded real model evaluation. R05.6 physical/security and R06 neutral multigame project remain open.

AI07.03C adds an independent operator CLI/lab; see SOUND-STUDIO-LOCAL-MODEL-EVALUATION.md. The renderer gateway remains transport-free. Local-only daemon configuration and actual inference/resource evaluation are still operator gates.
