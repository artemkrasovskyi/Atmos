# Design

## Context

The approved [expanded Overview](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-272) and [collapsed Overview](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-1385) show the seven-day forecast directly below the map. The [forecast frame](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-825) shows equal-width vertical day cards in a horizontal row. The original snapshots and competing layout requirement are recorded in the [Overview verification history](../2026-12-11-interactive-map/verification.md).

Today, the right-side `WeatherWidgets` owns the active weather query result and selected day derivation. The central Overview column already contains the map and has its own desktop scroll boundary.

## Goals / Non-Goals

**Goals:** Match the desktop map and forecast grouping and day-card hierarchy. Preserve proven interactions when the forecast moves across columns.

**Non-Goals:** Redesign the rest of Overview or add forecast views, measurements, or service endpoints.

## Decisions

### Compose the two weather areas in Overview

Put Daily Forecast immediately after MapPanel in the central scroll column, using the map's width and the reference's visual spacing. Keep Current Weather and Hourly Forecast in the existing right region. Move weather and day coordination to the nearest common Overview owner if needed so both regions render from one `useOverviewWeather` result and share the selected local date. This keeps loading, errors, refresh, and city changes consistent without a separate request or query coordinator for the moved widget.

### Follow the card hierarchy and retain available data

Use a visually distinct forecast panel, equal card widths at the reference desktop viewport, date on top, a weather icon, a prominent high and a secondary low. Apply the reference's highlighted surface for the selected card and expose selection textually and to assistive technology. Keep precipitation labels as compact secondary text within each card because current requirements expose them for each day. Use accessible condition descriptions and keep missing values readable. The high/low pair replaces the previous shared range bars in the primary presentation so the visible card hierarchy follows Figma.

### Keep the forecast usable when the grid narrows

Use seven columns when the reference desktop width allows it in both sidebar states. Below that width, reflow cards into fewer columns as necessary to keep all measurements readable. Keep DOM order chronological and preserve keyboard and touch selection. The project has no approved tablet or mobile frame for this widget, so verify reflow using product criteria and the previously used 820 × 1180 and 390 × 844 viewports.

### Preserve established weather and scroll behavior

Use existing selected-day, city-time, unavailable-value, and condition mapping logic. A chosen day still updates Hourly Forecast without affecting Current Weather or the map. The right-hand Refresh applies to both columns. Keep desktop scroll containment in both regions. Verify that selecting or focusing a card below the map and scrolling at a region boundary leave the page and the other region in place.

## Risks / Trade-offs

- Compact cards have extra values compared with the design mock. Keep measurements subordinate to the primary temperature hierarchy and verify long labels and null values at the reference viewport.
- Moving the widget can split query ownership or duplicate selection state. Verify a single request per weather load and shared refresh across the two columns.
- Moving controls into the center scroll region can reintroduce document overflow. Reuse the existing positioned scroll containers and repeat the archive's scroll and sidebar checks.
