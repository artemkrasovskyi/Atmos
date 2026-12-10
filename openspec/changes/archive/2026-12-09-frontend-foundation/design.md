# Design

## Context

See `proposal.md`. `apps/web` already contains React/Vite, TanStack Router, a technical `/` route, Vitest, Vite's `/api` development proxy, and an Nginx SPA/API fallback for production. `@atmos/contracts` already exports the browser-compatible health schema. The Backend already exposes `GET /api/health`. This change must extend those pieces, not recreate them. The existing approved Figma Overview frame guides the desktop shell at implementation time; this stage uses neutral placeholders where weather features are absent.

## Goals / Non-Goals

**Goals:** Create a stable shell and small reusable UI foundation; preserve existing workspace and proxy behavior; expose a single Backend access path with validated responses; make layout and navigation testable without real weather.

**Non-Goals:** Implement a map, search, forecasts, analytics, authentication, feature API calls, Backend changes, or a comprehensive design system.

## Decisions

### 1. Router and route tree

Retain TanStack Router, as confirmed by the project owner on 2026-12-09. It is already approved and installed. Add the root Overview route and a not-found route inside a common shell. Use the existing Vite and Nginx SPA fallbacks for deep links. The draft's React Router 7 alternative would require migration without adding Foundation behavior. A disabled Historical Analytics item is preferable to an empty functional route because this stage has no analytics content. Route-level error handling keeps navigation visible when page content fails.

### 2. Shell and responsive behavior

Build one persistent layout with semantic navigation, main, and complementary regions. At desktop widths, reserve a predictable right-column width and let it scroll vertically when content later grows. At smaller widths, reflow the widgets region below the workspace and use a compact navigation affordance. The collapse control keeps accessible names/tooltips when labels are hidden. Use CSS layout constraints (`min-width: 0`, bounded sidebars) to prevent overlap and document overflow. Alternative fixed overlays for all widths would cover the workspace and complicate keyboard use.

### 3. Styling and reusable primitives

Install Tailwind CSS and the minimal shadcn/ui primitives needed for buttons, inputs, tooltips, and panels; keep application-specific navigation and status components small. Define dark color, type, spacing, radius, and focus tokens in one place. Scope visual fidelity to the approved desktop Figma shell once read-only access is available. This avoids inventing detailed future widgets or building a separate component framework. Icons need an accessible name where the icon alone conveys the action.

### 4. API configuration and HTTP boundary

Use a browser-safe API base path with `/api` as the same-origin default and an optional validated Vite environment override. Keep the existing server-side `API_PROXY_TARGET` and production Nginx `/api/` proxy; never put container hostnames or Backend secrets in `VITE_*` variables. Create one Axios instance and a small error conversion function outside React, including HTTP response, network, invalid payload, and cancellation outcomes. Pass `AbortSignal` to requests. Validate the health response with `@atmos/contracts` as an integration example, but do not fetch health automatically on every shell mount. This avoids turning Backend liveness into a prerequisite for viewing the empty shell.

### 5. Query and UI state

Mount one TanStack Query provider with the approved no-polling defaults: `staleTime: Infinity`, no focus/reconnect/interval refetch, and no automatic mount refetch for cached results. Reserve Query for server data. Use Zustand only for the sidebar preference in this stage; do not create weather, city, or auth state ahead of their feature work. Persist only the boolean sidebar collapse preference in versioned/local-storage-safe form, as approved by the project owner on 2026-12-09. The earlier architecture allowed only city and unit persistence; this approval extends that list without authorizing any server data or secret persistence.

### 6. Error boundaries and verification

Handle route failures inside the shell and expose concise loading, empty, and error components. Keep technical exception detail out of UI; development logging can retain diagnostic context without credentials. Verify route and sidebar interaction with the existing Vitest/Testing Library setup, inspect responsive behavior with a small browser E2E check if the project test runner is available, and test HTTP normalization, cancellation, configuration, and shared-schema parsing at the boundary. Build/typecheck and current workspace checks remain required. Health connectivity may be verified with a mocked transport or the existing local Backend, without coupling normal shell startup to API uptime.

## Risks / Trade-offs

- **Router regression from route replacement** → Keep the existing TanStack Router setup and verify root, unknown, and direct URL paths before replacing the technical route.
- **Unavailable or invalid local storage** → Default to expanded navigation and keep the shell usable without an uncaught error.
- **Desktop Figma frame may not describe responsive states** → Verify the approved frame at implementation and use the product's narrow-screen functional requirements for tablet/mobile; ask for review only if a consequential visual decision is needed.
- **Health endpoint only proves process liveness** → Treat its result as connection/schema validation, not proof of PostgreSQL, Redis, or weather availability.
- **Premature global error handling can hide failures** → Normalize transport errors once, but let callers choose their local state and retry behavior.

## Migration Plan

Replace the existing technical root content in place, preserving the web package, routes' SPA fallback, `/api` proxies, and shared contract package. Add dependencies only for the approved frontend stack and confirm lockfile/build compatibility. If the shell causes a regression, revert the frontend change while keeping the existing technical route and Backend untouched. No data or Backend migration is required.
