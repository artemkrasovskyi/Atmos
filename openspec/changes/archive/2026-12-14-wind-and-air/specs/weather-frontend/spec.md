# Spec Delta

## ADDED Requirements

### Requirement: WAA-FE-REQ-001 — Place Wind & Air in Overview
Overview SHALL render one Wind & Air card between Current Weather and Hourly Forecast. The card SHALL group wind and air quality with a divider and fit the right panel or the stacked layout at narrow widths. It SHALL preserve independent desktop panel scrolling.

#### Scenario: Widget order and compact layout
- **WHEN** Overview displays validated weather at desktop or narrow widths
- **THEN** Wind & Air appears beneath Current Weather and above Hourly Forecast, without clipping its values or creating horizontal page overflow.

### Requirement: WAA-FE-REQ-002 — Show current wind and gusts
Wind & Air SHALL show current wind speed and gusts in km/h. It SHALL show the direction the wind comes from as text and a compass with north marked. The speed SHALL have the strongest visual emphasis in the wind section. A compass arrow SHALL appear only when the direction is available.

#### Scenario: Northwest wind
- **WHEN** current speed is 12 km/h, direction is 315°, and gusts are 19 km/h
- **THEN** the card shows the speed, northwest origin, corresponding compass orientation, and gust speed.

#### Scenario: Zero and missing wind measurements
- **WHEN** a wind value is zero or unavailable
- **THEN** zero is displayed as a valid reading, an unavailable value is identified, and other valid values remain visible. A zero-degree bearing identifies north.

### Requirement: WAA-FE-REQ-003 — Show city air quality on the US AQI scale
Wind & Air SHALL show available US AQI as a number and named category. Color SHALL supplement the label. The AQI timestamp SHALL remain attributable to the air-quality reading and distinguishable from the weather timestamp. The card SHALL credit Open-Meteo and CAMS.

#### Scenario: Available index
- **WHEN** the active city has a supported AQI reading of 28
- **THEN** the card shows US AQI 28 and the text Good.

#### Scenario: Missing air quality
- **WHEN** the AQI is missing while wind values are valid
- **THEN** air quality is marked unavailable and wind remains visible.

### Requirement: WAA-FE-REQ-004 — Share the active city's current conditions
Wind & Air SHALL use the shared validated Weather response for the active city. The existing refresh SHALL update it with the other widgets. Date selection SHALL NOT change the card's current readings. While another city is pending, the UI SHALL keep the last confirmed city's data identified as such.

#### Scenario: Refresh and date selection
- **WHEN** the user selects a forecast date and then refreshes Weather
- **THEN** date selection leaves current wind and AQI intact, and the successful refresh updates the shared result through one browser Weather request.

#### Scenario: Failed switch or refresh
- **WHEN** switching city or refreshing the full weather response fails
- **THEN** previously validated data for the active city remain visible under the existing failure status, with no stale data attributed to a different city.
