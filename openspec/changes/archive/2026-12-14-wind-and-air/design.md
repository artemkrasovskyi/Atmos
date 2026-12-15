# Design

## Context

The approved [Wind & Air card in Figma](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-1344) is 316 × 248 at the desktop reference. It contains a large wind speed, a compass and direction/gust line, and a divided air-quality section with an AQI value and a category. The design shows 28 as Good, which matches the proposed US AQI scale. Atmos already exposes current wind speed and direction. Its Forecast request and shared response currently lack gusts and air quality.

## Goals / Non-Goals

**Goals:** Match the reference card's hierarchy and preserve a single frontend Weather request, even though the Backend uses two upstream sources.

**Non-Goals:** New Atmos endpoints, pollutant lists, UV, historical AQI, map overlays, alerts, or changes to the user's unit settings.

## Decisions

### Layout and wind meaning

Place Wind & Air immediately below Current Weather and above Hourly Forecast. Remove the duplicate wind speed and direction rows from Current Weather and leave its other fields and refresh operation available. Use the existing panel style and the reference's relative hierarchy. Keep readable label spacing and allow wrapping when measurements or categories are long. The 316 × 248 dimensions are a reference, with content-driven height on mobile and for unavailable readings. Put the card in the same stacked order at narrow widths.

Use `current.windSpeed`, `current.windDirection`, and `current.windGust`. The compass points to the source direction, measured clockwise from north. Show the direction as text and keep the compass decorative for assistive technology. Read gust speed from current `wind_gusts_10m` in the [Open-Meteo Forecast API](https://open-meteo.com/en/docs) under the existing km/h units.

### Air quality and failure behavior

Call the [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) from the existing Backend provider boundary for current `us_aqi`, using the same canonical city coordinates as Weather. Expose the index and its provider time through optional `airQuality`. Preserve the index scale and the timestamp's meaning. Label the value US AQI and make its local time available separately from the weather observation. Include attribution to Open-Meteo and CAMS in the widget.

Use [AirNow categories](https://www.airnow.gov/aqi/aqi-basics/) for 0–50 Good, 51–100 Moderate, 101–150 Unhealthy for Sensitive Groups, 151–200 Unhealthy, 201–300 Very Unhealthy, and 301–500 Hazardous. Retain the returned index above 500 and show Beyond the AQI scale. Treat unavailable air quality separately from the category scale. Do not compute a substitute from humidity or pollutants.

After the existing city lookup, start the forecast and air-quality requests in parallel. Give the optional air-quality request a proposed two-second deadline, with cancellation and no automatic retry. Normalize unavailable or invalid air data to `null` before applying shared response validation. An air-quality failure may add at most this deadline to a successful forecast. If the forecast fails, keep the existing Weather failure path and cancel unneeded air-quality work where supported. Use Backend-only provider configuration. A disabled or absent air-quality source produces unavailable data.

### Shared Weather result and deployment order

Reuse the existing Weather route, query key, city switching, and manual Refresh. Use an optional nullable gust on `current` and an optional nullable top-level `airQuality` reading. An older Backend response remains valid in the updated browser. An older browser with a strict schema can reject newly emitted fields. For staggered deployment, deliver schema support to the browser first, then enable enriched responses in the API. For rollback, disable emission before serving the old browser.

### Relationship to Daily Forecast

Keep the Daily Forecast placement change independent. Use Current Weather → Wind & Air → Hourly Forecast for the right panel and keep the forecast under the map once `daily-forecast-design` is integrated. Neither widget owns a second Weather query.

## Risks / Trade-offs

- One new upstream request per weather fetch can add latency and quota use. Use a bounded deadline, the existing refresh policy, and no browser polling.
- The AQI is model-derived and may use a different time from weather. Show its scale, timestamp, and attribution separately.
- Pending or failed requests can expose incorrect city context if results are merged by presentation alone. Bind both readings to the same confirmed city and test rapid switching.
