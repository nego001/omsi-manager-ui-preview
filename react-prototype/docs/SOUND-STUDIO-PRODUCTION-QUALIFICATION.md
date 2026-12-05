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

## R05.6B.1 — isolated FFT microbenchmark and scratch reuse

Baseline R05.6A Core 540/540 Linux, 539/540 Windows (historical AppContainer); F.5B browser 5/5 each. Full comparison benchmark run 46729908654 remained queued when reviewed. Separate local Node 22.16.0 microbenchmark copied the exact original and proposed spectrum functions, 480 stereo-window transforms on 60s generated PCM, five alternating measured rounds per implementation after equality check. Original ms: 152.380,132.787,175.430,130.669,125.520; optimized: 32.577,32.099,34.441,31.651,31.417. Medians 132.787 vs 32.099 ms (4.14x, 75.8% reduction); all reported peak-bin results exactly equal on that fixture. This is a kernel microbenchmark in assistant execution environment, not end-to-end, Windows or user-device data. Reuse private Hann window, bit reversal, per-stage twiddles and complex buffers per evidence iterator, clear imaginary array before each FFT, preserve arithmetic order, no global mutable buffer. Two Core regressions for frozen reference equivalence and concurrent isolation. New CI pending; do not set production budgets yet.

## R05.6B.2 — measured comparison results and metadata admission

Verified before run 46729908654 (372f6a4), after run 46730400583 (071a961), four workloads passed on both platforms. Node 22.23.5, 4 logical CPUs. Times in ms, before -> after, resolved light/medium/limit, unresolved limit:
- Linux AMD EPYC 7763: 69.014 -> 33.653; 110.773 -> 81.586; 415.027 -> 301.950; 356.780 -> 273.632. Resolved limit maxRSS KiB 132060 -> 124936, observed span 100.214 -> 90.781 ms; unresolved span 47.166 -> 55.536 ms (not all spans improved).
- Windows AMD EPYC 7763 -> Intel Xeon 6973P-C: 62.443 -> 48.415; 244.299 -> 241.549; 949.481 -> 844.688; 854.852 -> 759.748. Resolved limit maxRSS KiB 103164 -> 103048. Different CPU, no causal speedup claim.
- Both versions/OS serialized report sizes 6839, 362451, 5291941, 5754597 bytes. Not a byte equality proof; reference FFT contracts separately pass.
- Core run 46730400719 Linux 543/543, Windows 542/543, AppContainer only. Browser run 46730400668 6/6 both. Main React run 46730401017 Linux packaged ELF GUI failed, Windows portable passed; native WASAPI build passed; Reader and combined still failed.
- New browser preflight conservative 16 MiB UTF8 JSON envelope for repeated declared rows, estimated from compiled path, reasons, possible variables in both missing/invalid arrays, maximum numeric/status placeholders and window count. Reject before hash/DSP; no truncation; explicit message. This is not a heap cap or entire report-size guarantee. Three contracts added, pending CI. CLI behavior unchanged. Next R05.6C prepare and execute physical endpoint/simulator qualification when operator has approved local access; retain security blocks.

## R05.6C.1 — physical capture qualification preparation

R05.6B.2 comparison performance run 46738162130 and WASAPI compile run 46738162042 passed; Linux Core job 142967640599 succeeded, Windows still running at audit start. Added exclusive reference-tone WAV generation and offline consistency checker for explicitly selected Linux or WASAPI capture manifests, independent hash and PCM remeasurement, stereo frequency and digital rail checks, four Core tests. Real physical provenance remains false even for consistent evidence. Runbook covers manual operator playback, local capture, negative cases and Linux coordinated simulator session. Windows coordinated timing not implemented. No real device or simulator accessible in current environment; status NOT EXECUTED. Next R05.6C.2 hardware results only after local evidence or advance independent security review without waiving hardware gate.

## R05.6C.2 — Windows streamed coordinated capture

R05.6C.1 Core 550/550 Linux, 549/550 Windows (AppContainer only); four new contracts passed. Added versioned native PCM streaming while preserving legacy buffered capture. Node bounded collector validates header, exact bytes, successful process exit, cancellation and timing, and writes WAV only after full acquisition. Windows session distinguishes stream provenance and arrival estimate; browser and CLI admit paired versioned source only. Four new contracts with disposable child processes and generated fixtures; native compilation and physical endpoint/simulator qualification pending. No accurate clock sync claim. Owner expanded scope to professional multi-game production; see SOUND-STUDIO-PROFESSIONAL-MULTIGAME.md; existing gates not waived.

## AI07.01 independent intelligence track

C.2 Core run 46739548210: 554/554 Linux, 553/554 Windows; browser 46739548209: 6/6 each; WASAPI native 46739548077 and comparison performance 46739548138 passed. Real device qualification remains NOT EXECUTED. Owner approved AI Level07; new capability discovery only, no action execution, permission expansion, external provider or hardware attestation. Production gates unchanged. New Core CI pending.
