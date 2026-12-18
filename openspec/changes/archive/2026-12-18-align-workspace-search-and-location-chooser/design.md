# Design

## Context

Audit baseline is local main `56fa7bcc63e46508cd67f08dd60dfefb5e133759`. The attachment is 3390 × 1716 raster pixels. A 1695 × 858 CSS px viewport at DPR 2 approximates it based on the search height and collapsed rail width. The attachment also underlines the modeled Solar source and city/date/timezone context. That line provides provenance and result identity under SAA-AC-001 and SAA-AC-003. This observation carries no requested copy change.

## Chromium audit

Playwright Chromium used the Vite fixture build, the repository’s Kyiv Weather fixture, a Lviv lookup response and local modeled data. Time was fixed to 18 December 2026 in Europe/Kyiv. Measurements use the rendered input and trailing content border boxes in CSS px. The attachment shows a roughly 100 raster px border-to-border gap, consistent with the 50 CSS px result at DPR 2. Its exact browser scaling and scrollbar configuration are unknown.

| Viewport | Coverage | Input x / y / w / h | Input right | Workspace right | Gap |
| --- | --- | --- | ---: | ---: | ---: |
| 1695 × 858 | All five routes, expanded and collapsed | 1261 / 24 / 368 / 40 | 1629 | 1679 | 50 |
| 1440 × 1000 | All five routes, expanded and collapsed | 1006 / 24 / 368 / 40 | 1374 | 1424 | 50 |
| 1024 × 900 | Solar, expanded | 688 / 16 / 320 / 40 | 1008 | 1008 | 0 |
| 820 × 1000 | Solar, expanded | 516 / 16 / 288 / 40 | 804 | 804 | 0 |
| 390 × 844 | Solar, top navigation | 16 / 230 / 358 / 40 | 374 | 374 | 0 |
| 320 × 640 | Solar, top navigation | 16 / 302 / 288 / 40 | 304 | 304 | 0 |

The workspace edge was sampled from Solar’s Date panel, AQ’s forecast panel, Climate and History’s control regions and Overview’s Widgets column. Document scroll width matched viewport width. Clicking Solar Location from a fresh page focused the header `Search city` input with `aria-expanded=false` and zero listboxes. Typing in the header produced a selectable result. Clicking Date opened seven options. Chromium reported `default` on Solar’s enabled Location, Date and forecast cards and on History and Climate period buttons. Rail links, rail toggle, result options and representative shared buttons showed `pointer`. The search field showed `text` and disabled Overview forecast cards showed `not-allowed`. The wider control inventory below includes source inspection. Live providers and map gestures were outside this fixture probe.

All seven baseline `layout-alignment.spec.ts` tests passed, including the old viewport-inset assertion and Solar’s focus shortcut. Replace those assertions in implementation to test the proposed behavior.

## Decisions

### D-01 — Use the workspace edge as the shared horizontal anchor

All five routes render `PageHeader` within their workspace gutters. At the desktop breakpoint, its `xl:pr-[50px]` shifts the search 50 px left of the content edge on top of the ordinary workspace gutter. Follow the rendered panel edge through scrollbar and rail changes by letting the header share its workspace width. Keep the desktop vertical offset, control height, width and existing responsive wrap rules.

The archived `2026-12-18-remove-demo-ui-align-layout/design.md` D-02 selected an approximately 64–66 px trailing viewport inset at 1440 CSS px, normalized from expanded Solar, AQ and Climate Figma raster frames. Its Solar target is approximately x 1008, y 26, w 366, h 42 with ±7 CSS px sampling tolerance. The archived raster checksum was verified locally. Its native geometry and collapsed analytics variants were unavailable, and Overview and Historical use visibly different reference anchors. The location of the small reference control to the right of search was visible but its function was unverified. The baseline implements the earlier intent and the old tests explicitly assert it. This proposal changes FFE-SHELL-011 on approval, keeping its cross-route consistency and content-spacing constraints. Expect the field to shift right by the current gap. Report this as a deliberate visual departure from the earlier target.

