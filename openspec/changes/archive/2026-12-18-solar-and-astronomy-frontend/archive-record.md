# Archive Record — solar-and-astronomy-frontend

**Independent review PASS — 22/22 acceptance criteria in approved scope.**

Independent GPT-6.2 Sol reviewer `atmos-33` reported **PASS 22/22** on exact verified commit `021f96dd69deb9e180b9741151fad6e153f920c4` after fix iteration 1, atop the approved planning base `a25d7055c6d5c834eb94e8704250d8caac60ea18`.

## Review history and exact verdict

- **Iteration 0 (exact `17d69cee6c75c54b1d1ea642e46b351eab40297a`):** **FAIL** by independent GPT-6.2 Sol reviewer `atmos-33`:
  - AC-016/017: shortening a 22.9 W/m² bucket by 1800 s still reported `86400s` complete coverage and `20.34648 MJ/m²`.
  - REQ-009/DEC-006: feedback geometry not reserved; Timeline shifted +62/+144/+154 px for partial/empty/error at 1440.
- **Fix iteration 1 (exact `021f96dd69deb9e180b9741151fad6e153f920c4`, local commit `fix(web): validate solar bucket coverage and reserve feedback geometry`):**
  - Actual bucket interval end/duration, canonical hourly clipping, no gaps/overlaps/out-of-bounds/missing buckets validated for completeness; energy/UV maximum/elevation maximum follow complete validated coverage and DST semantics; shortened-bucket regression added in model and browser tests.
  - Reserved fixed feedback geometry (`72px` at `lg+`, `112px` narrower) across loading/success/partial/empty/error/retained states; Timeline top y identical across states at 1440 (293), 1024, 820 (349), 390 (689), 320 (745); loading-to-success geometry preserved; 320px Moon row wrapping fixed.
- **Independent re-verification:** **PASS 22/22** on exact `021f96dd69deb9e180b9741151fad6e153f920c4` by reviewer `atmos-33` (GPT-6.2 Sol). Post-PASS OpenSpec sync and archive confirmed under the post-PASS workflow (orchestrator `atmos-1`).

## Verification summary (exact `021f96dd69deb9e180b9741151fad6e153f920c4`)

- All 10 approved AI tasks implemented and checked; all 22 acceptance criteria (SAA-AC-001–022) covered, plus `frontend-shell` FFE-SHELL-002 delta (SAA-AC-022).
- Gates: `pnpm --filter @atmos/web lint` PASS; `typecheck` PASS; `test` PASS (32 files / 389 tests); `build` PASS; full fixture Playwright suite PASS (139 passed, 14 opt-in skips); Solar capture suite PASS (18 passed, 11 PNG captures); `E2E_STANDARD=1` standard-build smoke PASS (8/8); `openspec validate --all --strict` PASS (14 passed, 0 failed).
- Full evidence, AC matrix, reviewer history, geometry metrics and limitations: [verification.md](verification.md) and [evidence/README.md](evidence/README.md) with 11 PNG captures, `metrics-desktop.json`, and approved reference crop in `evidence/`.

## Design / verification limit (retained)

- **Native Figma fidelity remains incomplete under the approved raster fallback.** The editable Figma frame `3:271` metadata/geometry/tokens/states were unavailable under the Starter-plan connector limit (SAA-DEC-005). Verification used the approved raster fallback `/tmp/atmos-aq-figma.B7gUVq/reference.png` (2400 × 818; SHA-256 `fe01dcb316e7265ea447434270b8c6c8392ce9377fca28adc4fdbe609af0d1e9`), section crop x1955–2399/y434–799 (`evidence/reference-crop-section-3-271.png`, SHA-256 `26400a33f15882d6f5a6e8a3c28ff7087d1715fd73ddbe1a437d7a1711f0e474`), and existing Atmos tokens. Optional visual callouts, lunar forecast glyph, top-right icon role, dropdown and chart-inspection styling remain unverified against editable Figma and follow the approved fallback decisions. Native Figma frame verification is not claimed.
- **Backend scope:** frontend-local deterministic synthetic data only; no Solar & Astronomy backend, provider request, database/Redis, shared final Solar REST contract or scientifically accurate astronomy calculation exists or was verified.

## Archive actions

- Canonical specs synced:
  - Created `openspec/specs/solar-and-astronomy-frontend/spec.md` from the approved delta (`SAA-REQ-001–010`, `SAA-AC-001–022`).
  - Updated `openspec/specs/frontend-shell/spec.md` requirement `FFE-SHELL-002` to include Solar & Astronomy among the five guest routes and scenario `SAA-AC-022`; all other frontend-shell requirements (FFE-SHELL-001, 003–010) preserved.
- Change directory moved to `openspec/changes/archive/2026-12-18-solar-and-astronomy-frontend/`; `.openspec.yaml`, proposal, design, delta specs, all 10 checked tasks, verification record, archive record and evidence preserved.
- Post-archive validation: `openspec validate --all --strict` — **PASS (14 passed, 0 failed, 14 items)**; `openspec list --json` — **no active changes**.
- No production edits, push, PR or merge were performed by this archive step. Verified implementation commit remains `021f96dd69deb9e180b9741151fad6e153f920c4`.
