# Tasks

## 1. Overview composition

- [x] 1.1 **AI** Render Daily Forecast immediately below the map and keep Current Weather and Hourly Forecast in the right widgets panel. Verify one Daily Forecast instance, its DOM order, and the two columns' placement.
- [x] 1.2 **AI** Reuse one weather coordinator and selected day across both regions. Add integration coverage for keyboard date selection, success and failure when switching cities, and manual refresh updating both regions without extra requests or a camera reset.

## 2. Day cards

- [x] 2.1 **AI** Render the seven Figma-based day cards with a highlighted selection, weekday/date, condition icon, primary high, secondary low, and compact precipitation labels. Verify today and selection are distinguishable, expired dates remain unavailable for selection, and missing measurements and zero display correctly.
- [x] 2.2 **AI** Fit seven cards in a row at 1440 × 1000 in both sidebar states and reflow the grid at narrower widths. Verify chronological order, no clipped values or page overflow, accessible card names, and keyboard and touch selection.

## 3. Verification

- [x] 3.1 **AI** Run web tests, typecheck, build, and strict OpenSpec validation. Record results and any remaining limitations.
- [ ] 3.2 **AI** Capture reproducible Playwright screenshots at 1440 × 1000 with the sidebar expanded and collapsed and compare with the approved Figma frames. Check reflow at 820 × 1180 and 390 × 844. Verify the prior scroll and icon alignment checks still pass and that all seven dates are reachable. Record evidence in this change's VERIFY history and link the earlier design finding.

## Workflow follow-up

- Obtain owner approval of the change before APPLY. Sync the updated requirements and archive after verification under the project workflow.
