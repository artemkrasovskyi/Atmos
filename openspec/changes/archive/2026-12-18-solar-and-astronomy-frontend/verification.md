# Solar & Astronomy frontend — implementation verification record

- **Change:** `solar-and-astronomy-frontend` (OpenSpec apply workflow; no archive, no spec sync)
- **Approved planning base / checked-out baseline:** `a25d7055c6d5c834eb94e8704250d8caac60ea18`
- **Initial implementation commit:** `17d69cee6c75c54b1d1ea642e46b351eab40297a`
- **Iteration 1 fix commit (local only, branch `orchestrator/solar-astronomy-2/solar-and-astronomy-frontend`):** `021f96dd69deb9e180b9741151fad6e153f920c4`
- **Implementation/evidence model:** `deepseek-flash`
- **Independent reviewer:** `atmos-33` (GPT-6.2 Sol)
- **Scope:** frontend-only public `/solar-and-astronomy` workspace, synthetic deterministic seven-day source, all 10 AI tasks (checked in `tasks.md`), tests, rendered Chromium evidence. No backend, no shared final REST contract, no push, no PR, no merge, no OpenSpec archive.
- **Independent review verdict:** **PASS 22/22** at exact verified commit `021f96dd69deb9e180b9741151fad6e153f920c4` — independent GPT-6.2 Sol reviewer `atmos-33`, after fix iteration 1. Post-PASS OpenSpec sync and archive are confirmed under the post-PASS workflow.
- **Review history:** iteration 0 on exact `17d69cee6c75c54b1d1ea642e46b351eab40297a` FAILED (`atmos-33`: AC-016/017 shortened bucket interval coverage still complete with 20.34648 MJ/m²; REQ-009/DEC-006 Timeline shifted +62/+144/+154 px for partial/empty/error at 1440). Fix iteration 1 on exact `021f96dd69deb9e180b9741151fad6e153f920c4` resolved both findings with focused regressions and was re-verified PASS 22/22.

## Iteration 1 — fixes for reviewer `atmos-33` findings

### 1. AC-016/017 — actual bucket interval end/duration and complete-coverage validation

**Finding:** shortening a 22.9 W/m² bucket by 1800 s still reported `86400s` complete coverage and `20.34648 MJ/m²`.

**Fix (`prepare.ts`):**
- `validateBucketIntervals()` now parses every bucket's actual `start`/`end`, requires `end - start` to agree with declared `durationSeconds` (within `0.001 s` tolerance), requires positive in-bounds intervals inside the half-open city-local day, detects duplicate/missing/overlapping/out-of-canonical buckets, and requires the canonical hourly partition clipped at the real day end (so DST 23 h / 25 h and 23.5 h shortened final buckets remain valid).
- Complete radiation/UV/elevation coverage now requires validated geometry **and** valid values for every canonical bucket; gaps, overlaps, mismatches, out-of-bounds intervals, missing buckets or non-canonical intervals make the series and day `partial`/incomplete.
- Radiation energy uses actual validated bucket durations before display rounding and is returned only for complete coverage. UV daily max and elevation max/local peak time use the same completeness rule and remain `null`/unavailable for incomplete coverage.
- `coveredSeconds` is the union of actual metric-valid intervals (no double-counting on overlap, actual shortened interval counted as 1800 s, not assumed 3600 s).
- Charts render actual validated bucket widths/labels; shortened intervals appear at their real width with the resulting gap and cannot fabricate complete totals/maxima.

**Focused regression evidence:**
- `solar-model.test.ts` — “rejects shortened, overlapping, mismatched or missing bucket intervals from complete coverage”: 22.9 W/m² bucket shortened 3600→1800 s yields `radiation.complete=false`, `energyMJ=null`, `coveredSeconds=84600` (expected 86400), actual 1800 s bar with 1800 s gap, UV/elevation complete=false and maxima `null`, dataset partial. Also covers overlap, declared-duration mismatch, removed bucket, and out-of-bounds end. Confirms the old 20.34648 MJ/m² complete result can no longer occur.
- `solar-model.test.ts` DST assertions: Kyiv fall-back 25 h, spring-forward 23 h, and Lord Howe 23.5 h remain complete with duration-weighted energy using actual bucket durations (including the clipped 1800 s final bucket), complete UV/elevation maxima, and `coveredSeconds` matching actual elapsed coverage.
- Controlled fixture seam `bucketDurations` added to `fixture-source.ts` (e2e-build only).
- E2E “shortened bucket intervals keep actual widths and reject complete totals/maxima”: browser fixture shortens index 12 by 1800 s; panel attributes `data-complete=false`, `data-energy-mj=unavailable`, `data-uv-max=unavailable`, `data-elevation-max=unavailable`; 24 bars with index 12 `data-start-seconds=43200`, `data-end-seconds=45000`, duration 1800, rendered width ≈50% of a full hour, next bucket starts 46800 (1800 s gap); partial notice visible.

