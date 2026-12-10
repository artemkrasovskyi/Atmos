# Verification at archive

Date: 2026-12-11 (Europe/Kyiv). The project owner directly requested archival with incomplete verification.

## Passed

- OpenSpec strict validation: valid; all four planning artifacts present.
- `@atmos/web` tests: 111/111 passed; production build passed.
- `@atmos/api` TypeScript check and build passed.
- `GET /api/weather/weather?id=703448` (Kyiv) and `id=2643743` (London): HTTP 200 with location-specific weather responses during the latest review.

## Incomplete or failing

- Task 4.2 remains unchecked: a full browser journey covering real city switching and manual refresh was not verified. HTTP 200 alone is not a PASS for that task.
- `@atmos/contracts` tests: 4 failed due to outdated weather fixtures and location ID expectations.
- `@atmos/api` Jest suite: 6 tests failed, including environment setup and test-module dependency failures.
- Task 4.1 is checked in `tasks.md`, but no standalone frontend lint script was found; this does not imply a lint PASS.

Archive status: archived on the owner's instruction; change acceptance is not recorded as fully verified.
