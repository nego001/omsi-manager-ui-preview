# F4.09A.3 — Read-only WFP audit availability

A.2 revision 3a83f21c09913210cea2e513ee57ca9da37364b7, run 46326686007: 315/315 per OS, 630 total, no failures/skips/cancellations. Windows job 141546998779: all three fixture audit queries returned no-events (zero allowed, zero blocked); both positive connections passed, restricted worker watchdog after preconnect marker. No audit controls matched. Original combined/core remain failed; React in progress at inspection.

New read-only probe calls AuditQuerySystemPolicy for the single Filtering Platform Connection GUID and frees returned buffer with AuditFree. Strict known flags 1/2/3/4 interpreted as success/failure/both/disabled; zero and unexpected values are unknown, access denied and unavailable distinct. Query Security channel metadata only. Do not enable privileges, change policy, read unrelated event contents, or change firewall. Sample before and after existing A.2 fixture, reuse its validators and log the original observation and derived availability report. No duplicate network trial. Stable endpoint samples do not establish continuous stability, per-user effective policy or delivery; system policy is not per-user effective policy. No event means no correlated evidence, not proof of denial. Native ABI and access unverified pending CI. Ten new contracts per OS, 325 each / 650 expected. Original gates unchanged, no operational IPC or real mod reads. If evidence remains unavailable, document limitation and prioritize Linux independent qualification review rather than indefinite diagnostic additions.

Microsoft documentation:
https://learn.microsoft.com/en-us/windows/win32/api/ntsecapi/nf-ntsecapi-auditquerysystempolicy
https://learn.microsoft.com/en-us/windows/win32/api/ntsecapi/ns-ntsecapi-audit_policy_information
https://learn.microsoft.com/en-us/windows/win32/fwp/auditing-and-logging
