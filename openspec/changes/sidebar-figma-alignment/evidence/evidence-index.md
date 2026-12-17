# SFA-TASK-03 — Criterion-indexed evidence record

**Status:** Implementer evidence for SFA-TASK-01–03. Independent verification (SFA-TASK-04) belongs to the Codex Reviewer and is not claimed here.

> **Round 1 update (VER-001 / SFA-FE-AC-004):** see [round-01/README.md](round-01/README.md) for the collapsed pending sign-out correction on implementation `7f151aad4273f4d0c67cbc2cce8219856563fbfe` and its captures. AC-001, AC-003 and AC-007 remain **BLOCKED** for unconfirmed Figma Inspect data.

- **Implementation revision:** `f87091fa0d7b804e7751ca3c5fb03e4f630ea864` (implementation, tests and task status). Evidence files are added afterwards in an evidence-only commit; no code changes follow the implementation revision.
- **Branch and base:** `orchestrator/sidebar-figma-tasks/root`, plan `5fd336417c303930c13d64bbdc2aaeab2584bb56`, base `fc52c76670ed6d94d78cf76ad543fb7fdc88d247`.
- **Captured:** 2026-12-17 15:52:15 EET (13:52:15 UTC).
- **Browser:** Chromium `145.0.7632.6` via Playwright `1.58.1`; viewport 1440 × 1000 CSS px, DPR 1; fonts loaded (`document.fonts.ready`) and transitions settled; no external requests recorded during capture.
- **Build:** fixture E2E build (`vite build --mode e2e`) with local fixture API and mocked Mapbox style. `VITE_MAPBOX_ACCESS_TOKEN=pk.evidence-placeholder` is a public placeholder baked only to enable the existing Mapbox fixture tests.
- **Raw data:** [measurements.json](measurements.json) contains reference and candidate geometry/styles, raster checks, interactions, responsive values and all account states.

## Reference provenance and gaps

| State | Node | Approved PNG | SHA-256 | Derived crop |
| --- | --- | --- | --- | --- |
| Expanded | `3:272` | `openspec/changes/archive/2026-12-11-interactive-map/evidence/design-verify-2026-12-11/figma-expanded.png` | `de769c6178b32aec7f345151dfc2567b69bd7417a1656589a4424778ad2cdb99` | [reference-expanded-sidebar.png](reference-expanded-sidebar.png) |
| Collapsed | `3:1385` | `…/figma-collapsed.png` | `7ca42a40795e76ab61d117bbd14b79db8cf36980e969c5a97cf794f5cde1cfd9` | [reference-collapsed-sidebar.png](reference-collapsed-sidebar.png) |

Read-only Figma Inspect was **not available**: the SFA-TASK-01 read-only MCP session hit the Starter-plan tool-call limit, and no Figma MCP server was exposed to this implementation session. Therefore these values remain **unverified** and are recorded as gaps, not as confirmed design tokens:

1. Exact font family, weight and line height for wordmark, route labels and account text.
2. Exact Figma variables behind raster colour samples, and exact text colours in the source design.
3. Icon stroke widths and exact icon geometry; corner-radius tokens.
4. Exact separator token/width (raster shows a 1 px run of `#324052`).
5. Absent states: Historical Analytics active, hover, keyboard focus, toggle and account states are not depicted in either PNG and use the shared accessible treatment.

## Per-element comparison

Reference values are raster observations from the pinned PNGs; candidate values are computed styles plus raster checks on the app sidebar crops.