### D-02 — Compose a local chooser with the existing combobox

Only Solar has a Location chevron and focus shortcut. Historical and Climate use static Location cards, Air Quality presents city context in its header, and Overview presents it in Current Weather. Preserve those informational surfaces. Solar’s separate Date chevron already opens a date list and retains that action.

Replace the Solar focus shortcut with a named non-modal panel anchored to its Location button. Give the trigger its own expanded state and panel relationship. Render the shared `LocationSearch` in that panel using its existing labeling, debounce, current-query handling, result list, keyboard navigation and recovery. Supply a selection-complete hook for closing the panel and a contextual accessible name for distinguishing its input from the header field while both are rendered. Keep only transient popup and input state at the presentation layer, with a fresh chooser input on reopen. Shared query keys, lookup source, `selectCandidate`, the selection generation and `WeatherConfirmationProvider` remain the single path for city selection from either field. Let existing Weather and Solar notices and Retry actions own pending and error status after the chooser closes. This preserves confirmed city persistence, deduplication through navigation, and rejection of older Weather or dataset results.

Coordinate the two local disclosures so opening one closes the other. The chooser owns Escape while open, including focus on Clear or Retry and when the result list is open. Selection and Escape restore focus to Location, and Tab or outside interaction can continue to their destination without forced focus restoration. Handle clicks on the trigger, result and retry controls as internal interactions so pointer dismissal does not swallow them. Use the local control region and available viewport space for panel placement and constrain the list height. On narrow layouts, keep the panel immediately after and aligned to the full-width trigger, with in-flow placement where needed to keep it and adjacent controls usable. Exercise desktop scroll-container clipping, short viewports, and mobile touch and keyboard behavior. The header’s existing result dismissal and keyboard handling continue independently.

### D-03 — Apply cursor styling at actionable hit areas

Start with the existing Button and IconButton styles. Apply equivalent styling to explicit app links, raw activating controls, and the app-owned map marker. Include native disabled and guarded `aria-disabled` actions even when the latter remain focusable, such as an in-flight account submission or sign-out. Retain the existing activation guards. Scope styles to activation surfaces because inherited/global rules can turn editor text, display-only cards, inspection cells or map gestures into misleading hand cursors.

| Surface | Controls to verify |
| --- | --- |
| Shell and account | Rail links in both states including current route, rail toggle, sign-in and sign-up, signed-in sign-out and Retry, modal switch/close, submit, local profile action and password visibility |
| Shared search and recovery | Header and chooser inputs, Clear search, result options, in-search Retry, route and Weather Retry, return-to-Overview links |
| Overview | Map zoom/recenter, marker and details close, forecast day cards, hourly arrows, Weather refresh; preserve canvas grab/drag and passive widgets |
| Historical and Climate | Activating period presets; Climate heatmap cells inspect on hover/focus and have no click action. Preserve chart inspection and static filter labels |
| Air Quality and Solar | AQ recovery actions; Solar Location, Date and date options, forecast cards and recovery actions. Static AQ forecast entries and Solar timeline, Moon and plots keep their inspection/display cues |

Verification checks the cursor on text and icon children, enabled and selected actions, native-disabled controls, guarded busy controls, text entry, and passive surfaces. It also checks that focus, pressed/current state and drag behavior do not change.

## Risks / Trade-offs

- A shared viewport-coordinate assertion can pass while the search drifts from the visible panels. Capture both borders directly and test the difference on each route.
- Opening a second combobox instance can introduce conflicting IDs or dismissal behavior. Use unique instance relationships and verify keyboard and pointer operation with both mounted.
- Scroll containers can clip the chooser, especially with a long result list. Exercise the actual scroll owner and constrain or reflow the popup at narrow widths.

## Migration Plan

The proposed changes are frontend-only with no storage migration. Reverting them restores the former alignment and shortcut. Keep canonical specs untouched until the approved change is applied and verified.
