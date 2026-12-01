# R05.6C.1 — Physical capture qualification runbook

Status: NOT EXECUTED on physical devices. CI tests use generated PCM only.
Use Node 22+, from react-prototype. No administrative privileges needed by Node capture scripts. Review the code and choose an output explicitly. Close other audio apps; capture may include private output. Keep recordings local. Never use a microphone source. Do not overwrite existing files. Do not raise playback volume to pass a numerical check.

## 1. Generate reference WAV (no playback)
```sh
node scripts/openomsi-tone-qualification.mjs --generate --output reference-tone.wav
```

A quiet 15s stereo reference: left 750 Hz, right 1500 Hz, amplitude 0.125, 100ms edge fades. Set listening volume comfortably low. Manually start playback in a trusted player on the chosen output. Start 5s capture after playback begins and before it ends. Do not loop if other audio is present.

## 2. Linux (CachyOS/PipeWire with PulseAudio compatibility)
```sh
node scripts/openomsi-monitor-capture.mjs --list
node scripts/openomsi-monitor-capture.mjs --capture-monitor --sink EXACT_SINK --seconds 5 --output linux-tone.wav > linux-tone.json
node scripts/openomsi-tone-qualification.mjs --review --wav linux-tone.wav --manifest linux-tone.json
```

Use new filenames each time, including JSON redirections. Replace EXACT_SINK with the actual enumerated sink name. Exit status 0 = consistency of selected bytes; 3 = valid but inconsistent; 2 = refused. Never interpret a missing monitor as silence.

## 3. Windows
Build/review the x64 WASAPI helper according to WASAPI-DEVICE-QUALIFICATION.md. Use PowerShell 7 (UTF-8 redirection) and a trusted absolute path:
```powershell
node scripts/openomsi-wasapi-capture.mjs --list --helper 'C:\trusted\wasapi-loopback.exe'
node scripts/openomsi-wasapi-capture.mjs --capture --helper 'C:\trusted\wasapi-loopback.exe' --endpoint EXACT_TOKEN --seconds 5 --output windows-tone.wav > windows-tone.json
node scripts/openomsi-tone-qualification.mjs --review --wav windows-tone.wav --manifest windows-tone.json
```

Replace helper path/token with reviewed actual values. Windows manifest lacks shared arrival timing; do not import it into coordinated Linux comparison as if synchronized.

## 4. What the offline checker proves
Hash/length, strict PCM16 stereo 48kHz, duration 5–10s, selected source declaration, matching dominant spectral bin within one FFT bin in at least 80% of windows on each channel with RMS >=0.001, no rail samples. No claim of calibrated loudness, THD, crosstalk, physical provenance or simulator origin. Generated fixture/replay can pass. A failed test warrants review; not necessarily a broken endpoint (routing/downmix/other sounds may differ). Record actual OS/version, endpoint type, chosen route, operator-observed playback/capture, audible channel identity and test outcome separately; no real device approval based on JSON alone.

## 5. Negative cases (manual)
Wrong sink/token; existing WAV; cancel before completion; idle output; disconnect selected output only when safe. Document actual return status and whether a file exists. Never invent a result or delete unrelated files. A cancelled or failed capture is not proof of silence. No fallback to another device.

## 6. Simulator (Linux coordinated session — separate gate)
Review and manually install the existing openOMSI telemetry plugin using the installed simulator's supported plugin directory. Add only exact numeric variable names from the chosen CFG (max16); review game API compatibility. Start simulator manually and select bus. With consent and unrelated apps closed, use a new recording:
```sh
node scripts/openomsi-capture-session.mjs --capture-monitor --sink EXACT_SINK --seconds 10 --output engine-idle.wav > engine-idle.json
```

Record idle and controlled acceleration separately with new filenames, preferably stationary in a safe simulation environment. Import WAV, JSON, matching CFG and exact BUS label in Sound Studio. Check coverage, missing variables, declared vs observed data, audio audibility. Arrival-clock alignment is approximate; no isolated-layer or causal proof. Windows standalone capture is not a coordinated session; combined Windows telemetry/audio capture remains pending.

Completion: actual operator records + captures + review + negative cases for each OS, plus separate actual simulator evidence. Do not mark this gate passed from generated tests.

## 7. Windows coordinated session (R05.6C.2, not physically tested)

With a newly built reviewed helper supporting --capture-stream-v1 and openOMSI plugin running manually, use `node scripts/openomsi-capture-session.mjs --capture-wasapi --helper ABSOLUTE_EXE --endpoint EXACT_TOKEN --seconds 10 --output NEW.wav` and save stdout JSON in a new file. The distinct session source `coordinated-wasapi-stream-and-udp` and capture source `explicit-wasapi-stream-loopback` are admitted by comparison only with versioned pipe-arrival timing. Old buffered WASAPI manifests remain ineligible. Pipe arrival is affected by buffering and scheduling; no hardware-clock synchronization or verified simulator origin. Hardware tests pending.
