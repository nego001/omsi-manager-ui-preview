# Real Audio R01 — owner-approved strategy transition

Stop adding synthetic-only user-facing milestones as the primary delivery. Retain deterministic regression fixtures. First actual product path: explicitly selected local PCM16 WAV, bounded parser, segment gain DSP, original/processed Web Audio audition, stop/clear. Browser file chooser grants access only to selected file; no native path access, no IPC change, no network or game mutation. Max 32 MiB, mono/stereo 8–96 kHz, max 32768 frames per processed or auditioned segment. No arbitrary codec or whole-track processing yet. Actual human listening and packaged Windows/Linux qualification pending; CI test uses generated WAV through real file input. AppContainer failure remains a separate native gate.

Prioritize R02 whole-file bounded processing and safe new-file export; R03 waveform/transport, effects and multitrack; R04 real OMSI project imports under native consent and isolation, R05 physical QA. Continue SS09 performance only where it enables these deliveries. Expanded SS11–SS20: granular synthesis, neural restoration, source separation, spectral editor, real-time vehicle engine, 3D acoustics, isolated VST3/CLAP host, mastering, procedural synthesis, professional workspace. Dependencies/model licenses and security reviewed before integration. No claim of commercial parity.

## R02 — whole-file gain and browser derivative export

Whole selected PCM16 WAV (32 MiB source cap) processed with two passes: sample peak and global gain protection, then canonical PCM16 WAV encoding. Original untouched, rate/channels/frame count retained, ancillary chunks deliberately discarded. Download explicit user click in browser only; Electron will-download deny stays intact. No native export, physical QA, multi-effect full-track processing, worker scheduling or true-peak claim. Three Core tests plus one browser download/byte verification test; exact library inventory 27. R01 CI evidence remains pending until observed.

## R03.1 — waveform and transport

Exact bounded min/max envelope per channel, zoom 1–16 anchored at selection start, frame-aligned selection, entire source/whole derivative selected-range audition, bounded segment DSP, cursor from AudioContext time, stop/pause/resume by recreating buffer at frame cursor. No loop, scrubbing while playing, timeline editing, asynchronous worker or physical listening verification yet. Full selection audio buffer may require up to twice PCM payload in Float32; original 32 MiB cap remains. Three Core tests and one browser range interaction test (28 exact library tests). Existing desktop save guard unchanged.

## R03.2 — non-destructive range edits

Single edit per derivative from original selected bytes: trim, delete, silence, reverse, linear fade-in/out, polarity inversion with PCM16 negative rail saturation. Preserves frame pairing/rate, refuses empty output, leaves original untouched, displays separate waveform, audition and explicit browser-only download. No cumulative edits, undo stack, splice smoothing, ancillary metadata preservation, desktop save or loop optimization. Four Core tests and one browser byte-level export test; exact library coverage 29. CI pending.

## R03.3 — full-file effects rack

Real WAV gain, high-pass, one peaking EQ with adjustable Q, low-pass and stereo-linked compressor, plus configurable global sample-peak ceiling. Two independent causal passes through bounded scratch (4096 frames default), no full Float64 recording allocation. Existing segment preview shares settings, but its filter initial state and ceiling are selection-local and may differ from complete render. Fixed effect order; no true-peak limiter, live parameter automation, worker, plug-in or desktop export. Synchronous processing can temporarily block UI. Canonical WAV strips ancillary metadata. Three new core contracts and one browser interaction test; exact library count 30. Physical listening and CI pending.

## R03.4 — selected WAV spectral inspection

Real PCM original and full derivative aligned FFT/STFT, per-channel sample peak/RMS, dominant non-DC bin, 48 max-bin display bands. Static analysis first 8192 frames of selection, 256–2048 FFT; short selection refused, no padding. Optional cursor-following single FFT window during original/full-derivative playback sampled at approximately 8 Hz, not a live microphone or hardware-output meter; no accumulating scrolling history. Analysis is pre-monitor gain and synchronous bounded. Three Core and one browser static-analysis contract; exact library count 31. Actual playback-following behavior and physical listening still require qualification. No new desktop permissions.

## R03.5 — real multitrack mixer

