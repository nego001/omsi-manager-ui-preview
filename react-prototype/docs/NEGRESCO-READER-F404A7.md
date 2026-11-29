# F4.04A.7 — Offline fault tolerance and circuit breaker

Baseline F4.04A.6 run 46216357954: 128/128 per platform, 256 total, zero failures, skips or cancellations. Native gates remain unresolved.

A per-session circuit breaker counts consecutive dispatched refusals, resets that count on successful exchange, purges pending tickets when tripped, and allows a single explicit probe after a trusted logical cooldown. Failed probes trip again; successful probes preserve the lifetime trip count. The configured trip cap revokes the session. A cancelled probe restores cooldown. Session expiry, quota, clock rollback, revocation and registry closure remain terminal. Generic refusal is not evidence of abuse or a transient fault; a caller must deliberately submit a new probe, with appropriate sequence and authentication. No automatic replay, retries, or renumbering. Max threshold 16, cooldown 60000 logical ticks, lifetime trips 8.

The fixture does not infer whether a real operation executed, implement idempotency for real side effects, provide wall-clock recovery, or enforce OS resource isolation. No actual IPC, native process, Electron handler, preload, real files, networking or persistence. Twenty-one new tests, 149 per platform, 298 expected. Pending CI.
