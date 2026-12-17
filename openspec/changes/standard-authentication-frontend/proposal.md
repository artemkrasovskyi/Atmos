# Proposal

**Status:** Requirements for owner review. The owner directed the removal of the demo build and auth flags. Base commit `c8ae2e9737dcf822fc03c41a933f2e373458499c`.

## Why

The standard Atmos frontend currently hides the simulated account experience. Users should be able to exercise the existing flows in a normal build without configuring a flag or using a separate demo build.

## What Changes

- Make the existing account area, email sign-in and registration, simulated Google and the synthetic session lifecycle available by default in the standard build.
- Retire `VITE_AUTH_MOCK_ENABLED`, its type declaration, auth-specific mode checks and demo build instructions or scripts. Use the E2E profile without an auth opt-in.
- Keep scenario injection for automated tests. Preserve the visible simulation label, the isolated synthetic marker, public weather access and the existing authorization boundary.
- Update standard-browser smoke to exercise positive auth journeys, restore and clear the marker, and prove test-scenario isolation. Keep the fixture suite for controlled failure paths.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `authentication-frontend` — revises account availability, session restoration, mock-source activation and Playwright acceptance evidence.

## Impact

The web auth source and account provider, web build and environment declarations, auth instructions and standard/fixture test coverage are affected. The retired flag and special demo command are removed from supported configuration. The existing weather routes, backend contracts and visual references remain the baseline.

## Approval sequence

Review [the requirement delta](specs/authentication-frontend/spec.md) and [acceptance coverage](requirements-review.md) first. Technical design and AI tasks follow requirement approval and are reviewed separately before implementation.