Independent explicitly selected PCM16 tracks (max 8, 64 MiB combined, identical rate), sample-aligned nonnegative offsets, per-track gain, mono equal-power pan/stereo balance, mute/solo with mute precedence, master gain and global −1 dBFS sample ceiling. Two-pass mix without full floating-point accumulation arrays; output max 32 MiB. Silent/muted tracks still define session extent. Separate session from single-file workspace; stereo WAV audition and explicit browser-only export. No resampling, live mixing, loop automation, per-track effects, session persistence or physical QA yet. Synchronous render may temporarily block UI. Four Core tests and one browser byte-level contract; exact library count 32. Native download block unchanged.

## R03.6 — cumulative edit history

Bounded in-memory snapshots, 16 operations / 64 MiB retained derivative bytes excluding original and temporary allocations. First edit uses original selection, subsequent edits use independent current derivative range. Undo/redo restores exact snapshot bytes, editing after undo replaces redo branch only on success, invalid or oversized operations preserve history. Discard resets to original; browser export remains explicit. No persistent project, disk writes, arbitrary effects in history, or physical listening validation. Correct prior visual file-input locator ambiguity with explicit accessible names, not reduced test coverage. Three Core and one browser contract; exact library count 33.

## R03.7 — dedicated professional workspace

New Sound Studio navigation destination with summary and full/editor/multitrack views. Single persistent workspace instance shared with library compatibility entry; original, edits, rack and mix session remain mounted when navigating, playback stops when leaving both audio surfaces or switching tools. Hidden workspace does not imply disk persistence; memory retained until explicit clear, reload or unmount. Browser and desktop authority unchanged. One browser integration contract; exact library count 34. No new DSP algorithm, native export, real game folder access or physical QA. CI pending.

## R04.1 — explicitly selected real OMSI CFG

Read-only browser file chooser, max 1 MiB, explicit Windows-1252 or UTF-8, 16384 lines/4096 directives, inventory with original line numbers and raw text. Extract sound/loopsound declared WAV, preliminary numeric gain/pitch, flag unsafe relative path candidates and unknown or incomplete commands; other directives recognized but never evaluated. Free text following a directive is retained as extra lines, not claimed to be parsed comments. No dependency resolution, game path access, execution, editing or export. Three Core tests, one browser upload contract; exact library count 35. Real vehicle corpus and full compatibility not yet verified.

## R04.2 — selected-folder WAV dependency inspection

Browser directory picker, explicit root containing same named CFG and identical bytes; 4096 entries, 32 MiB per PCM16 WAV, 128 MiB aggregate requested reads. Exact relative paths only; case mismatch/collision, invalid/unsafe references, missing, unsupported WAV, budget and read failures reported without guessing. Matched duplicate references reuse metadata; audio buffers not retained. Unmatched WAV paths are not claimed unused globally. Read-only; no traversal or native path operations, no automatic playback or full simulator verification. Three Core contracts and one actual browser directory upload test; exact library count 36. CI pending.

## R04.3 — real loop RPM preview

Strict supported subset of verified local loopsound layers: same pitch variable, exact-rate PCM16, monotone volume curves of that variable, linear interpolation and proportional playback rate. Unknown commands, triggers, conditions and malformed curves refuse audition; 3D/direction/viewpoint ignored explicitly. Max four layers and 16 MiB selected audio; explicit preparation revalidates CFG and matched audio. Web Audio loop nodes update rate and normalized monitor gain while moving RPM; rate range 0.125–4, monitor sum ≤0.25. No game engine emulation, loop seam repair, script execution, CFG editing or physical listening validation. Three Core tests and one browser preparation/parameter contract; exact library count 37. CI pending.

## R04.4 — numeric configuration draft editor

Existing recognized numeric fields only: volume, declared sample rate, pitch reference, curve X/Y, existing condition values/relation codes. Bounded 512 patches, exact line targeting, validated numeric domain and strictly increasing curve X. Preserves decoded original line separators, untouched text and unknown directives; legacy text draft is not a byte-preserving encoded export. Original bytes remain unchanged. Draft separate from RPM audition; no new directives, variable edits, semantic condition execution, file export or game write. Three Core and one browser contract; exact library count 38. CI pending.

## R04.5 — manual vehicle event bench

