# F4.04A.3 — Offline message authentication fixture

Baseline F4.04A.2 run 46214379144: 44/44 per platform, 88/88 total, zero failures/skips/cancellations. Native gates remain failed.

The fixture uses Node crypto HKDF-SHA-256 with a caller-supplied 32-byte shared secret and session label as salt, direction-specific context labels, HMAC-SHA-256 over canonical ASCII envelopes, timingSafeEqual for fixed-length tags, and existing session sequencing. Maximum authenticated wire 4096 bytes. Client and server roles sign and verify opposite directions. Server checks the logical clock before auth and seals its authenticator at session termination; the last response is signed before cleanup. Client explicitly closes its own authenticator. Owned key buffers are overwritten on close, not a guarantee of complete process-memory erasure. Caller key remains the caller's responsibility.

The fixture is symmetric authentication, not real sender identity, key exchange, encryption, global replay protection, OS isolation or independent attestation. Reusing a secret/session label across instances is deliberately not claimed safe; fresh secret and unique label issuance are future requirements. No Electron handler, preload, actual transport, filesystem, network, persistence, or real mod access. Twenty-one new tests, 65 per platform, 130 total expected. Pending CI.
