# A01-R19 — Draft upstream technical question (not submitted)

Status: proposed external technical question, no qualification or independent review implied. Based on the R17 operator transcript in NEGRESCO-TOOLS-A00-UPSTREAM-RENDERER-REVIEW.md and existing A01 review handoff. No public issue submitted; do not include machine paths, PIDs, raw argv, project data or screenshots.

## Suggested title

Linux: supported renderer role and sandbox observations when /proc/PID/cmdline exposes a single argument

## Suggested report

Electron 45.5.0 / Chromium 156.0.8078.109, Linux x64 (CachyOS kernel 7.3.7-2, Hyprland/Wayland). A local minimal Electron application, launched directly without Playwright, reported a single NUL-separated command-line argument for the renderer PID selected by webContents.getOSProcessId(). app.getAppMetrics() reported a matching Tab; /proc status showed Seccomp 2 and NoNewPrivs 1. This was one operator observation, not independently attested. An earlier controlled stock/packaged/stock CI comparison reproduced a single-argument shape in all three samples. No insecure launch switches were intentionally supplied. We are not reporting a sandbox escape or claiming a vulnerability.

Minimal reproduction concept: create a BrowserWindow with sandbox:true, contextIsolation:true, nodeIntegration:false and webSecurity:true; load inert HTML; sample the associated renderer PID from the main process and count NUL-separated fields in /proc/PID/cmdline; compare the corresponding metric and status flags. Report categories only. Preserve all sandbox protections. A complete fresh upstream reproduction has not been run in this documentation step.

Questions:
1. Is a single-argument proc cmdline representation expected for this Electron/Chromium release on Linux after zygote fork?
2. Does the existing process-title initialization fix (Electron PR 50509) intentionally permit this representation?
3. Is there a supported, documented mechanism for external Linux diagnostics to distinguish the renderer role and evaluate OS sandbox state, with process identity continuity, without treating mutable process titles as immutable argv or relying solely on runtime self-report?
4. If no such supported mechanism exists, what limitations should an external diagnostic explicitly report?

References:
- Linux manual: https://man7.org/linux/man-pages/man5/proc_pid_cmdline.5.html (argv memory can change).
- Electron ProcessMetric: https://www.electronjs.org/docs/latest/api/structures/process-metric (sandboxed field documented for macOS/Windows).
- Chromium title API: https://chromium.googlesource.com/chromium/src/+/main/base/process/set_process_title.h (startup and zygote fork).
- Historical fix: https://github.com/electron/electron/pull/50509 (prior review confirms inclusion in pinned source).
The current Chromium main-branch reference is not evidence of exact pinned binary behavior. Exact pinned source URL was inaccessible in the current web lookup; existing historical review remains the pinned-source reference.

## Internal disposition

Do not accept single-argument cmdline as proof of original arguments or safe role. PID/birth identity and runtime metrics are supplementary, not a complete independent sandbox attestation. Retain the existing strict gate, A01 blocked status, independent review requirements and Ubuntu 24.04 native requirement. No additional identical host tests, no code change, no new CI run, no release. This draft is ready for human review before external submission; no upstream response is claimed.
