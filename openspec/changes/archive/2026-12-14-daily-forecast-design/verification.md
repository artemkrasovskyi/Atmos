# VERIFY · Daily Forecast Design · 2026-12-11

**Status: FAIL.** One visual requirement remains unmet.

## Confirmed finding

### DAILY-DESIGN-001 · MAJOR · Misaligned temperatures in the Today card

- **Expected:** FW-FE-REQ-006 places high and low temperatures at consistent positions across cards. The [approved Figma row](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-825) uses aligned temperatures to support comparison.
- **Actual:** At 1440 × 1000, the Today card's high and low are at Y=840 and Y=878. Neighboring cards in the same row have high and low at Y=819 and Y=857. The Today badge adds 21 px to the card's content flow and offsets the icon and both temperatures.
- **Evidence:** [Desktop screenshot](evidence/desktop-initial.png) and [DOM measurements](evidence/interaction-checks.json).
- **Required fix:** Give status badges a consistent slot or place them where they do not shift the weather icon and temperatures. Keep Today and selection distinguishable. The conditional badge is in [DailyForecast](../../../../apps/web/src/features/weather/daily-forecast.tsx#L62).

## Passed

- One Daily Forecast sits below the map. Seven cards fit in a row at 1440 × 1000 with expanded and collapsed navigation. 820 × 1180 wraps to four and three cards, and 390 × 844 wraps to two per row, with no horizontal page overflow. [Collapsed](evidence/desktop-collapsed.png) · [Tablet](evidence/tablet-initial.png) · [Mobile](evidence/mobile-initial.png)
- Keyboard selection and mobile tapping updated Hourly Forecast to 12 December without another weather request. A manual refresh made one additional weather request, updated the daily high, and left the marker in place after manual map movement. [Interaction evidence](evidence/interaction-checks.json)
- At 1280 × 720, the central region reached its scroll limit while the right panel and document stayed in place. The desktop right column also contained its scroll. At both desktop sizes the collapsed sidebar measured 80 px and its icon centers stayed on X=39.5. [Scroll screenshot](evidence/compact-center-bottom.png)
- All 167 web tests passed. Web build, including TypeScript checking, and strict OpenSpec validation passed.

## Evidence scope

Playwright 1.61.0, Chromium, local Overview, the [saved Kyiv fixtures and desktop reference frames](../2026-12-11-interactive-map/verification.md), and a fixed clock at `2026-12-11T10:30:00Z` were used. Mapbox loaded in the browser. City switch and failed refresh coverage came from the frontend integration tests. The browser verification task remains open for the visual fix.

## REVERIFY · Daily card alignment · 2026-12-11

**Status: PASS.** DAILY-DESIGN-001 is resolved. At 1440 × 1000 all seven cards placed their high and low at the same Y coordinates (841 and 879 px). Alignment held with either sidebar state, after selecting a different day, and with the high unavailable for today. At 390 × 844, temperatures aligned within each row. Keyboard and touch selection updated Hourly Forecast without another weather request. [Expanded desktop](evidence/reverify/desktop.png) · [Collapsed sidebar with another day selected](evidence/reverify/desktop-other-day.png) · [Missing high](evidence/reverify/desktop-missing.png) · [Mobile](evidence/reverify/mobile.png) · [Browser measurements](evidence/reverify/alignment.json)

The repeated web suite passed all 168 tests. The production build and its TypeScript check passed. Strict OpenSpec validation passed.

## REVERIFY · Current Overview · 2026-12-14

**Status: FAIL.** The previous Today alignment fix remains in place. This run found a new overflow in Daily Forecast and a separate Hourly Forecast regression in the current Overview.

- **DAILY-DESIGN-002 · MAJOR — Adjacent cards overlap when precipitation is unavailable.** At 1440 × 1000 with expanded navigation, a card is 106 px wide and `Chance: Unavailable` is about 115 px wide. With the 8 px inter-card gap, adjacent labels run together. The collapsed desktop, 820 px tablet and 320 px mobile layouts fit this fixture. Reproduced by setting daily precipitation probability and amount to null for all seven days. Allow the label to reflow within a readable card while retaining alignment and all seven desktop cards. [Screenshot](evidence/reverify-2026-12-14/desktop-missing.png) · [DOM measurements](evidence/reverify-2026-12-14/missing-measurements.json) · [DailyForecast](../../../../apps/web/src/features/weather/daily-forecast.tsx#L79)
- **Integration regression — Hourly Forecast has lost the temperature chart required by FW-FE-REQ-003.** After selecting 12 December, the hourly date and rows update and the browser still has only one Weather request, but the widget renders only the rows and pagination. This is an existing hourly requirement, independent of where Daily Forecast is placed. [Screenshot](evidence/reverify-2026-12-14/desktop-selected.png) · [HourlyForecast](../../../../apps/web/src/features/weather/hourly-forecast.tsx#L48) · [Weather frontend spec](../../../specs/weather-frontend/spec.md)

Seven cards appear under the map in one row at 1440 × 1000 with both sidebar states. The cards reflow at 820 × 1180 and 390 × 844 without horizontal page overflow in the standard fixture. Keyboard and touch selection remain available. Desktop sidebar icons remain aligned, and wheel input in the panels leaves the desktop document at scroll position zero. [Layout measurements](evidence/reverify-2026-12-14/measurements.json)

All 170 web tests passed. Web production build and type checking passed, with the existing bundle size warning. Strict OpenSpec validation passed. The visual verification task remains open.

## Archive · 2026-12-14

Archived at the project owner’s request. The latest VERIFY result remains FAIL and task 3.2 remains open. The daily precipitation overflow and the separate Hourly Forecast chart regression remain recorded above.
