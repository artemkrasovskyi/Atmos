# Design

**Status:** Proposed implementation design for separate owner approval. Requirements were approved at `7d7d3204c259f1c7231efdbcfa9e354b8637a7a6` with AQF-REQ-001–010, AQF-AC-001–021 and AQF-DEC-001–006. This design changes none of them. Frontend only. No Backend, shared contract, infrastructure or MANUAL work is in scope.

## Context

See [proposal.md](proposal.md) for motivation, baseline conflicts and product decisions. The design relies on the following state at base `844b24694eb6bbb0317d4483bfdab22626569b89`.

- `apps/web/src/router.tsx` registers `/` and `/analytics` under `AppShell`. `app-shell.tsx` renders two sidebar links and mounts `WeatherConfirmationProvider` once above the outlet.
- `store/location.ts` holds `activeLocation` (persisted only via `confirmLocation`), a transient `pendingCandidate` and a `generation` counter. `confirmLocation` rejects an obsolete generation or a mismatched ID.
- `features/weather/weather-confirmation.tsx` owns the single Weather confirmation query. It runs only when the path is Overview or Analytics. The Kyiv default is confirmed only on Overview.
- `features/history/` is the established synthetic-data pattern: a typed `HistorySource` boundary, a seeded deterministic synthetic source, an e2e-only fixture source loaded by dynamic import under `import.meta.env.MODE === "e2e"`, an explicit TanStack Query with no retry/focus/reconnect/mount refetch, a view hook that separates shown, intended and retryable state, and a session-only `history-shown` store for labeled retention.
- Overview's `wind-air-card.tsx` renders the optional real US AQI from `GET /api/weather`. Air Quality never reads it (AQF-DEC-005, AQF-AC-017).
- `recharts`, `lucide-react`, Tailwind tokens, `Panel`, `Button` and the `states.tsx` primitives already exist. No dependency is added.
- Playwright fixture mode serves `vite build --mode e2e` and intercepts every `/api` call. `standard-build.spec.ts` checks that the normal build has no reachable fixture control.

## Goals / Non-Goals

**Goals**

- Reuse the Analytics architecture so Air Quality differs only in its data model, derivations and presentation.
- Make city time, AQI classification and daily aggregation pure functions with direct unit coverage, so race, DST and boundary behavior is not tested only through the browser.
- Keep the synthetic source replaceable by a future API-backed source without touching widgets, routing or location behavior.

**Non-Goals**

- No Air Quality endpoint, `packages/contracts` schema, Backend module, cache or provider call. The future European AQI integration is a separate change with its own MANUAL/AI ownership.
- No change to Overview's US AQI, `GET /api/weather`, Analytics data or the location store's commit rules.
- No AQ Refresh, polling, freshness timestamp, cooldown, favorites, alerts or persisted AQ data.
- No generalized "synthetic source framework" shared with history. Similar helpers are copied only where the Air Quality semantics differ (hourly instants instead of civil days).

## Decisions

### AQF-TDEC-001 — Extend the shared Weather confirmation to Air Quality

Add `AIR_QUALITY_PATH = "/air-quality"` beside the existing path constants. `WeatherConfirmationProvider` treats it as a supported route, so a pending candidate started on Air Quality uses the same single query and generation-guarded commit as Overview and Analytics. The initial-default rule remains Overview-only, so Kyiv is displayable on Air Quality without Weather confirmation or persistence (AQF-DEC-004, AQF-AC-003).

Rationale: one owner for confirmation keeps a single in-flight request through navigation (AQF-AC-006) and cannot diverge from Overview. Alternatives rejected: a second confirmation hook on the page would duplicate requests and commit effects. Treating a successful mock as confirmation would break WD-01/02/08.

Traces: AQF-REQ-002, AQF-AC-003–006, FFE-SHELL-002/AQF-AC-021.

### AQF-TDEC-002 — Separate intended, displayed and retained Air Quality state

A `useAirQualityView` hook mirrors `useHistoryView`.

- `displayed = activeLocation ?? DEFAULT_LOCATION` and `intent = pendingCandidate ?? displayed`.
- The AQ query starts for `intent` immediately, in parallel with Weather confirmation (AQF-AC-004). Its result is **eligible** as current only when the intent's ID and time zone match `displayed`. Before commit, B's result stays cached under its own key and is not displayed.
- After Weather commits B, `displayed` becomes B and the cached B result is shown at once regardless of arrival order. If Weather returns canonical metadata with a different zone, the key changes and B is loaded again under the confirmed identity. Labels always come from the confirmed location.
- A session-only `store/air-quality-shown.ts` records the last displayed dataset with readings and the last displayed dataset of any kind. When the current result is missing, pending or failed, the page shows the last dataset with readings and labels it with its own city and reference time. A confirmed empty B stands alone as B's no-data state (AQF-AC-015). Nothing is persisted.
- The hook exposes separate `weatherError`/`retryWeather` (the shared target query) and `error`/`retryAirQuality` (the AQ query for the intended target). The page shows each with its own message and Retry (AQF-AC-005, AQF-AC-016).

