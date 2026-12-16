# Proposal

**Status:** Requirements draft awaiting owner approval. Base: `95611e19d70753c844a21c8eae7915fb7aec7ad6`.

## Why

Atmos needs to demonstrate sign-in, registration, session restoration and sign-out inside the weather application before the authentication backend exists. This stage lets the team verify those journeys and their effect on public weather use with synthetic identities.

## What Changes

- Add Sign In and Sign Up dialogs and account states to the existing shared shell. Keep Overview and Historical Analytics public and preserve the active weather context through account actions.
- Simulate email/password and Google journeys, session restoration, expiry, sign-out and failures through an explicitly enabled frontend data source.
- Verify critical journeys in Playwright and compare actual browser rendering against approved Figma frames and agreed deviations.
- Defer real authentication, authorization, Google integration, backend contracts, profile editing, favorites, preferences expansion, verification email and password recovery.

## Capabilities

### New Capabilities

- `authentication-frontend` — in-shell mock authentication, synthetic session lifecycle and account feedback.

### Modified Capabilities

Existing guest navigation, weather and historical analytics requirements continue to apply.

## Impact

The scope is the web shell, dialog UI, mock configuration, frontend data access and browser tests. The account area is a new shell surface. There are no new routes, API dependencies or shared contract changes in this stage.

## Approval sequence

1. Owner resolves the questions in [requirements-review.md](requirements-review.md) and approves the requirement delta.
2. Planning prepares design and the dependency-ordered AI task list against the approved requirements. The owner approves the design and plan before implementation.
3. AI implements the frontend, then an independent reviewer checks behavior, Playwright evidence and browser-to-Figma conformance. Verification follows implementation.