### 2. REQ-009/DEC-006 — reserved feedback geometry

**Finding:** Timeline shifted +62 / +144 / +154 px for partial / empty / error at 1440.

**Fix (`solar-page.tsx`, `moon-panel.tsx`):**
- Added a permanently reserved feedback region (`data-testid="saa-feedback"`) with fixed outer height `112px` below `lg` and `72px` at `lg+`, independent of whether notices exist. It holds the snapshot heading (or a fixed 18px placeholder during initial loading) and compact notices/errors/empty/partial/retained messages; when no snapshot heading exists and a notice is present, the notice uses the full reserved height. Notices/actions are compact (p-2 text-xs, 28px action buttons) and side-by-side at `lg` when multiple appear; overflow scroll protects extreme multi-notice combinations without changing outer geometry.
- Removed the snapshot heading from the results section and the skeleton's inner placeholder so loading and success share the same reserved feedback area + body structure.
- Fixed empty-state Moon panel height at 320px: mobile Moon disk is `size-20` (`sm:size-28`), event rows use compact gaps/icon sizes and single-line values so “Unavailable”/“Does not occur” do not wrap and change panel height.

**Focused regression evidence:**
- `loading skeleton and success share region bounds…` remains passing at 1440 expanded/collapsed, 1024, 820, 390, 320: controls, panels, 7 cards, 3 plot slots, timeline markers/track/ticks/summary, Moon disk all within 2 px, including the reserved feedback slot.
- New E2E “reserved feedback geometry keeps panel bounds stable across success, partial, empty and error”: compares location/date controls, reserved feedback slot, timeline, Moon, forecast and all three chart panels across success, partial, empty and error at **1440 expanded, 1440 collapsed, 1024 expanded, 1024 collapsed, 820, 390 and 320 px**; all bounds match within 2 px and error retries successfully. No page-level horizontal overflow in any state.
- Measured Timeline top y (`metrics-desktop.json` `stateGeometry`): 1440×1000 = **293** for success/partial/empty/error; 820×1180 = **349** for all four; 390×844 = **689** for all four; 320×640 = **745** for all four. Reserved feedback height is 72 px at 1440/1024 and 112 px at 820/390/320. Previously measured 1440 shifts (+62/+144/+154) are now **0 px**.

## Reference provenance, comparison and limits

- **Figma reference:** `https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-271` (Atmos · Light Map Focus, section 3:271 Solar desktop).
- **Approved raster fallback:** `/tmp/atmos-aq-figma.B7gUVq/reference.png` (2400 × 818 PNG), SHA-256 `fe01dcb316e7265ea447434270b8c6c8392ce9377fca28adc4fdbe609af0d1e9`.
- **Inspected crop:** export pixels x1955–2399, y434–799; copied as `reference-crop-section-3-271.png`, SHA-256 `26400a33f15882d6f5a6e8a3c28ff7087d1715fd73ddbe1a437d7a1711f0e474`.
- **Access limitation retained:** native editable Figma frame metadata/layers/tokens/states remain inaccessible under the Starter-plan connector limit (SAA-DEC-005). Comparison is against the approved raster fallback and existing Atmos references/tokens; **native Figma verification remains incomplete/unverified** and is not claimed.
- **Unverified reference details:** exact top-right icon role, open date dropdown, hover/focus and chart inspection visuals, distinct lunar forecast glyph, optional elevation peak/energy/UV max callouts, exact type/spacing tokens, and loading/error/empty/partial responsive visual variants.

### Visible adaptations and deviations vs the raster fallback