Results cannot leak across selections: the query key carries the location identity and reference hour, eligibility is recomputed from the current store, and `confirmLocation` rejects obsolete generations. A late B result after C is selected remains in B's cache entry (AQF-AC-006). A Retry refetches only the key of the still-intended target.

Alternatives rejected: gating the AQ request behind Weather success would delay the page and does not match AQF-AC-004. Storing results in Zustand would duplicate server state that belongs in TanStack Query.

Traces: AQF-REQ-002, AQF-REQ-008, AQF-AC-003–006, AQF-AC-014–016.

### AQF-TDEC-003 — City-local reference hour and absolute hourly instants

A small `features/air-quality/time.ts` module contains pure helpers.

- `referenceHourFor(timeZone, now)` returns the start of the city-local hour containing `now` as an absolute UTC instant (ISO string). It uses `Intl.DateTimeFormat` offset parts and therefore handles half- and quarter-hour offsets. An unusable zone returns a typed `invalid-time-zone` error and never falls back to the browser zone, UTC or Kyiv (AQF-DEC-003, AQF-AC-008).
- The forecast series consists of consecutive instants at exact +1 h steps starting at the reference hour. It ends at the last hour that starts before midnight following the fourth local date (AQF-AC-017). Instants are the identity of every sample and chart point.
- `localDate`, `localHourLabel` and `localDayLabel` format an instant in the city zone. A label carries the offset when the same local wall time occurs twice, and a date marker when the local date changes. A skipped local hour is simply absent, because instants advance by real hours (AQF-AC-007).
- The reference hour is computed per data need: route entry, intent change, or remount after navigation. Retry reuses the existing key. There is no timer.

Alternatives rejected: flooring to a UTC hour misaligns half-hour zones. Building the series from local wall-clock hours creates duplicate or missing instants across DST. Recomputing on an interval would introduce polling.

Traces: AQF-REQ-003, AQF-REQ-005, AQF-REQ-007, AQF-AC-007–008, AQF-AC-011, AQF-AC-013.

### AQF-TDEC-004 — One typed local model, classification and aggregation

`features/air-quality/types.ts` defines a frontend-only provisional model. It is not a shared wire contract.

```ts
interface HourlyAirSample {
  time: string;            // absolute ISO instant
  europeanAqi: number | null;
  pm2_5: number | null;    // µg/m³
  pm10: number | null;     // µg/m³
}
interface AirQualityDataset {
  location: Location;
  referenceHour: string;   // absolute ISO instant
  source: "synthetic";
  current: { europeanAqi: number | null } & Record<PollutantId, number | null>;
  hourly: HourlyAirSample[];
}
interface AirQualitySource { load(request: { location: Location; referenceHour: string; signal?: AbortSignal }): Promise<AirQualityDataset> }
```

`PollutantId` is `pm2_5 | pm10 | ozone | nitrogen_dioxide | sulphur_dioxide | carbon_monoxide`. Each has a full accessible name, short label, icon and the fixed unit `µg/m³`. Weather unit preferences never apply.

Pure derivations live in `aqi.ts` and `aggregate.ts`:

- `aqiCategory(value)` holds the single six-band table from AQF-DEC-001 with integer, upper-inclusive bands (Good 0–20 … Very poor 81–100, Extremely poor ≥101). Invalid values (null, non-finite, negative) return `unavailable`. The current card, forecast days and chart tooltips all use it. Each band has a text name and a color token. Color is never the only signal (AQF-AC-009–010).
- `scaleMarkerPosition(value)` maps a value to a six-segment position. Values above 100 are clamped inside the last segment while the displayed number keeps the real value. An unavailable value renders no marker.
- `dailyMaximums(dataset)` groups valid hourly samples by city-local date for the reference date and the three following dates. For each date it returns `max`, its category, `usable` samples, and `expected` hours. `expected` is the number of real hours from the reference hour (today) or from local midnight (later dates) to the next local midnight, which gives 23/24/25 across DST. A date with no valid sample returns unavailable. Fewer usable than expected samples marks the day as partial (AQF-DEC-002, AQF-AC-011).
- `chartWindow(dataset)` returns the first 24 hourly samples. The current AQI and PM values are checked against the reference-hour sample. The synthetic source guarantees that they are equal. A fixture can omit either one independently.
- `datasetState(dataset)` returns `complete`, `partial` (some value missing anywhere: current, pollutant, hourly sample or forecast coverage) or `empty` (no valid value at all).

Alternatives rejected: reusing the Weather contract's `airQuality` field contradicts AQF-DEC-005. Adding a Zod schema in `packages/contracts` would imply an unapproved REST contract. Computing bands separately per widget risks inconsistent categories.

