# Design

## Context

The browser baseline is exactly `93903bcd3cd8890768d05213cb693dea7edcc06e`. Existing AQ, Climate, Solar, History and auth requirements mandate visible source or simulation markers. The deltas replace the affected full requirement blocks, including the shell’s account scenario. At an approved spec sync, align the descriptive Purpose paragraphs of those capabilities with the new requirements as well. OpenSpec does not apply a delta Purpose to an existing capability.

## Decisions

### D-01 — Use task and source context in place of demo branding

Remove standalone badges and redundant footer copy. Attach one unobtrusive qualifier to the context already needed to interpret the data, including when values from a previous city, period or date are retained. Proposed copy is “Modeled AQ outlook”, “Modeled climate comparison”, “Modeled solar and lunar values” and “Modeled history”. A qualifier must be available to assistive technology. Keep city, date, timezone, AQ scale, baseline, units, sample counts and data availability wherever they affect interpretation. Use neutral wording for loading, errors, empty and partial outcomes. Replace AQ “Current” and Climate “Observed mean” where they imply an observation. A value can refer to the selected hour, date or period without implying a provider timestamp or live measurement. Reserve real Weather provenance and recovery language for actual Weather.

For auth, describe a browser-local session before submission. Explain in registration that the action creates no online account. The Google-styled action needs a local profile label that makes the absence of a Google connection clear. Remove sidebar/mobile badges and titles, dialog demos and demo wording in storage errors. Use neutral display names for both existing identity IDs. Preserve the marker format and stored identifiers so reload continues to work. Review rendered identity emails and accessible output if exposed by consumers. Retain the isolated mock adapter, fixture hooks and internal source terminology. Update current auth documentation if it still describes removed UI copy.

| Surface | Inventory at the baseline | Implementation targets |
| --- | --- | --- |
| Air Quality | “Synthetic demo data” badge, synthetic error/empty/partial messages, “Current European AQI” heading and accessible name | `air-quality-page.tsx`, `current-aqi-card.tsx`, forecast, charts and tooltips |
| Climate | Badge, synthetic error/empty/partial messages, footer, heatmap “Observed mean” | `climate-page.tsx`, `heatmap.tsx`, chart/tooltips. Preserve the fixed 1991–2020 baseline summary |
| Solar | Badge, retained error with “Illustrative”, empty/partial notices, demo footer | `solar-page.tsx` and chart, timeline, Moon, forecast and control text. Keep absence and unavailable states distinct |
| Historical | Generic synthetic error, synthetic empty title and demo footer. Partial and retained paths carry coverage and identity | `analytics-page.tsx`, chart and metric text. Preserve missing-data and selected-range feedback |
| Account | Desktop “Demo”, mobile “Demo mode”, guest explanation, tooltip title, dialog explanation in both forms, storage error, rendered `Demo User` / `Google Demo` | `account-area.tsx`, `auth-dialog.tsx`, `identities.ts`. The marker IDs and fixture internals are not UI. The two synthetic emails also contain demo strings, even though the inspected sidebar renders names |
| Overview and route fallbacks | No feature demo copy found. The shared account area still renders there. Not Found and route-error content provide a return link and no search | Shared header work applies to Overview. Preserve existing fallback functionality |

Inspect visible text, titles, placeholder and accessible names, chart hover/keyboard readouts and portal content. Include pending, retained, stale selection, error/retry, empty, partial, initial load, both auth forms, guest and restored profile, auth failures and sign-out.

### D-02 — Measure the same search control and keep the compact desktop header

Use the actual input border box, with x/y relative to the viewport. Browser data comes from Playwright-bundled Chromium at DPR 1 with fonts ready, UTC time fixed to 2026-12-18 10:00, fixture weather for Kyiv where required and the existing local model sources. Vite E2E build served on loopback. Select sidebar state using the existing stored preference and measure at scroll origin. Production provider and Mapbox credentials were unnecessary. Overview used its map fallback, so compare only shell and panel geometry there.

