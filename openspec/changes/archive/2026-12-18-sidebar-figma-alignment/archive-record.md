# Archive Record — sidebar-figma-alignment

**Exceptional archive by explicit owner decision.** The project owner directly instructed archiving `sidebar-figma-alignment` on verified HEAD `94262b94af3b7b136e792d2a78cf0d299c763f00` (implementation revision `7f151aad4273f4d0c67cbc2cce8219856563fbfe`) despite three BLOCKED criteria (AC-001, AC-003 and AC-007). This is not a PASS; per AGENTS.md the verification status is recorded as it is. No merge, push or PR was performed.

## Verification status

**BLOCKED — 5 PASS / 0 FAIL / 3 BLOCKED**, on verified HEAD `94262b94af3b7b136e792d2a78cf0d299c763f00` (code `7f151aad4273f4d0c67cbc2cce8219856563fbfe`, approved plan `5fd336417c303930c13d64bbdc2aaeab2584bb56`, base `fc52c76670ed6d94d78cf76ad543fb7fdc88d247`).

- Independent verification report: [`/Users/artemkrasovskyi/.ao/data/artifacts/atmos-19/verification.md`](/Users/artemkrasovskyi/.ao/data/artifacts/atmos-19/verification.md); archived copy: [verification.md](verification.md). Independent captures and JSON measurements referenced by that report were also copied into `evidence/` (reviewer root captures and `round-01/` before/after files) alongside the implementer evidence.
- **VER-001 closed:** the collapsed pending sign-out state was visually indistinguishable from idle. It was fixed in `7f151aad4273f4d0c67cbc2cce8219856563fbfe` and re-verified on `94262b94af3b7b136e792d2a78cf0d299c763f00`; SFA-FE-AC-004 is **PASS**.
- Criterion results: **PASS** — SFA-FE-AC-002, AC-004, AC-005, AC-006, AC-008; **BLOCKED** — SFA-FE-AC-001, AC-003, AC-007; **FAIL** — none.
- Implementer evidence: [evidence/evidence-index.md](evidence/evidence-index.md), [evidence/round-01/README.md](evidence/round-01/README.md) and the reference/app/account/interaction/responsive captures in `evidence/`.

## Open items (not closed by archiving)

- **SFA-FE-AC-001 — BLOCKED.** Expanded/collapsed geometry, surface, rows, row rhythm, solid raster colours and separator were measured against the archived PNGs, but the full brand and palette comparison requires Figma Inspect or the approved sidebar parameter table. Read-only Figma MCP metadata requests returned the Starter-plan tool-call limit.
- **SFA-FE-AC-003 — BLOCKED.** Comparable icon silhouettes, spacing, separators and account fit were checked, but exact font family/weight/line height/letter spacing, source colour variables, icon geometry/strokes, and radius/divider tokens were not verified from Figma Inspect.
- **SFA-FE-AC-007 — BLOCKED.** Both reference PNGs, node IDs and SHA-256 checksums were verified and matched captures/measurements delivered, but mandatory Inspect values or the approved parameter table remain missing (SFA-DEC-001); the visual comparison cannot be claimed complete.
- **SFA-TASK-04 (`tasks.md` 3.1) remains unchecked.** The independent verification report verdict is BLOCKED, not complete/PASS; archiving does not close the task.
- Approved adaptations (compact two-link flow, omitted mockup-only groups, retained account surface, uncovered states treated as product/accessibility evidence) remain as recorded in the verification report; the pending sign-out spinner is a product/accessibility treatment for a state absent from the PNGs.
- Mapbox environment limitation: bare fixture E2E without `VITE_MAPBOX_ACCESS_TOKEN` has three Mapbox-only failures; configured fixture with the public placeholder token passes. Live Mapbox/Backend is outside this change.

## Archive actions

- Canonical spec synced: `openspec/specs/frontend-shell/spec.md` now includes FFE-SHELL-008, FFE-SHELL-009 and FFE-SHELL-010 from the change delta; existing FFE-SHELL-001–007 content is preserved.
- Change directory moved to `openspec/changes/archive/2026-12-18-sidebar-figma-alignment/`; `.openspec.yaml`, task statuses (1.1, 2.1, 2.2 checked; 3.1 unchecked), approval artifacts and all evidence are preserved.
- Archive checks after moving the change: `openspec validate --all --strict` — **PASS** (11 passed, 0 failed); `openspec list --json` — no active changes (`"changes": []`).
