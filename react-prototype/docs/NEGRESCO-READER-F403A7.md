# F4.03A.7 — Visual evidence consolidation

F4.03A.6 dedicated run 46210035695, push revision a1f543b1a24eb0ee6bc617c025a229a366d33f22: Linux and Windows each passed 13 report-guard tests and 10 browser tests without retry, skip, failure or flaky result. Both built and verified CSP. Artifacts 15289995288 and 15289620887 were listed. Their images were not visually inspected in this review.

F4.03A.7 adds inventory and pair reconciliation: eight expected screenshot names per platform, PNG signature/IHDR/IEND and bounded dimensions, SHA-256 of screenshot bytes, report and lockfile, exact push revision, platform identity and independent rehash after download. This is not full PNG decoding, pixel parity, aesthetic or accessibility certification. Platform-specific rendering differences are allowed. No permissions or native gates change.

The combined Windows run 46210039398 remains red (384/385), failing the AppContainer network contract with restricted-exit-83:0:audit-no-events:controls-passed. The prior full React run 46208211548 failed at PACKAGED_RENDERER_KERNEL_EVIDENCE_NOT_VERIFIED after 1138 Playwright passes. Neither is waived by visual success. The new inventory matrix is pending.
