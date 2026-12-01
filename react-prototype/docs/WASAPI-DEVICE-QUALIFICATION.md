# Windows WASAPI — manual device qualification (R05.5E.2D.2)

Status: NOT EXECUTED. Requires a Windows desktop with a real active playback endpoint; hosted CI compiles and exercises non-device refusal paths only.

1. Build the native helper from reviewed source with MSVC/CMake in Release x64, or verify the trusted unsigned CI artifact before execution. From react-prototype use the absolute helper path.
2. Run `node scripts/openomsi-wasapi-capture.mjs --list --helper ABSOLUTE_EXE`. Verify each friendly label against Windows sound settings; duplicate labels must keep distinct tokens. No recording or device setting change should occur.
3. Choose the exact token of an isolated playback endpoint; close unrelated applications using it. Start a known locally generated tone or owned audio, then explicitly capture 5–10 seconds using `--capture --helper ABSOLUTE_EXE --endpoint TOKEN --seconds 5 --output NEW.wav`. Record the OS version, endpoint type, mix format, input tone frequency and playback settings separately.
4. Verify PCM16 stereo 48 kHz, exact 240000 frames for five seconds, file hash, plausible RMS, dominant frequency within FFT resolution and audible playback. Compare left/right channel behavior. A known tone is not proof of OMSI compatibility or source isolation.
5. Attempt nonexistent token, existing output, cancellation, unplugging during capture and an idle endpoint. Record refusals; do not treat an idle timeout as measured silence. No silent device fallback, original file overwrite or fabricated samples.
6. Repeat for actual OMSI/openOMSI, including engine idle, acceleration and braking, with consent for recording the selected output. Store recordings privately. Report measured audio separately from declared layer predictions; no claim of exact synchronization or isolated game output.

Gate: real device success and negative cases documented with OS/device context, hashes and evidence; native compilation, fixture analysis and actual simulator tests are three distinct results.

R05.6C.1 adds an offline stereo-reference consistency checker and Linux/Windows runbook in SOUND-STUDIO-PHYSICAL-QUALIFICATION.md. A passing generated fixture or WAV review alone never qualifies the physical endpoint. Actual device test remains NOT EXECUTED.