1. Uses the approved existing Atmos shell/sidebar/compact header/shared search/account area and existing panel/button primitives; the raster's small top-right icon is not reproduced as a nonfunctional control.
2. Adds persistent illustrative-data badge, active-city context, reserved feedback area with snapshot heading, and explicit demo footer. The reference attribution footer is replaced by wording that never implies live weather, real sunrise times or scientifically accurate astronomy.
3. Two near-equal Location/Date fields with leading icon and chevron; Location focuses/opens the same shared header search; bounded Date menu is an accessible popup (not visible open in Figma).
4. Timeline/Moon row is 60:40 with navy night, amber daylight, narrow golden-hour overlays, labels above markers, sparse local-hour ticks below, divider and four summary indicators; explicit absent/unavailable statuses and unknown-coverage hatching are added. Endpoint ticks show `24:00` or actual next-day first time with next-day semantics.
5. Moon card keeps disk beside phase/illumination/stacked rise–set; disk orientation mirrors for waning phases and matches supplied phase/illumination (hatched unavailable disk when illumination is missing).
6. Seven forecast cards keep amber selection outline/tint and solar glyphs; a distinct lunar forecast glyph is omitted (unconfirmed in raster per SAA-DEC-005).
7. Recharts Area/Bar charts inside existing panels: amber elevation area with dashed zero-horizon line and negative domain; stacked warm radiation bars and violet UV bars on the elapsed-time domain with actual bucket boundaries/widths. Title “Solar elevation” vs raster “Sun elevation”; subtitles include zone.
8. Optional headline callouts omitted visually because not reliably identifiable in the raster; metrics are prepared/tested and exposed via data attributes and screen-reader summaries without unlabeled partial maxima/energy totals.
9. Added compact accessible chart inspection readouts, per-panel no-data frames, reserved feedback messages and mobile-friendly Moon/feedback layouts for required states; not shown in the static raster.
10. Mobile/tablet navigation keeps five guest routes compact in two wrapped rows below `md` (desktop sidebar unchanged).
11. At 1440×1000 the desktop content region scrolls internally (footer y=1267); the section aspect is near-square like the reference. No page-level horizontal overflow at tested widths.

### Desktop region measurements (CSS px, 1440×1000, `metrics-desktop.json`)

| Region | Expanded sidebar (224 px) | Collapsed sidebar (80 px) |
| --- | --- | --- |
| Main content area | x224 y0 1216×1000 | x80 y0 1360×1000 |
| Location control | x240 y111 586×78 | x96 y111 658×78 |
| Date control | x838 y111 586×78 | x766 y111 658×78 |
| Reserved feedback area | x240 y205 1184×72 | x96 y205 1328×72 |
| Day & Night Timeline | x240 y293 701×259 | x96 y293 787×259 |
| Moon | x957 y293 467×259 | x899 y293 525×259 |
| 7-Day Solar Forecast | x240 y568 1184×194 | x96 y568 1328×194 |
| Solar elevation | x240 y778 613×473 | x96 y778 689×473 |
| Solar radiation | x869 y778 555×229 | x801 y778 623×229 |
| UV index | x869 y1022 555×229 | x801 y1022 623×229 |
| Footer | x240 y1267 1184×16 | x96 y1267 1328×16 |
| Document width / inner width | 1440 / 1440 | 1440 / 1440 |

Timeline:Moon width ratio = 701:467 and 787:525 (≈60:40). Feedback-then-panel geometry is identical across success/partial/empty/error at every tested width. At 820/390/320 top row and charts stack in source order; forecast wraps 3 columns at 820, 2 columns at 390/320, 4 at 1024, 7 at 1440.

## Acceptance criteria coverage (implementer evidence)

