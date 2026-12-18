# Tasks

## 1. Shared layout and interaction

- [x] 1.1 **AI** — Implement D-01 in the shared header (FFE-SHELL-011). Update `layout-alignment.spec.ts` to compare the search border box against each route’s workspace trailing panel/grid edge within 1 CSS px at 1440 and 1695, in both rail states. Keep the compact desktop size, major spacing assertions and existing tablet/phone fit coverage. Record field and panel bounds and the reference departure.
- [ ] 1.2 **AI** — Implement D-02 in Solar controls and shared city search (SAA-REQ-011). Replace the old header-focus assertions in the layout and Solar suites with opening, focus, mouse/keyboard selection and dismissal checks. Exercise ArrowUp/Down and Enter, Escape with and without results, Tab, Shift+Tab, outside interaction, trigger toggle, Date interaction, clear/retry, and long results and touch at 390/320 and a short desktop viewport. Verify that the header search remains operable.
- [x] 1.3 **AI** — Implement D-03 for the listed application actions (FFE-SHELL-012). Verify computed cursor on representative enabled controls and their inner hit areas in each route, rail state and auth dialog, native disabled states, guarded busy actions, editable text, inspection surfaces and the map. Check keyboard focus and disabled activation behavior.

## 2. Integration verification

- [ ] 2.1 **AI** — Use the existing Playwright fixtures to verify chooser and header selections share one Weather confirmation across routes. Include success, failure and Retry, persistence/reload, rapid lookup replacement and A→B→C and A→B→A with navigation and reversed completion order. Verify retained Solar city/date/timezone context and both date controls. Run frontend lint, typecheck, unit tests, build, and relevant Chromium suites. Record results and any unverified live-provider or reference coverage.
