# Tasks

All tracked tasks are **AI-owned**. No Backend or shared-contract implementation is delegated in this change.

## 1. Shared forecast data and time rules

- [x] 1.1 **AI** Add Recharts to the web package with the project's chart styling convention; verify the web dependency resolves and the TypeScript build runs.
- [x] 1.2 **AI** Add pure forecast view helpers for UTC ordering, city-local dates and hour labels, today cut-off, selected-day filtering, and nullable formatting; verify focused tests cover different device/city zones, daylight-saving repeated or skipped hours, signed/zero temperatures, and missing values.
- [x] 1.3 **AI** Add transient selected-day client state with initial city-local today, absent-today fallback, and reset only after a new city is successfully committed; verify tests cover city switches, pending/failing candidates, and current observation independence.

## 2. Hourly Forecast

- [x] 2.1 **AI** Build the bounded hourly view with time, condition, temperature, probability, amount, empty state, and keyboard/touch access to later hours; verify component tests cover chronology, no upcoming hours, zero/null values, and later-hour navigation.
- [x] 2.2 **AI** Add the responsive Recharts temperature line with a true gap for null points, °C scale, accessible textual point values, and non-hover access; verify tests cover negative/zero/positive points, gaps, and readable values without a tooltip.

## 3. Seven-day Forecast

- [x] 3.1 **AI** Build the seven-day rows with city-local weekday/date, condition, precipitation, selected/today states, and accessible day selection; verify component tests cover seven ordered dates, selection, unknown codes, zero/null measurements, and fallback when today is absent.
- [x] 3.2 **AI** Add common-scale daily temperature range bars while keeping numeric endpoints visible; verify tests cover signed temperatures, different ranges, and missing minimum or maximum.

## 4. Overview integration

- [x] 4.1 **AI** Coordinate Current, Hourly, and Daily sections from one active-city query and place them in the existing scrollable Overview sidebar; verify integration tests show one weather request for all widgets and correct Current → Hourly → Daily order.
- [x] 4.2 **AI** Connect existing manual refresh, city switching, and shared safe loading/error states to all widgets without duplicate requests; verify integration tests cover successful refresh, failed refresh retaining prior data, initial error/retry, and rapid city changes without mixed labels.
- [ ] 4.3 **AI** Check desktop and narrow layouts, keyboard/focus and screen-reader text access in a running browser; record observations and verify no page-wide horizontal overflow or clipped key values. See [verification.md](verification.md) for the archive status.

## 5. Integrated verification

- [x] 5.1 **AI** Run `pnpm --filter @atmos/web test`, `pnpm --filter @atmos/web typecheck`, and `pnpm --filter @atmos/web build`; record actual pass/fail results and any remaining spec gaps for owner review.

## Workflow follow-up

- Obtain project-owner approval of this proposal, specification, design, and task plan before implementation.
- After implementation review and verification, archive the OpenSpec change on approval or direct owner instruction, preserving any incomplete verification status.
