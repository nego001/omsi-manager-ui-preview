# Negresco Sound Studio Pro — professional multi-game roadmap
Owner direction: expand beyond OMSI/openOMSI into a professional game-audio production tool. Keep current qualification gates open. This is a scope and architecture decision, not a claim of implemented compatibility.

## Architecture
- Independent audio engine: PCM/editing, non-destructive timeline, waveform/spectral analysis, multitrack mixer, buses, routing, gain/pan, automation, effects and export; resource budgets and reproducible processing.
- Project abstraction: neutral assets, references, tracks, events, parameters and metadata. Preserve originals, reversible changes, explicit export and project snapshots; no forced game-specific representation.
- Adapter capability registry: discover/import/export/telemetry/live audition each separately verified. Unsupported features reported honestly. No blanket "works with every game".
- Existing OMSI/openOMSI adapter remains first supported development target. Candidates to evaluate individually: ETS2/ATS, BeamNG.drive, other games via user-owned WAV/OGG/FLAC and documented modding APIs. Actual formats and engine integrations require investigation and permission. No bypass of encrypted/protected archives, DRM, anticheat or proprietary asset restrictions.
- Professional workflow: nondestructive cuts and fades, multitrack timeline, automation curves, mixer buses, EQ/dynamics, spectral repair, looping/crossfades, loudness/peak and metering, spatial audio, A/B monitoring, game event/parameter designer, batch conversion with preview, project/version management.
- Future advanced processing: higher quality resampling, convolution, realtime audio graph, low latency native audio and optional isolated plugin host after security review; no promises of VST/AU or specific commercial format support until verified.
- Three experience modes preserved: Simple goal workflows; Professional full editing; Engineering advanced evidence and game parameters. Local assistant remains rules first, evidence-aware; generative optional only after privacy/security evaluation.

## Delivery order
1. Complete R05.6 ongoing validation (physical and packaging gates not waived).
2. R06.1 neutral audio project schema, adapters/capabilities and generic import; migration of existing OMSI workflows without regressions.
3. R06.2 professional timeline, mixer/routing and automation; deterministic native/renderer contracts.
4. R06.3 advanced DSP and export formats with format/license review; benchmarks and cross-platform tests.
5. R06.4 game adapters individually qualified using official/documented modding surfaces and user-owned assets.
6. R06.5 full workflow, accessibility, reliability, real hardware and release review.

No automatic game writes, process injection or execution of imported scripts. Actual device qualification, signed packaging and AppContainer/ELF blockers remain open. Scope roadmap is not delivery schedule.

## Owner-approved intelligence expansion

Level 07 is the target: evidence-aware multimodal specialist coordination, supervised editing/experiments, project memory and optional generative conversation. Detailed progression and constraints: SOUND-STUDIO-INTELLIGENCE-LEVEL07.md. This is not a model integration or authority grant; existing R05.6 and R06 gates remain mandatory.
