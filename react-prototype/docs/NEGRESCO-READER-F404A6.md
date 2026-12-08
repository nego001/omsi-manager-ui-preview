# F4.04A.6 — Offline bounded queue and backpressure

F4.04A.5 Windows 107/107, run 46216129916, Linux still queued at initial review. Full previous matrix not claimed. Native gates remain unresolved.

A manually drained synchronous fixture queue preserves FIFO per session, rotates equal-priority session heads, and permits at most two high-priority dispatches before a waiting normal head. Maximum 128 pending jobs, 512 KiB retained ASCII payload, and 8192 lifetime tickets; per-session capacity is configurable. Admission refuses invalid shapes, unknown/terminal IDs and capacity overflow without eviction. Cancellation releases retained payload without renumbering authenticated requests. Expiry, revocation, quota and closure purge pending work. Dispatch retains the earlier authentication and rate checks. No new worker, asynchronous concurrency, actual IPC or Electron exposure.

Rate limits are applied at dispatch, not to every enqueue attempt; the queue limits retention rather than all CPU/heap work. No production scheduling, OS sender identity or native sandbox proof. A cancelled or refused sequence must be reissued by the trusted caller before later sequences can succeed. Tickets are local correlation labels, not capabilities. Twenty-one new tests, 128 per platform and 256 expected. Pending CI.