Verified selected [sound]/[trigger] one-shots only; explicit typed variable inputs, conservative local AND condition policy (not claimed OMSI trigger precedence), blocked/unresolved layers prevent partial audition. No assumed event names; unknown directives block; spatial tags ignored. Separate prepare and explicit Web Audio one-shot playback, revalidated CFG and chosen WAV bytes, max four active layers/16 MiB, combined monitor gain ≤0.25. Shared stop with RPM/other audio modes. No scripts, automatic vehicle event scheduling, loopsound trigger playback, file writes or physical QA. Three Core and one browser preparation contract; exact library count 39. CI pending.

## R04.6 — controlled CFG copy export and recovery verification

Revalidates numeric draft and patches ASCII numeric tokens directly in original byte spans; retains BOM, original encoding, line separators and untouched bytes. Reparse candidate and compare complete decoded draft, line count and reference identity. Independent exact backup and candidate with SHA-256, explicit backup download request and user confirmation before candidate download. Verify reselected backup by original digest. Browser-only copies; no game installation writes, no automatic rollback, no assertion that download was saved or that candidate runs in OMSI. Desktop download gate unchanged. Three Core and one browser byte-level download contract; exact library count 40. Physical QA pending.

## R05.1 — operational audit, first hardening pass

At cab366a, Linux Core 381/381 and combined suite success; Windows Core 380/381 and combined 574/575, blocked by existing AppContainer loopback native isolation. R04.5 browser 39/39 each; R04.6 visual initially pending. Findings fixed: candidate download now requires successful reselected backup SHA-256, explicit consent and backup request; any new backup request, failed verification or changed draft resets the gate. RPM audition now blocks unverified global directives (same conservative policy as event bench). Draft cannot edit numeric child directives of malformed/unsafe layer. Repeated PCM references share decoded AudioBuffer within a playback invocation; separate gain and source nodes remain. Three added Core regressions; existing byte-level browser contract strengthened without reducing test counts. Remaining release blockers: native isolation, native export, measured performance and heap limits, physical audio, authentic vehicle corpus and openOMSI playback, persistence and automatic rollback. No production qualification claimed.

## R05.2 — reproducible performance qualification, first measurement pass

Dedicated Linux/Windows Node 22 workflow measures production rack (near 32 MiB stereo, five stages), mix (eight sources near 64 MiB combined, near 32 MiB output, overlapping pairs), FFT (32 analyses of 8192 frames, 2048-point windows), waveform (near 32 MiB). Each workload is isolated in its own child process; elapsed wall time, CPU time, memory snapshots and process peak RSS, source hashes and output invariants recorded. Peak RSS includes startup and fixture generation; snapshots are not peak heap measurements. No latency thresholds set without measured baselines. Local CLI `node react-prototype/scripts/local-audio-benchmark.mjs --wav /path/to/file.wav` processes only explicitly supplied WAV, does not write source or audio output, reports measurements and digest. Generated CI signals are stress fixtures, not actual vehicle recordings. Memoize rack chain and frequency response across playhead rerenders. One quick benchmark contract; browser responsiveness, Web Workers, physical playback and actual user-machine performance remain unqualified. Dedicated CI pending.

## R05.3A — isolated native WAV publication laboratory

R05.2 benchmark workflow passed Linux/Windows: rack 3330.8/3709.9 ms, mix 865.9/1053.9 ms, 32 FFT analyses 248.7/305.3 ms, waveform 61.1/73.1 ms. Rack scratch 65536 bytes. CI EPYC machines, not user hardware or UI responsiveness. R05.3A implements isolated Node filesystem publication of an explicit validated WAV copy: trusted lab root, unique directory, fixed filename, simulated selection callback restricted to that exact path, digest, exclusive create, fsync and readback identity/hash checks, consent revocation checks. Four contracts, dedicated Linux/Windows workflow. No arbitrary overwrite, no game folder access; failed nonempty lab directories intentionally retained, no unsafe cleanup. Path checks do not prove race-free containment against concurrent native filesystem manipulation. Existing M101 runtime boundary and Electron download/IPC policy unchanged; no actual native dialog or desktop export is enabled. R05.3B requires native identity/race qualification and explicit runtime admission; CFG backup/candidate protocol still pending.