| AC | Status in implementer evidence | Evidence |
| --- | --- | --- |
| SAA-AC-001 | PASS | `solar-page.test.tsx`, `solar-view.test.tsx`, `standard-build.spec.ts`, E2E guest/saved entry: guest access, no sign-in/Weather/persistence, persistent illustrative labels, no provider/new API calls. |
| SAA-AC-002 | PASS | Composition E2E + refreshed captures 1440 expanded/collapsed, 1024/820/390/320; title/controls precede 60:40 timeline+Moon, 7 cards, elevation left of stacked radiation/UV, selected amber card. |
| SAA-AC-003 | PASS | View/E2E A→B pending/confirmed labels/date reconciliation, no speculative source for candidate, retained A labels and locked old controls until current data. |
| SAA-AC-004 | PASS | View/E2E Weather failure→Retry Weather vs Solar failure→Retry Solar scoped to current stage/key; retained labels preserved. |
| SAA-AC-005 | PASS | View/E2E A→B→C, A→B→A, navigation mid-request, obsolete Weather/Solar outcomes and superseded retry; latest intent wins. |
| SAA-AC-006 | PASS | Unit/E2E Date menu + forecast cards pointer/keyboard sync all panels, highlight both controls, no Apply/custom date input, no refetch. |
| SAA-AC-007 | PASS | View/E2E preserve in-window date / fallback new today / in-session return, reload local today, Overview forecast initialization and independent Historical period. |
| SAA-AC-008 | PASS | Fake-timer deadline/resume/multi-day/cancel view tests + E2E clock rollover one new key, expired fallback, eligible survival, no Weather refetch. |
| SAA-AC-009 | PASS | Time/model/E2E spring 23 h, fall 25 h repeated offsets, Lord Howe 23.5 h clipped final width, Santiago first valid boundary, endpoint ownership, browser/city mismatch. |
| SAA-AC-010 | PASS | Invalid-zone scoped error/no fallback/no source + E2E Apia skipped-date unavailable slot and recovery. |
| SAA-AC-011 | PASS | Model/page/E2E ordinary timeline geometry, markers/labels/positions, golden bands/ranges, daylight sum, sunshine bounds, non-12:00 solar noon. |
| SAA-AC-012 | PASS | Model/E2E continuous daylight/darkness no fabricated rise/set/golden hours, full/zero daylight, unavailable distinct from absent with known panels kept. |
| SAA-AC-013 | PASS | Moon disk path orientation/fraction, phase/illumination agreement, waxing/waning tests, independent absent/unavailable events. |
| SAA-AC-014 | PASS | Forecast reads same daily record, 7 ordered slots, availability matches selected-day timeline; empty/polar cards keep unavailable entries. |
| SAA-AC-015 | PASS | Elevation knots at apparent −0.833° below zero, peak at modeled noon, negative/positive domain, zero-horizon reference line, rendered hover/keyboard inspection and max metric. |
| SAA-AC-016 | PASS (iteration 1 fixed) | `solar-model.test.ts` focused 500×3600 + 250×1800 = 2.25 MJ/m², actual-duration energy, DST/fractional complete totals, UV unitless max; **new interval validation regression** rejects shortened 22.9 W/m² bucket (covered 84600/86400, energy null), overlap/mismatch/missing/out-of-bounds; E2E shortened-bucket width/gap/incomplete attributes; W/m² vs MJ/m² and unitless UV exposed clearly. |
| SAA-AC-017 | PASS (iteration 1 fixed) | Gaps null vs true zero, elevation curve breaks with in-gap knot removed, partial metrics null/unlabeled, independent series completeness, keyboard hover labels with offsets; **new** actual-interval coverage checks ensure incomplete geometry can never report complete energy/maxima. |
| SAA-AC-018 | PASS | Deterministic source/rolling overlap/same-name distinct IDs/no network; query key ID/zone/reference date, cache isolation, substitute source, retry same key, disabled polling/focus/reconnect/refetch; E2E same-name/reload/no provider calls. |
| SAA-AC-019 | PASS (iteration 1 fixed) | Loading↔success geometry comparisons still within 2 px across 1440 expanded/collapsed, 1024, 820, 390, 320; **new** responsive state geometry test verifies controls, reserved feedback slot and all panels identical across success/partial/empty/error at 1440 expanded/collapsed, 1024 expanded/collapsed, 820, 390, 320; 7 cards/3 plot placeholders, one loading status, aria-hidden skeletons, focus outlines, no overflow; refreshed captures. |
| SAA-AC-020 | PASS | Partial independent widgets/gaps, empty replaces old content meaningfully, actionable error with reachable Retry, invalid zone, locked superseded snapshot; compact feedback messages stay readable at narrow widths with fixed geometry. |
| SAA-AC-021 | PASS (implementer evidence; native Figma limited) | Full fixture suite 139 passed/14 opt-in skips; Solar suite 17 active journeys + capture run 18 passed/11 refreshed PNGs; standard build 8/8; gates below; provenance/checksum/measurements/adaptations/limits here and in `metrics-desktop.json`. Native editable-frame comparison remains unverified. |
| SAA-AC-022 | PASS | Shell/provider unit tests + E2E five-route navigation/shared selection/reload/current conditions/recenter/forecast init/sidebar/period retention, standard-build navigation. |
| FFE-SHELL-002 delta | PASS | Sidebar exposes five guest routes with `aria-current`, preserves SPA/session/sidebar preference, desktop rail unchanged, mobile compact wrap reachable without overflow. |