| Property | Reference observation (1×) | Candidate (1440 × 1000, DPR 1) | Result |
| --- | --- | --- | --- |
| Expanded panel width | 224 px (edge at x = 224) | 224 px, height 1000 | PASS |
| Collapsed panel width | 80 px (edge at x = 80) | 80 px, height 1000 | PASS |
| Panel surface | `#151D29` | `rgb(21, 29, 41)` = `#151D29` | PASS |
| Expanded active row | x 16–207, y 138–179 → 192 × 42 | x 16–207, y 96–137 → 192 × 42 | PASS dimensions/inset/radius; **y adapted** (omitted mockup WORKSPACE spacing, SFA-DEC-002) |
| Collapsed active row | x 16–63, y 138–179 → 48 × 42, centre x 40 | x 16–63, y 132–173 → 48 × 42, centre x 40 | PASS dimensions/axis; **y offset 6 px** due to stacked always-visible toggle (reference has no toggle) |
| Row rhythm | Row pitch 50 px = 42 px row + 8 px gap | `gap: 8px`, rows 42 px → pitch 50 px | PASS |
| Row corner radius | Fill reaches row edge 9 px below top; ≈10 px radius estimate | `border-radius: 10px` | PASS raster estimate; exact token INCOMPLETE |
| Active fill | `#273547` | `#273547` | PASS |
| Active label | `#AED5EF` | `rgb(174, 213, 239)` = `#AED5EF` | PASS (raster sample) |
| Inactive label | `#96A5B6` | `rgb(150, 165, 182)` = `#96A5B6` | PASS (raster sample) |
| Icons | `#A6BDCF` | `rgb(166, 189, 207)` = `#A6BDCF` | PASS |
| Brand mark and wordmark | Mark bright bbox 29 × 26 at x 26–54; wordmark 88 wide at x 69–156, lowercase, `#A6BDCF` / `#EDF3F8` | Wind icon box 32 px at x 24–56 (centre 40); wordmark box 87.5 × 32 at x 68–155.5, `text-transform: lowercase`, 32 px / 600, colours `#A6BDCF` / `#EDF3F8` | PASS raster geometry/colour; exact font INCOMPLETE |
| Comparable icons | Grid mark and trend line, visible glyph 16 × 16 at x 32–47 | Lucide `LayoutGrid` / `ChartLine`, 20 px box at x 30–50, glyph centred on x 40 | PASS comparable silhouettes; exact strokes INCOMPLETE |
| Icon–label spacing | Icon visible end x 47, label starts x 63 | Icon box x 30–50, label box starts x 62 | PASS |
| Expanded account separator | y 895, x 24–199, width 176, `#324052` | Border-top x 24–200, width 176, `#324052`; raster run x 24–199 at y 867 (guest) | PASS horizontal span/colour; **y varies with shipped account state** (guest 867, authenticated 911, etc.) |
| Collapsed separator | None | `border-top-width: 0px`; no separator pixels | PASS |
| Collapsed axis | x = 40 | Links, idle icon, toggle and account controls all centre on x = 40 | PASS |
| Collapsed hit areas | Rows 16–63; rail 0–80 | Rows x 16–64; toggle and account buttons 36 × 36 at x 22–58 | PASS inside rail |
| Active during hover/focus | Not depicted | Active fill `#273547` and label `#AED5EF` remain during hover and focus | PASS product/accessibility evidence |
| Inactive hover/focus | Not depicted | Hover: `#EDF3F8` text + 60% `#273547`; focus: 2 px solid `#6AA5FF` outline, 2 px offset, visible on active/inactive | PASS product/accessibility evidence |
| Account content | Mockup avatar/name; shipped controls differ | Existing checking/guest/authenticated/error/sign-out content retained with sidebar palette, demo label and collapsed central axis | PASS approved adaptation |

Raster check on the captured app crops confirms the active fill bounds: expanded `x 16..207, y 96..137` (192 × 42) and collapsed `x 16..63, y 132..173` (48 × 42); collapsed has no separator pixels.

## Criterion results