Traces: AQF-REQ-004–007, AQF-REQ-009, AQF-AC-009–013, AQF-AC-017.

### AQF-TDEC-005 — Deterministic synthetic source and e2e fixture source behind one boundary

- `synthetic-source.ts` uses the seeded FNV-1a + mulberry32 generator that history already uses. It is copied locally, not exported from history, to avoid cross-feature coupling. A per-city profile seeds from `location.id`. Each sample seeds from `location.id | referenceHour | instant` and adds a diurnal traffic/ozone shape, so identical inputs reproduce identical output and other cities differ (AQF-AC-017). All values are non-negative and rounded. PM2.5 is generated as a fraction of PM10 for the same hour. The current values equal the reference-hour sample. Normal output is complete. Values above 100 AQI occur only for some city profiles and can be forced by the fixture.
- `fixture-source.ts` is loaded only through `import.meta.env.MODE === "e2e"` dynamic import, matching history. It asks `window.__atmosAirQualityFixture(request)` for an instruction: `ok | error`, `empty`, per-field `omit` modes, `forceAqi` values (for example 101 and boundary values), and `invalidZone`. It deliberately ignores the abort signal so tests can deliver late results. The standard build neither contains nor calls it.
- `air-quality-query.ts` builds `["air-quality", location.id, location.timeZone, referenceHour | "invalid"]` with `staleTime: Infinity`, `retry: false`, `retryOnMount: false` and refetch on mount, window focus and reconnect disabled. Errors are normalized to `AirQualityError("invalid-time-zone" | "source-failed")` with safe messages (AQF-AC-018).
- No module under `features/air-quality/` imports Axios, the API client, `query/weather` data, or `@atmos/contracts` types other than `Location`. A substitute source needs only to satisfy `AirQualitySource`. A unit test proves this by injecting one into the query options and rendering the view.

Alternatives rejected: MSW or a Vite dev middleware would introduce a fake HTTP contract and a new dependency. Static JSON fixtures cannot express arbitrary cities and reference hours.

Traces: AQF-REQ-008–009, AQF-AC-014–018.

### AQF-TDEC-006 — Page composition, states and shell entry

- **Route and shell:** register `/air-quality` with `AirQualityPage`. Add a third sidebar `Link` after Historical Analytics, using the existing item/collapsed classes, a `Tooltip`, an sr-only label when collapsed, and a Lucide icon (default `Leaf`, replaceable once the reference is available). `aria-current="page"` comes from the router as it does today (AQF-AC-021).
- **Header:** `h1` "Air Quality", subtitle, `LocationSearch` (reused unchanged), a persistent "Synthetic demo data" badge (`data-testid="aq-synthetic-label"`) and a context line. The line shows the shown dataset's city and its city-local reference time. When a candidate is pending, it also shows that candidate and its state. When B is current but its AQ failed, it shows B as current and labels the retained readings "Showing <A> · <time>". The pending, current and retained identities always remain distinct (AQF-AC-004–005).
- **Body (desktop, `lg` and wider):** row 1 places the current AQI card (number, category, six-segment scale with marker and static band labels) and the four-day forecast (day, date, max, category, partial/unavailable note) side by side. Row 2 has six pollutant cards. Row 3 has the European AQI hourly chart and the PM2.5/PM10 two-series chart. At narrower widths these become stacked grids: pollutants 2→3 columns, charts 1 column, forecast as a wrapping grid. Containers use `min-w-0`, and charts use `ResponsiveContainer`, so there is no page-wide horizontal scroll (AQF-AC-001–002).
- **Charts:** Recharts, styled like `history-charts.tsx`. The x-axis uses the hourly instant with city-local labels and date markers. The AQI y-domain is `[0, max(100, ceil(max valid))]` so highs fit. Lines use `connectNulls={false}`, so missing samples remain gaps. PM2.5 and PM10 use distinct color and dash pattern plus a legend. Tooltips show the local time with offset where ambiguous, the value with unit or "Unavailable", and the AQI category (AQF-AC-013).
- **States:** an initial load with no displayable dataset renders layout-preserving skeletons (`role="status"`). Complete data renders all widgets. Partial data keeps valid values, shows "Unavailable" per widget and gaps, and adds an incomplete-data notice. Empty shows `EmptyState` for the intended confirmed city. An AQ error shows `ErrorState` with Retry and safe text. A Weather confirmation error uses the shared `weatherErrorText` with a Weather Retry. Invalid zone shows a city-time unavailable state with Retry. The synthetic label is visible in every state (AQF-AC-014–016).
- Stable `data-testid` hooks are provided for every widget value, category, coverage note, state, retry and context element used by Playwright.

Alternatives rejected: embedding AQ into Overview's Wind & Air card conflicts with the approved separate page and with Overview's real US AQI semantics.