## Quality gates (iteration 1, on commit `021f96dd69deb9e180b9741151fad6e153f920c4`)

| Command | Result |
| --- | --- |
| `pnpm --filter @atmos/web lint` | PASS — clean |
| `pnpm --filter @atmos/web typecheck` | PASS — clean |
| `pnpm --filter @atmos/web test` | PASS — 32 files, **389 tests** (Solar 55: time 10, model 11, query 5, view 16, page 13; plus shell/provider additions) |
| `pnpm --filter @atmos/web build` | PASS — production Vite build; only pre-existing >500 kB chunk-size advisory |
| `pnpm --filter @atmos/web exec playwright test --reporter=line` (fixture mode) | PASS — **139 passed, 14 skipped**, 0 failed; includes 17 Solar active journeys + new shortened-bucket and responsive feedback-geometry regressions, plus existing Overview/Historical/Air Quality/Climate/Auth suites |
| `E2E_SOLAR_EVIDENCE_DIR=/tmp/atmos-solar-evidence-iter1 pnpm --filter @atmos/web exec playwright test solar-and-astronomy.spec.ts --reporter=line` | PASS — **18 passed** (17 journeys + capture), 11 refreshed PNG captures + updated metrics |
| `E2E_STANDARD=1 pnpm --filter @atmos/web exec playwright test --reporter=line` | PASS — **8/8** standard-build smoke; deterministic Solar route without fixture controls/callback; no `__atmosSolarFixture` in production assets |
| `openspec validate solar-and-astronomy-frontend --strict` | PASS — change valid |

## Gaps and outstanding items

- **Independent review:** completed — PASS 22/22 on exact `021f96dd69deb9e180b9741151fad6e153f920c4` (`atmos-33`, GPT-6.2 Sol), after FAIL on iteration 0 and focused fix iteration 1.
- **Native Figma fidelity remains incomplete under the approved raster fallback** (connector Starter-plan limit): native editable frame metadata/layers/tokens/states were not accessible; comparison used the approved section-export raster `/tmp/atmos-aq-figma.B7gUVq/reference.png` (SHA-256 `fe01dcb316e7265ea447434270b8c6c8392ce9377fca28adc4fdbe609af0d1e9`) and existing Atmos tokens. Optional visual callouts, lunar forecast glyph, top-right icon role, open menu styling and inspection styling remain unverified against editable Figma and are handled per approved fallback. Native-frame verification is not claimed.
- **Backend / real astronomy data remain out of scope:** deterministic frontend-local synthetic data only; no backend endpoint, provider request, cache/DB, shared Solar REST contract or scientifically accurate astronomy claims.
- Desktop viewport shows internal vertical scroll (footer/UV bottom below fold); narrow full-page captures verify complete reflow without page-level horizontal overflow. Live Mapbox tiles still require a real public token; fixture runs use the fixture-only placeholder style mock.

## Retained files in this artifact directory

- `complete-1440x1000-expanded.png`, `complete-1440x1000-collapsed.png`, `complete-1024x900-expanded.png`, `complete-820x1180.png`, `complete-390x844.png`, `complete-320x640.png`
- `state-loading-1440x1000.png`, `state-pending-retained-1440x1000.png`, `state-partial-1440x1000.png`, `state-empty-1440x1000.png`, `state-error-1440x1000.png`
- `metrics-desktop.json` — desktop region boxes plus success/partial/empty/error timeline/moon/forecast/elevation geometry at 1440×1000, 820×1180, 390×844, 320×640
- `reference-crop-section-3-271.png` — inspected raster crop (original export SHA-256 recorded above)
