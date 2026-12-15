# Tasks

## 1. Contract and Backend

- [x] 1.1 **AI** Add optional gust and air-quality fields to the shared Weather schema and inferred types. Verify existing fixtures, null and zero values, coordinate-independent timestamps, and rejection of invalid Wind & Air values.
- [x] 1.2 **MANUAL** Extend the Forecast provider mapping with current gusts and integrate current US AQI in the existing Weather service. Verify the same city's coordinates, separate timestamps, bounded enrichment, controlled partial failure, and no change to the existing route. Configure the source on the Backend.
- [x] 1.3 **AI** Add focused Backend tests for valid enrichment, zero and missing gusts, a timed-out or invalid air-quality response, and the normal forecast error path. Verify that the established current, hourly, and daily payload is retained.

## 2. Wind & Air widget

- [x] 2.1 **AI** Add the card in the right panel and move the duplicate current wind rows into it. Verify placement, speed, meteorological direction and compass alignment, gusts, unavailable fields, and readability on a narrow viewport.
- [x] 2.2 **AI** Display labelled US AQI, independent time, and Open-Meteo/CAMS attribution. Verify category boundaries including zero and values above 500, textual equivalents, and weather remaining visible when AQI is unavailable.
- [x] 2.3 **AI** Integrate through the existing Weather result. Verify initial, pending, empty, and failed refresh states, that a forecast-day selection does not affect current values, and that each manual refresh makes one browser Weather request.

## 3. Verification

- [x] 3.1 **AI** Run the focused and full affected test suites, TypeScript checks, web build, and strict OpenSpec validation. Record results and distinguish existing failures from regressions.
- [x] 3.2 **AI** Compare desktop Playwright captures against the Wind & Air reference and check narrow reflow. Use reproducible full and partial weather fixtures and verify scroll containment, category readability, and city switch behavior. Record observations in VERIFY.

## Workflow follow-up

- Obtain owner approval of the draft Weather response extension and the proposed AQI source and scale before APPLY. The Backend provider and Weather service changes belong to the owner.
- For a staggered release, ship compatible browser schema support before enabling the enriched API response.
