# F4.04A.2 — Offline session and replay fixture

Baseline F4.04A.1 run 46213167226: 23/23 on Ubuntu and Windows, 46 total, zero failures, skips and cancellations. Native matrices remain red. Visual matrix on the same revision passed.

A distinct session envelope wraps canonical v1 fixture messages. It binds a 32-hex session label and strictly increasing sequence (1–128); each live instance rejects duplicate request IDs and foreign session labels, keeps a bounded set, accepts at most the configured quota, and seals on expiry, invalid or regressing logical time, exhaustion or explicit close. Time is supplied by a trusted test harness; there is no real timer. The session uses an exclusive deadline and up to 60000 logical ticks, not milliseconds. Invalid messages do not consume quota but may advance trusted time. Response comparison is deterministic, not cryptographic.

No global replay cache, cross-instance protection, authentication, trusted clock, real sender validation or operational transport. Identifiers are labels, not secrets. No Electron handler/preload, actual IPC, native access, filesystem, persistence, network, or changes to security gates. Twenty-one new session tests; dedicated CI runs both suites (44 tests per platform). Pending homologation.
