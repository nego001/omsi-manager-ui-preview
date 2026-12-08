# F4.03A.6 — Reader visual laboratory

Scope: Chromium browser UI, fixed synthetic scenarios, Linux and Windows. It does not execute the native reader, inspect mods, prove kernel isolation, admit IPC or authorize operations.

The dedicated push workflow uses the exact revision, committed npm lock, no dependency lifecycle scripts, a production build/CSP check, and the ten existing Reader Playwright tests with zero retries. The report guard rejects missing, duplicate, unexpected, skipped, flaky, or retried tests and emits a scope-limited result. The workflow uploads the JSON report and synthetic screenshots/traces for review. Each revision has an independent concurrency group; the existing full React workflow and its mandatory security checks remain unchanged.

A visual pass is not a native or release approval. F4.03A.5 full Playwright suite recorded 1138 passed, but the overall workflow failed at PACKAGED_RENDERER_KERNEL_EVIDENCE_NOT_VERIFIED. The Windows network contract remains unresolved. F4.03A.6 remains pending until the dedicated matrix is observed.