Traces: AQF-REQ-001, AQF-REQ-004–008, AQF-AC-001–002, AQF-AC-009–016, AQF-AC-021.

### AQF-TDEC-007 — Verification layers and visual evidence

- **Unit (Vitest):** classification boundaries 0/20/21/40/41/60/61/80/81/100/101/large/invalid; marker clamping; reference hour for Kyiv, a half-hour zone and an invalid zone; browser/city date disagreement; series across spring-forward and fall-back (24 distinct instants, labels with offset); daily max with mid-day reference, gaps, empty days and 23/25-hour days; chart/daily agreement; determinism, city separation, non-negativity and PM2.5 ≤ PM10; dataset states; source substitution; view-hook eligibility, retention and scoped retries; and the extended confirmation route for Air Quality.
- **Browser (Playwright fixture mode):** a new `e2e/air-quality.spec.ts`, added to the fixture `testMatch`. It covers guest direct and sidebar entry (pointer and keyboard, expanded and collapsed), default Kyiv without Weather, saved-city restore, B selection with Weather/AQ in either order, Weather failure after AQ success, AQ failure after Weather success, empty B, rapid B→C with late results across Overview/Analytics navigation, partial/empty/error/Retry, values above 100, controlled request counts (idle, focus, reconnect, route return) and absence of AQ-specific or Open-Meteo requests. Existing `overview.spec.ts` (including Wind & Air US AQI) and `analytics.spec.ts` run as regressions. `standard-build.spec.ts` gains an Air Quality visit that proves the fixture control is never called.
- **Visual evidence:** browser captures at 1440×1000 (expanded and collapsed), 820×1180 and 390×844 for complete data, plus loading, partial, empty, error, pending and retained states at desktop. Store them in the change's `evidence/` directory with a record of viewport, city, reference hour, fixture instruction and findings. Compare them with the approved Air Quality reference when it is provided. Until then, AQF-AC-020's reference comparison is recorded as **pending (reference unavailable)**, while composition and styling consistency with the existing Atmos pages are recorded separately.

Traces: AQF-REQ-010, AQF-AC-019–020, and every REQ through the coverage table in [tasks.md](tasks.md).

## Risks / Trade-offs

- [Figma Air Quality node and state variants are unverified because both read-only MCP attempts hit the Starter limit] → Build to the approved prose composition and Atmos styling. Keep icon and spacing choices local and easy to adjust. AQF-AC-020's comparison stays pending until the owner supplies the node or an export. The gap is not closed by this plan.
- [`Intl` offset parsing differs across engines] → Use `formatToParts` with `timeZoneName: "longOffset"` and cover it with unit tests in the Vitest (Node) environment and the Playwright Chromium run.
- [Synthetic data could be mistaken for real air quality] → A persistent badge appears in every state. Source and context text make no observation, freshness or provider claim. The data never shares the Overview US AQI.
- [Parallel AQ load starts before Weather confirms] → Results are only cached until eligible. The cost is one local computation, with no network request.
- [The four-date series is up to ~96 samples while the chart shows 24] → Aggregation and chart use the same samples, and a unit test asserts their agreement.
- [The view hook duplicates logic from `useHistoryView`] → Accept the small duplication instead of a speculative shared abstraction. Revisit only if a third synthetic page appears.
- [Rapid selection across three routes] → The generation guard, key identity and eligibility check are tested both in unit tests and with late fixture deliveries in Playwright.

## Migration Plan

Frontend-only and additive. Ship the route, sidebar entry and feature folder together. Rollback removes the route, the sidebar link, the provider path entry and `features/air-quality/` with the session store. There is no persisted data or contract to migrate. The later backend change replaces `synthetic-source` with an API-backed `AirQualitySource`, adds shared contracts and revisits AQF-DEC-001 inclusivity against the provider.

## Open Questions

- **Approved Air Quality visual reference (open, owner input):** the exact Figma node or an exported PNG, plus any state variants. This does not change specs, approach or tasks. It only determines whether AQF-AC-020's comparison can pass or stays pending.
- Final sidebar icon and minor spacing can be aligned with that reference without changing tasks.

## Handoff and independent verification

- After owner approval of this design and [tasks.md](tasks.md), give the implementation agent a fresh session with the change ID, worktree path and branch, base `844b24694eb6bbb0317d4483bfdab22626569b89`, and the approved planning commit SHA. The implementer reconstructs context from AGENTS.md, docs and these artifacts.
- After implementation, give the independent reviewer the planning SHA, the exact implementation SHA, commands with results, Playwright reports and the evidence index. The reviewer reruns the gates and records results per AC without relying on the implementer's conversation.
- Reports distinguish a proven pass, a confirmed deviation and a missing prerequisite. The missing visual reference is a missing prerequisite, not a pass.