Read-only Figma session creation succeeded, then metadata for [section 3:271](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-271) hit the Starter limit. Fallback is `/tmp/atmos-aq-figma.B7gUVq/reference.png`, 2400 × 818, SHA-256 `fe01dcb316e7265ea447434270b8c6c8392ce9377fca28adc4fdbe609af0d1e9`. Estimate from visible exterior edges using each approximately 444–445 raster px wide frame normalized to 1440 CSS px (about 3.24 CSS px/image px). Allow about ±7 CSS px for sampled edges and scaling. Lower frames imply roughly 1180–1184 px height, Historical uses the archived 1252 px reference, and Overview uses 1000 px. Native nodes, bounding boxes, token values, mobile frames, menu states and collapsed variants of the four analytics pages are unavailable.

| Frame | Raster-relative input x/y/w/h in image px, approximate | Normalized x/y/w/h, approximate CSS px | Chromium x/y/w/h, CSS px | Chromium minus reference, approximate |
| --- | --- | --- | --- | --- |
| Solar expanded | 311 / 8 / 113 / 13 | 1008 / 26 / 366 / 42 | 1056 / 16 / 368 / 36 | +48 / −10 / +2 / −6 |
| AQ expanded | 310 / 8 / 113 / 13 | 1005 / 26 / 366 / 42 | 1056 / 16 / 368 / 36 | +51 / −10 / +2 / −6 |
| Climate expanded | 310 / 8 / 113 / 13 | 1005 / 26 / 366 / 42 | 1056 / 16 / 368 / 36 | +51 / −10 / +2 / −6 |
| Historical expanded | 294 / 7 / 114 / 13 | 953 / 23 / 370 / 42 | 1056 / 16 / 368 / 36 | +103 / −7 / −2 / −6 |
| Overview expanded | 294 / 7 / 114 / 13 | 953 / 23 / 370 / 42 | 1056 / 16 / 368 / 36 | +103 / −7 / −2 / −6 |
| Overview collapsed | 251 / 7 / 114 / 13 | 812 / 23 / 369 / 42 | 1056 / 16 / 368 / 36 | +244 / −7 / −1 / −6 |

Browser input geometry at 1440 × 1000 is also identical across all routes and both sidebar states. Solar has the same bounds at 1440 × 1184 in both states. Other analytics comparisons at their reference heights use the expanded state.

| Chromium viewport and sidebar | Input x/y/w/h across the five workspaces in CSS px |
| --- | --- |
| 1024 × 900, either state | 640 / 16 / 368 / 36 |
| 820 × 1180, expanded | 516 / 16 / 288 / 36, AQ y = 68 after wrapping |
| 390 × 844, top navigation | 16 / 254.5 / 358 / 36 |
| 320 × 640, top navigation | 16 / 310.5 / 288 / 36, AQ and Historical y = 294.5 |

Document scroll width equaled viewport width throughout the matrix. The selected 1440 px target is approximately x 1006, y 24, w 368, h 40–42, using a shared trailing inset of about 64–66 px. This prioritizes the latest Solar and neighboring AQ and Climate frames. Older Overview and History frames use different right offsets, and the Overview collapsed screenshot has a different relative anchor. Record that deliberate difference from a shared anchor. The small control at right in the PNG is visually identifiable, but its role and behavior are unverified. Use an inset and existing shell actions without adding an inert icon. At 1024 and below, shrink the inset and field as necessary to retain usable text, focus, dropdown and full-width wrapping on phones. At tablet widths, eliminate the avoidable AQ-only wrap when title and search can fit. Reuse the existing search control and handlers, including Solar’s focus ref, rather than copying them.

### D-03 — Tune major gaps from edges of adjacent blocks

Spacing is the difference from one border-box end to its neighbor’s start. Raster ranges below are approximate desktop CSS px under the same normalization. Report coverage of visible blocks only.

