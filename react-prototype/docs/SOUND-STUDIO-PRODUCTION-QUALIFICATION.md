# R05.6 — Sound Studio production qualification register

Baseline cd44f90cf1e7772484eaa929fcdfead915ecb39c. Not a release approval.

| Gate | Evidence/state |
|---|---|
| Adaptive mode integration | 4/4 Chromium Linux and Windows at b82045d; refined UI run 46729023092 still running at audit start |
| Core | 536/536 Linux, 535/536 Windows at F.4; AppContainer loopback remains a blocker |
| Packaged security | Existing CSP worker-src none and connect-src none retained; no IPC or export permission expansion |
| Long comparison responsiveness | R05.6A cooperative PCM measurement and explicit cancellation implemented; CI pending |
| Full comparison memory/performance | Needs measured worst-case 60s/128-layer tests and renderer resource budgets |
| Native Linux/Windows capture | Native Windows compile passed previously; no physical endpoint qualification |
| Simulator | Actual openOMSI/OMSI telemetry, audible output and timing unverified |
| Export | Browser copies only; desktop export and direct game writes remain blocked |
| UI accessibility | Targeted keyboard and layout tests only, full contrast/assistive technology audit open |
| Global application CI | Reader/combined, AppContainer and packaged desktop gaps require separate verification |

## Sequence
1. R05.6A — preflight, cooperative comparison, cancellation (implemented, not yet approved).
2. R05.6B — controlled performance and memory measurements, cancellation/regression browser test and report budget audit.
3. R05.6C — physical capture and simulator evidence on approved local device (manual, not executed in CI).
4. R05.6D — security and packaging gates, documented residual limits, final readiness review.

No claim of certified accessibility, hardware support, authenticated telemetry, or production readiness. Do not weaken CSP to enable workers. Existing CLI remains synchronous; no change to operating-system controls. Cooperative rendering yields every four windows, but individual windows, JSON parse, CFG compile, timeline revalidation, final aggregation and browser file reads are not interruptible mid-operation. Test fixture results do not prove device responsiveness.

## R05.6B initial benchmark implementation

Dedicated comparison performance gate measures 2s/1 layer, 15s/32 layers, 60s/128 layers, and the latter with unavailable variables. Independent child processes, elapsed/CPU time, RSS before/after and process high-water, sampled RSS, cooperative span proxy and serialized report size. Exact coverage/row count and source hashes required; 32 MiB serialized report budget applies to these fixtures only, not a general proof for arbitrary CFG. No arbitrary hardware-dependent time pass criterion. Optimized unresolved-layer aggregation into one pass over declared rows instead of scanning every row for each unresolved layer. Browser cancellation test cancels on control mount and retries actual 60s fixture; does not prove mid-FFT cancellation latency. Core Linux R05.6A 540/540, F.5B browser Linux 5/5, corresponding Windows runs were still in progress at audit start. Measurements pending CI. Need inspect reports and set supported budgets before hardware gate.
