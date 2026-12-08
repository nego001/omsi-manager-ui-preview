# AGENTS.md — mandatory Negresco Tools development order

The repository owner explicitly approved the ordered recovery roadmap on 2026-12-02. This applies to all work in this repository, including ChatGPT, Codex and other contributors.

## Before editing
1. Read `react-prototype/docs/NEGRESCO-TOOLS-RECOVERY-AUDIT-20261202.md` and `react-prototype/docs/NEGRESCO-TOOLS-RECOVERY-STATE.json`.
2. Check the active stage and task. Continue that task when asked to continue. Do not infer permission to begin a different feature.
3. Verify the actual branch HEAD and latest CI/review evidence. Reconcile stale status before claiming closure.

## Mandatory order
- A00 — Auditoria e consolidação
- A01 — Finalização F1
- A02 — Segurança nativa
- A03 — Negresco Core
- A04 — Intelligent Reader
- A05 — Biblioteca inteligente
- A06 — Diagnóstico avançado
- A07 — Gestão transacional
- A08 — Sound Studio R05.6
- A09 — Sound Studio R06
- A10 — Demais Studios
- A11 — Inteligência artificial
- A12 — Ecossistema integrado
- A13 — Otimização final
- A14 — Distribuição

## Change control
- One active stage; complete its exit criteria before moving the pointer to the next stage. Preserve the order, unless the owner explicitly authorizes a documented change.
- An external blocker must be recorded with evidence and required operator action. Only independent prerequisite work is allowed while blocked, and it must not be represented as stage closure.
- Every delivery records commit, scope, actual tests, failures, external evidence and next action. Update the state file whenever the active task or status changes.
- No new AI feature stage, synthetic optimization detour or agent expansion before A11; existing qualification runs may be observed.
- Do not weaken sandbox, identity or access policies. No unauthorized merge, release, real game operations or branch deletion.
- Historical documents are retained; the recovery register controls sequencing, not a waiver of original requirements.
- A passing synthetic test does not certify real hardware, production functionality or release readiness.

The state file is an operational checkpoint, not a technical access-control enforcement mechanism.
