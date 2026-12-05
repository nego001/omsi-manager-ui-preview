# F4.09A.39 — Fixture library query

Baseline 0295cc15fc524630691715fd97ced13e63b7e7f2: six library index contracts passed on Linux and Windows (combined run 46337405322). Linux Core 197/197, combined Linux 391/391, Windows 390/391 with existing strict AppContainer failure. No native admission.

New in-memory query recomputes the index from synthetic inputs, intersects group-level game/status/declared source digest prefix, uses a bounded page size of 32, and returns deterministic digest-sorted pages. For a nonzero offset the caller must supply the expected recomputed index digest; stale source changes refuse. Clients must retain the same filter and limit across pages (offset is not an authenticated cursor or an authorization token). Divergent groups never inherit individual snapshot game candidates; use the multiple-snapshots status. Output is immutable, contains no paths or raw files, and remains non-authorizing. No persistence or UI integration. Six new tests, pending CI.
