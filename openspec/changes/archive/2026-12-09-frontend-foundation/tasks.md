# Tasks

All implementation tasks in this change are **AI** owned. There are no Backend or MANUAL tasks. Task completion requires the stated verification; checking a box without that evidence is not sufficient.

## 1. Frontend dependencies and visual foundation — AI

- [x] FFE-TASK-001 — 1.1 Add only the approved frontend dependencies needed for Tailwind CSS, the minimal shadcn/ui primitives, Axios, TanStack Query, and Zustand; keep TanStack Router and the existing workspace structure. Verify `pnpm install --frozen-lockfile` succeeds after updating the lockfile, and `pnpm --filter @atmos/web typecheck` resolves the added packages.
- [ ] FFE-TASK-002 — 1.2 Add dark theme tokens and a small reusable set of Button, Icon Button, Input, Tooltip, Card/Panel, loading, empty, and error treatments. Verify a browser render shows readable contrast, visible keyboard focus, and distinct hover/active/disabled states where applicable; test accessible names for icon-only actions. Consult the approved Figma Overview frame for the desktop shell if read-only access is available, and record any visual assumptions that the frame does not settle. (FFE-SHELL-006)

## 2. Routes and responsive application shell — AI

- [x] FFE-TASK-003 — 2.1 Replace the technical root with an Overview placeholder within a common three-region shell. Keep weather data, map, auth, and future analytics out of the rendered content. Verify an isolated router test and production build render `/` for a guest without provider credentials or fictitious weather values. (IAF-FE-REQ-001, IAF-FE-REQ-002, FFE-SHELL-001)
- [x] FFE-TASK-004 — 2.2 Add Atmos branding, active Overview navigation, a clearly unavailable Historical Analytics item, an accessible sidebar toggle, and an unknown-route fallback with an Overview link. Verify router tests for active state, client-side transition, route retention across toggle, unknown URL, and route error containment; verify direct URL refresh through the existing SPA fallback configuration. (FFE-SHELL-002, FFE-SHELL-003, FFE-SHELL-007, FFE-RUNTIME-001)
- [ ] FFE-TASK-005 — 2.3 Make navigation, workspace, and widgets region usable at desktop, tablet, and mobile widths; retain right-panel independent scrolling when its content overflows. Verify representative viewport checks show no overlapping regions or unnecessary document-level horizontal overflow and that keyboard users can reach navigation at narrow widths. (FFE-SHELL-005)

## 3. UI state and Backend access — AI

- [x] FFE-TASK-006 — 3.1 Add a narrow Zustand store for the sidebar collapse preference and persist only its boolean value. Verify tests for collapse/expand, reload restoration, invalid stored data, and unavailable storage; confirm no server response or secret is persisted. (FFE-SHELL-003, FFE-SHELL-004)
- [x] FFE-TASK-007 — 3.2 Add a browser-safe API path configuration with same-origin `/api` default and a validated optional environment override. Document direct development versus Compose/production proxy behavior and safe example values. Verify tests for default, valid override, and invalid override, then inspect the built browser bundle for absence of Backend secrets and internal container hostnames. (FFE-DATA-001)
- [x] FFE-TASK-008 — 3.3 Add one UI-independent Axios client with normalized network/HTTP/invalid-payload/cancellation outcomes and `AbortSignal` support. Add a health request that validates the existing response with `@atmos/contracts`, without mounting an automatic health fetch or creating a new endpoint. Verify boundary tests for valid/malformed health, unavailable Backend, HTTP failure, and cancellation; confirm request URL is `/api/health` under default configuration. (FFE-DATA-002, FFE-DATA-003, FFE-DATA-005)
- [x] FFE-TASK-009 — 3.4 Mount a shared TanStack Query provider with the approved no-polling/no-focus/no-reconnect/no-cached-mount-refetch defaults. Verify provider configuration in a focused test and confirm that opening the empty shell triggers no weather or health request. Keep server data out of Zustand. (FFE-DATA-004)

## 4. Cross-cutting acceptance — AI

- [ ] FFE-TASK-010 — 4.1 Run frontend typecheck, build, lint if configured, and relevant Vitest suites; check root and workspace builds for regressions. Record exact commands and results, including any unavailable check, and independently compare observed behavior against each Frontend Foundation acceptance criterion and both architecture clarifications. Do not mark the change complete while a required criterion is unverified.

## Workflow follow-up

- Obtain project owner approval of the change and implementation plan before beginning implementation.
- After implementation and independent verification, obtain approval before archiving and synchronize delta specs according to the project OpenSpec workflow.
