# Location Search & Selection archive status

The project owner directly instructed archiving `location-search-selection` on 2026-12-09 after a repeat implementation review. Under `AGENTS.md`, direct owner instruction permits archive with incomplete verification. Archive does not mean PASS.

- Planning artifacts: 4/4 complete; `openspec validate location-search-selection --strict` passed.
- Implementation task checkboxes at archive: 5 checked, 2 unchecked. `LSS-TASK-006` has passing keyboard tests but lacks its required browser viewport check. `LSS-TASK-007` lacks complete independent acceptance evidence and a passing root workspace test run. Checked boxes are not a blanket PASS verdict.
- Repeat review: the two previously found keyboard defects were corrected. The Escape → ArrowDown → Enter selection and Tab-away dismissal now have focused tests. `pnpm --filter @atmos/web test` passed 53 tests; frontend and workspace typecheck passed; `pnpm --filter @atmos/web build` passed; the live `GET /api/weather/cities?q=Kyiv` request returned HTTP 200.
- `pnpm test` still failed on four pre-existing `@atmos/contracts` weather contract tests. Those contract files were not changed in this stage, but the workspace test gate remains FAIL.
- The browser access host was unavailable during both reviews. Popup placement, overlap/overflow, and keyboard reachability at representative viewport sizes remain NOT VERIFIED.
- The selected city remains a transient pending candidate. Weather-success commitment and last-successful-city persistence remain work for Current Weather & API Integration, consistent with the approved staged rule.
- Main spec sync: add `LSS-FE-REQ-001`–`007` to `weather-frontend` before archive, preserving existing WAPI requirements.

Overall verification status: **INCOMPLETE**. The archived change preserves the remaining checks for later focused re-verification or follow-up work.