| Route | Expanded Chromium baseline | Reference and differences | Proposed target |
| --- | --- | --- | --- |
| Solar | Header ends y94.5, controls y110.5–188.5, Timeline starts y292.5. Controls gap 12 horizontal. Timeline/Moon, next forecast, plot row and stacked right plots all have 16 px gaps. Timeline/Moon widths 700.8/467.2; elevation/right stack 613.2/554.8. | Controls y≈104, Timeline y≈191. Controls→Timeline ≈16–19 vs 104 (+85–88). Other row gaps ≈16–19 vs 16. Chart row roughly equal columns. | Remove duplicate badge/context lines and empty reserve. Keep 12–16 px ordinary gaps and 16 px panel rhythm. Use one compact context line integrated with the existing controls/results heading and target a normal controls→Timeline distance of 16–40 px, with Timeline around y190–220 at desktop. Use near equal chart columns if labels fit. |
| Air Quality | Top panels y110.5; current/forecast widths 525.6/642.4; 16 px row/major column gaps and 12 px tiles. Chart row y462.8. | Reference has controls above first panels; first panels y≈191. Current/forecast approximately 626/522, row and column gaps ≈16–19. Top row is reversed in emphasis compared with Chromium. | Keep 16 px row rhythm and 12–16 px tiles. Use roughly 55:45 current/forecast where titles and four forecast entries fit. Keep city and AQ scale context compact. Existing scope supplies one AQ scale and requires no new selector. |
| Climate | Controls→cards 16, card→card 16, bottom of seasonal cards→chart row 48 (includes convention text), inter-chart gaps 16 vertical/horizontal. | Controls→cards ≈16; cards→charts ≈16. Sections with functional explanatory copy take more space. | Keep 16 px grids and align the season convention with its heading/caption or context. Preserve coverage and baseline with an ordinary section gap rather than an empty footer. |
| History | Header→controls 16, controls→KPI 44 (includes context), KPI→charts 16 and inter-chart 16. | Controls→KPI ≈16, KPI→chart ≈19–23, chart row gaps ≈16–19. | Keep 16 px card and chart gaps, place modeled city/range context compactly with controls or results heading. Retain preset and resolution semantics. |
| Overview | Header→map/widget row 16; map→forecast, map→widget column and widget stack gaps 16. | Visible gaps ≈16–23. Reference composition of widgets differs from current requirements. | Keep current spacing and active-day/widget behavior. Scope the visual correction to the header/search. |

Solar’s feedback wrapper reserves 72 px desktop and 112 px narrower, producing a 104 px or 144 px controls→Timeline gap in the default matrix (desktop and phone/tablet respectively). At 820 the two controls stay in a row, while the timeline and plots stack. At 390 and 320 the controls stack 12 px apart and main panels stack 16 px apart in the complete data view. Explicit Solar fixtures at desktop placed Timeline y292.5 across loading, complete, partial, empty and error. At 390 the controlled run placed the skeleton at y673 and measured Timeline at y689 immediately after each fixture settled. Recheck after layout settles and verify that context and notices account for any change. Preserve matching grid shapes, dedicated city/date context and stable top geometry for loading/success with equivalent notices. Put exceptional notices in flow above the results with reachable Retry, rather than reserving enough height for every possible notification in every state.

## Risks / Trade-offs

- Removed demo branding could imply observations, verified astronomy events or genuine accounts. Apply D-01 to chart inspection, forms, identities and retained results as well as page headings.
- Tight spacing could hide errors or break responsive layouts. Exercise long city labels, rail states, actual search lists and state combinations in Chromium.
- Section raster supports composition and approximate offsets. Keep the documented tolerance and deviations. If native metadata becomes available, verify against it before treating numeric values as Figma dimensions.

## Migration Plan

Apply after proposal approval. Keep local session and Weather persistence compatible. A rollback reverts the frontend presentation change without storage migration. During approved spec sync, update the affected descriptive Purpose text, keeping backend specs out of scope.
