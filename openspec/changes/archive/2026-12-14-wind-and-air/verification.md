# VERIFY · Wind & Air · 2026-12-14

**Status: FAIL.** Two reproduced Backend edge cases violate partial-failure requirements. The normal-flow browser checks pass, with a documented desktop layout difference from Figma.

## Findings

### WAA-VERIFY-001 · P2 · Invalid gust can reject the entire forecast

`wind_gusts_10m` is optional in the upstream schema, but a present nonnumeric value is rejected by Forecast parsing. Reproduced with a valid current provider response and the same response containing `wind_gusts_10m: "bad"`. The baseline parses and the altered response fails at that field before normalization. WAA-BE-REQ-001 requires a null gust with the remaining forecast retained. Isolate validation of this optional field before validating the whole forecast and cover that path. [Upstream forecast schema](../../../../apps/api/src/open-meteo/open-meteo-schemas.ts#L73)

### WAA-VERIFY-002 · P2 · Malformed AQI timestamps can fail Weather

The optional AQI provider schema accepts a finite timestamp outside the supported date range. With `time: 9e12` and valid `us_aqi: 28`, upstream validation succeeds, then `normalizeAirQuality` throws `RangeError` during ISO conversion. This happens outside the provider fallback and fails the full response. Validate both normalized time and AQI as a complete optional reading, and use null when that validation fails. [AQI schema](../../../../apps/api/src/open-meteo/open-meteo-schemas.ts#L161) · [Normalization](../../../../apps/api/src/weather/weather.helpers.ts#L22)

### WAA-VERIFY-003 · Visual · Desktop card differs from Figma

The [approved Figma card](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-1344) groups direction and gusts on one line, uses a secondary wind unit, and puts the AQI category on the right of the air-quality row. The browser card measures 320 × 311 px versus the 316 × 248 reference. It stacks wind metadata and emphasizes the AQI number beside the category. Attribution and the separate timestamp are required. Preserve them while bringing the placement and hierarchy closer to the reference. [Browser capture](evidence/desktop-card.png) · [Card component](../../../../apps/web/src/features/weather/wind-air-card.tsx#L29)

## Verified

- Chromium with Playwright and a fixed clock at `2026-12-11T10:30:00Z`. The right panel contains Current Weather, Wind & Air, then Hourly Forecast. Selection of another day made no request. Refresh made one additional Weather request, and the next city selection made one more and replaced the displayed wind and AQI. At the panel's bottom, the desktop document remained at scroll position zero.
- At 820 and 320 px the card fits its container. Long AQI categories wrap at 320 px, and absent measurements stay legible without page overflow. Browser scenarios used controlled Weather and city responses. [Tablet](evidence/tablet-card.png) · [Mobile](evidence/mobile-card.png) · [Partial data](evidence/partial-card.png) · [Measurements](evidence/measurements.json)
- Local HTTP for Kyiv returned 500 once and 200 on retry. The successful payload passed the shared schema and contained a gust of 18 km/h, 168 hourly entries, seven daily entries, and null AQI. A direct service call using local configuration also succeeded with the air-quality source disabled. A full live AQI reading was not verified.
- Passed 176 web tests, web build, API typecheck, eight focused Backend tests, three focused contract tests, and strict OpenSpec validation. The full Backend and contracts suites retain six and four failures respectively in existing tests.

## REVERIFY · Provider fallbacks and card layout · 2026-12-14

**Status: FAIL.** The malformed gust finding is closed and the desktop card order and hierarchy improved. AQI input that can be normalized but still fails the public schema remains a partial-failure defect.

- **WAA-VERIFY-001 — resolved.** Upstream forecast parsing accepts a malformed gust field and the Weather service returns a null gust with the existing current wind and forecast. The new provider and Weather service test passes.
- **WAA-VERIFY-002 — partially resolved, P2 remains.** A timestamp beyond the JavaScript Date range now produces null. A timestamp for year 10000 still normalizes into `+010000-01-01T00:00:00.000Z`, which the shared Zod datetime schema rejects. An AQI of `10^16` also survives normalization but fails shared integer validation. Both were reproduced using the upstream parser, normalizer, and public AQI schema. Because the service inserts the normalized value before parsing the full Weather response, either input can still fail valid weather. Validate the candidate against the shared AQI schema at the optional-data boundary and return null on failure. [Normalizer](../../../../apps/api/src/weather/weather.helpers.ts#L23) · [Final Weather validation](../../../../apps/api/src/weather/weather.service.ts#L56)
- **WAA-VERIFY-003 — layout improved.** At 1440 × 1000, direction and gusts are on one line, the AQI category is right aligned, and the wind value has greater emphasis than the AQI number. The card remains taller than the Figma reference (about 315 vs 248 px) and the additional timestamp and attribution remain readable. At 320 px the longer category wraps and the card fits. [Desktop](evidence/reverify/desktop-card.png) · [Mobile](evidence/reverify/mobile-card.png) · [Measurements](evidence/reverify/measurements.json)
- Chromium verified widget order, no fetch on date selection, one additional request during refresh, and current data updating when the active city changes. The desktop document stayed at scroll position zero at the widget panel's scroll boundary. The local completed HTTP call returned 200 with gusts at 18 km/h and null AQI. Browser cases with real-looking non-null AQI used intercepted fixtures.
- All 176 web tests, nine focused Backend tests, and three focused contract tests passed. API type checks, web build, and strict OpenSpec validation passed. The full Backend and contract suites were last run during the initial review.

## REVERIFY · AQI contract fallback · 2026-12-14

**Status: PASS for the reviewed Wind & Air scope.** WAA-VERIFY-002 is resolved. The upstream parser still accepts the malformed samples, but normalization now validates the complete candidate against the public AQI schema. Replayed an extended ISO year, an unsafe AQI integer, and a timestamp outside the Date range through upstream parsing, normalization, and full Weather response validation. Each case produced null AQI and preserved the seven daily entries.

- Chromium repeated the placement, date selection, refresh, confirmed city change, and desktop scroll containment checks. At 820 and 320 px the card fit the viewport. Long and unavailable categories remained readable. The approved desktop hierarchy is retained. The card is about 315 px high with the separate timestamp and attribution. [Desktop](evidence/reverify-02/desktop-card.png) · [Mobile](evidence/reverify-02/mobile-card.png) · [Measurements](evidence/reverify-02/measurements.json)
- Local Weather API returned HTTP 200 for Kyiv with gusts of 18.7 km/h, null AQI, and seven forecast days. A non-null live AQI response was not verified. Browser cases with AQI used controlled fixtures.
- Passed 176 web tests, nine focused Backend tests, three focused contract tests, API type checking, web build, and strict OpenSpec validation. The full Backend and contracts suites were not re-run in this pass.

## Archive · 2026-12-14

Archived at the project owner’s request. The completed browser verification was recorded as task 3.2. Live numeric AQI remains an unverified environment scenario, as recorded in REVERIFY.