| Requirement | AC | Result | Evidence |
| --- | --- | --- | --- |
| FFE-SHELL-008 | SFA-FE-AC-001 | **INCOMPLETE** — raster-observable geometry/palette PASS; Inspect-only typography/token provenance unavailable | `measurements.json` (`reference`, `candidate.overviewExpanded`, `rasterChecks`), `app-overview-expanded-sidebar.png`, `reference-expanded-sidebar.png` |
| FFE-SHELL-008 | SFA-FE-AC-002 | **PASS** (raster/product) | `measurements.json` (`overviewCollapsed`, `accountStates`, `responsive`), `app-overview-collapsed-sidebar.png`, `reference-collapsed-sidebar.png`; e2e sidebar test |
| FFE-SHELL-008 | SFA-FE-AC-003 | **INCOMPLETE** — applied raster-derived typography/icons/separators; exact font family/weight/line height, icon strokes and radius tokens not authenticated | per-element table, `measurements.json`; `reference-inventory.md` gaps |
| FFE-SHELL-009 | SFA-FE-AC-004 | **PASS** (product/accessibility evidence; reference states absent) | hover/focus captures (`app-overview-expanded-hover-*.png`, `-focus-*.png`, `app-overview-collapsed-focus-active.png`, `app-overview-collapsed-hover-tooltip.png`), `measurements.json.interactions`, `account-signout-pending-*.png`, sidebar e2e test |
| FFE-SHELL-009 | SFA-FE-AC-005 | **PASS** | `app-overview-*`, `app-analytics-*`, `app-tablet-820x1180-*`, `app-mobile-390x844-*`; `measurements.json.persistence` / `responsive`; `analytics.spec.ts` route/keyboard/SPA tests; sidebar e2e tests |
| FFE-SHELL-009 | SFA-FE-AC-006 | **PASS** | `account-*.png` (checking, guest, authenticated, lookup error, pending sign-out, sign-out failure expanded/collapsed), `measurements.json.accountStates`; existing `authentication.spec.ts` and `standard-build.spec.ts` |
| FFE-SHELL-010 | SFA-FE-AC-007 | **INCOMPLETE** — matched reference/candidate captures, checksums and measurements delivered; mandatory Inspect values remain missing (SFA-DEC-001) | this record, `measurements.json`, reference and app crops |
| FFE-SHELL-010 | SFA-FE-AC-008 | **PASS** (implementer evidence) | both routes/desktop states, hover/focus/current/disabled, toggle/reload, account captures, tablet/mobile captures, interaction checklist below, test results |

## Approved adaptations (not deviations)

- Mockup-only WORKSPACE label, favorites and their spacing/dividers are omitted; links use compact flow with reference row rhythm.
- Only Overview and Historical Analytics routes exist. The product label “Historical Analytics” is retained where the mockup reads “Analytics”.
- CloudSun/BarChart3 are replaced by comparable Lucide `Wind`, `LayoutGrid` and `ChartLine` icons.
- The working collapse toggle is not in the artwork: expanded header right, collapsed under the brand on axis x = 40.
- The shipped account area keeps its checking, guest, sign-in/up, authenticated, error/retry, pending sign-out, failure and demo label behaviour; its vertical position/section height follows real content, so the expanded separator y differs from the mockup's y 895. Collapsed rail has no separator.
- Uncovered interaction/account states use the shared accessible Button/IconButton/Tooltip/focus-ring treatment with sidebar-local palette overrides.

## Interaction checklist

| Check | Result | Evidence |
| --- | --- | --- |
| Current route semantics and styling | PASS — `aria-current="page"` on active link in both modes; active fill/label on both routes | `measurements.json`, sidebar e2e test, `app-analytics-*-sidebar.png` |
| Hover on active and inactive links | PASS — active retains fill/label; inactive changes text to `#EDF3F8` + 60% active backdrop | `app-*-hover-*.png`, `measurements.json.interactions` |
| Keyboard focus | PASS — `:focus-visible` 2 px solid `#6AA5FF` outline, 2 px offset on active and inactive links in both modes | `app-*-focus-*.png`, `measurements.json.interactions`, sidebar e2e test |
| Tooltips and accessible names | PASS — collapsed links keep sr-only names; tooltip “Overview” appears on hover | `app-overview-collapsed-hover-tooltip.png`, sidebar e2e test |
| Applicable disabled/pending affordance | PASS — pending sign-out changes label to “Signing out…” and keeps `aria-disabled="true"` in both layouts | `account-signout-pending-{expanded,collapsed}.png`, `measurements.json.accountStates` |
| Collapse toggle and persistence | PASS — toggle operable in both modes, collapse stored and restored after reload; active route preserved | sidebar e2e test, `measurements.json.persistence` |
| Navigation and SPA context | PASS — pointer/keyboard navigation across both routes without reload; shared city/context behavior preserved | existing `analytics.spec.ts`, sidebar e2e test |
| Account states and demo label | PASS — checking, guest, authenticated, lookup error/retry, pending sign-out, sign-out failure/retry rendered in expanded and collapsed layouts | `account-*.png`, existing `authentication.spec.ts` |
| Dialog dismiss and focus return | PASS — existing dialog focus-trap and focus-return tests pass | existing `authentication.spec.ts`, `standard-build.spec.ts` |
| Tablet/mobile bounds | PASS — 820 × 1180 and 390 × 844 show both routes without horizontal overflow; links and account visible | `app-tablet-*`, `app-mobile-*`, `measurements.json.responsive`, sidebar e2e test |

