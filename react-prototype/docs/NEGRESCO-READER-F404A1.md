# F4.04A.1 — Offline IPC protocol fixture

F4.03A.10 visual run 46212866204: 42/42 per platform, 84/84 total; 16 screenshots reconciled, no native approval. The combined and independent native matrices remain failed on the prior revision. The previous Linux packaged renderer evidence refusal remains open.

The new laboratory defines a distinct v1 canonical ASCII JSON protocol, maximum 1024 wire bytes, strict field sets, 32 lowercase hexadecimal request IDs, and two non-operational message kinds: protocol.describe and diagnostic.preview. It rejects unknown kinds, scopes, fields, malformed JSON, duplicated keys and noncanonical representations. Responses are deterministic, request-correlated fixture data with all authorization and connection flags false.

No IPC channel, Electron handler, preload exposure, bridge invocation, native process, file operation, telemetry, persistence, or real mod access. Response matching is not cryptographic authentication, replay protection or independent attestation. Request IDs are correlation labels only. A future transport requires a separate threat model and independently verified admission. Native network and renderer evidence gates remain mandatory.

Dedicated Node 22 Linux/Windows test matrix pending. Existing visual and native workflows unchanged.
