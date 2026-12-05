# AI07.03C — local model experiment (operator CLI only)

Status: implementation only, actual model inference NOT EXECUTED. No bundled model, dependency install, downloader, daemon launch, renderer IPC/CSP change or autonomous action. Candidate qwen2.5:1.5b (Q4_K_M, approximately 986 MB model artifact, Apache 2.0 per official listing; artifact size is not runtime RAM). Candidate selected for size and Portuguese support, not demonstrated accuracy or speed.

References reviewed 2026-12-01: https://ollama.com/library/qwen2.5:1.5b ; https://docs.ollama.com/api/generate ; https://docs.ollama.com/api/tags ; https://docs.ollama.com/faq .

## Manual setup (not executed by Sound Studio)
Install a reviewed Ollama version via its official instructions. Manually obtain the model after license and digest review; do not use cloud models. Run a trusted local-only daemon bound to 127.0.0.1:11434, with OLLAMA_NO_CLOUD=1 (restart, verify daemon logs). No automatic setup in our CLI. Verify local API /api/tags returns exact name and full SHA-256 manifest digest; record actual digest, engine version, OS, hardware and model license in operator notes. Verify the service is not a proxy and use OS egress restriction if offline assurance is needed. The client cannot attest daemon identity or egress. Do not supply secrets in questions.

From react-prototype (Node 22+):
```sh
node scripts/audio-local-model-evaluation.mjs --evaluate --digest FULL_SHA256 --approve-local-daemon
```
Only authored public questions are sent by this CLI, no project assets. Client uses fixed loopback HTTP GET /api/tags and POST /api/generate, no redirect, pull, shell, model creation or remote URL. The exact model tag and operator-supplied digest must appear in local inventory. Digest check is a preflight, not atomic model binding or proof against a malicious daemon. Structured output enum only, local rules construct the answer, no tool execution. Request CPU-only, two threads, 2048 context, 48 generated tokens, deterministic temperature/seed, unload after each request; daemon may ignore these options, no hard RAM or CPU enforcement. 60s absolute client request timeout, bounded response, cancel stops client request; server cancellation/unloading not guaranteed.

18 authored cases cover six read-only intents, ambiguity, action requests and unrelated queries. Compare with phrase-routing baseline, record per-case classification and elapsed client inference time, reported token/load durations. Stop on first refused transport/response; failures count against total. Test corpus is small and not independently held out; no broad accuracy claims. Run standalone then during normal simulation (separate trials) and observe actual process CPU/RSS, frame time and audio dropout; do not approve runtime profile without real observations. Keep benchmark reports private if desired.

CI contracts use disposable local HTTP fixture, not actual inference; no model downloads. Next AI07.03C.1 execute real model evaluation on operator-approved device or reviewed isolated inference environment, then decide whether to integrate it into UI. R05.6 hardware/security and R06 multigame remain open.

## AI07.03C.1 — instrumented local inference evaluation

Use the new wrapper from react-prototype with the same explicit reviewed daemon and digest:

```sh
node scripts/audio-local-model-resource-lab.mjs --evaluate --digest FULL_SHA256 --approve-local-daemon
```

Linux only: append `--observe-pid PID` up to four times for explicitly identified daemon/runner PIDs. No enumeration, privileged access, process launching or killing. Verify process identities yourself; the runner may start/stop or have children not observed. PID reuse/missing samples invalidate that PID's summary; raw CPU tick delta is not a percentage. Windows reports system and Node client metrics only. The wrapper samples OS-wide CPU counters (weighted busy/total deltas), OS-reported free memory (not available memory), client RSS/CPU, and optional Linux process RSS/ticks at one-second intervals. It records maximum sample gaps; sampled peaks are lower bounds, not continuous maxima. No resource caps or proof of model identity, inference or network isolation. Compare standalone and during ordinary simulation with separately observed frame time/audio dropouts; no automatic hardware or model approval. Actual model unavailable in current environment: no inference performed, do not interpret fixture tests as model accuracy. New contracts pending CI.