## Capture index

- **Reference crops:** `reference-expanded-sidebar.png`, `reference-collapsed-sidebar.png`.
- **App viewport:** `app-overview-expanded-1440x1000.png`, `app-overview-collapsed-1440x1000.png`, `app-analytics-expanded-1440x1000.png`, `app-analytics-collapsed-1440x1000.png`.
- **App sidebar crops:** `app-overview-expanded-sidebar.png`, `app-overview-collapsed-sidebar.png`, `app-analytics-expanded-sidebar.png`, `app-analytics-collapsed-sidebar.png`.
- **Interaction crops:** `app-overview-expanded-hover-inactive.png`, `app-overview-expanded-hover-active.png`, `app-overview-expanded-focus-inactive.png`, `app-overview-expanded-focus-active.png`, `app-overview-collapsed-focus-active.png`, `app-overview-collapsed-hover-active.png`, `app-overview-collapsed-hover-tooltip.png`, `app-analytics-expanded-hover-inactive.png`, `app-analytics-expanded-focus-inactive.png`.
- **Account states:** `account-authenticated-{expanded,collapsed}.png`, `account-checking-{expanded,collapsed}.png`, `account-lookup-error-{expanded,collapsed}.png`, `account-signout-pending-{expanded,collapsed}.png`, `account-signout-failure-{expanded,collapsed}.png`.
- **Responsive:** `app-tablet-820x1180-overview.png`, `app-tablet-820x1180-overview-collapsed.png`, `app-tablet-820x1180-analytics.png`, `app-mobile-390x844-overview.png`, `app-mobile-390x844-analytics.png`.
- **Data:** `measurements.json`; SFA-TASK-01 inventory: `reference-inventory.md`.

## Quality gates run on the implementation revision

| Gate | Result |
| --- | --- |
| `pnpm exec turbo run build typecheck lint test --filter=@atmos/web` | **PASS** — 5/5 tasks successful; `@atmos/web` 21 test files / 222 tests passed; build, typecheck and lint passed |
| Prettier check on touched files | **PASS** after formatting `app-shell.tsx` and `authentication.spec.ts` |
| `pnpm --filter @atmos/web e2e --reporter=list` | 62 passed, 6 skipped (existing opt-in visual captures), **3 Mapbox-environment failures only** (see below); all sidebar, navigation and account tests passed, including 2 new sidebar tests |
| `VITE_MAPBOX_ACCESS_TOKEN=pk.evidence-placeholder pnpm --filter @atmos/web e2e --reporter=list` (supplementary) | **PASS** — 65 passed, 6 skipped, 0 failed. Placeholder token enables the mocked Mapbox style; no external requests |
| `E2E_STANDARD=1 pnpm --filter @atmos/web e2e --reporter=list` | **PASS** — 8/8 passed |

**Mapbox-only failures without the optional token** (unrelated to sidebar work; the app reports “Map unavailable” because `VITE_MAPBOX_ACCESS_TOKEN` is absent):

- `e2e/analytics.spec.ts` — Overview map marker is the confirmed city and recentres after returning from analytics.
- `e2e/overview.spec.ts` — default Kyiv, search, select, reload, one shared refresh.
- `e2e/overview.spec.ts` — Mapbox failure stays local: weather and search keep working.

With the public placeholder token all three pass. Weather/Mapbox environment limitations are recorded separately from sidebar results.

New coverage added in `apps/web/e2e/authentication.spec.ts` under `sidebar Figma alignment (FFE-SHELL-008, 009)`: desktop expanded/collapsed geometry, palette, hover/focus/current states, collapsed axis and hit areas, tooltips/names, keyboard navigation + reload persistence; tablet/mobile sidebar bounds and overflow.

## Remaining limitations

- No Figma Inspect or 1× parameter table was obtainable; exact font family/weights/line heights, design-token values, icon strokes and radius tokens remain unconfirmed. Raster-sampled values are applied and marked as such.
- Uncovered reference states are verified as product/accessibility behaviour, not against artwork.
- Row start y and account separator y differ from the mockup because mockup-only groups are omitted and the shipped account content has functional priority.
- No push, PR, merge or OpenSpec archive was performed. SFA-TASK-04 remains for the independent Codex Reviewer.
