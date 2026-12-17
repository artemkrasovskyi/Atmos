# Sidebar Figma Alignment Requirements Review

**Status:** Requirements proposed. The owner requested a visual alignment of the existing sidebar. Design and implementation tasks follow requirements approval.

## Reference evidence

The design context approves the expanded and collapsed desktop Overview in Light Map Focus variant 2. The independent Interactive Map verification pins the exact nodes and exports. [Historical verification](../archive/2026-12-11-interactive-map/verification.md#эталон-и-воспроизведение)

| State | Figma frame | Existing 1440 × 1000 export | SHA-256 |
| --- | --- | --- | --- |
| Expanded | [Overview expanded, 3:272](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-272) | [PNG](../archive/2026-12-11-interactive-map/evidence/design-verify-2026-12-11/figma-expanded.png) | `de769c6178b32aec7f345151dfc2567b69bd7417a1656589a4424778ad2cdb99` |
| Collapsed | [Overview collapsed, 3:1385](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-1385) | [PNG](../archive/2026-12-11-interactive-map/evidence/design-verify-2026-12-11/figma-collapsed.png) | `7ca42a40795e76ab61d117bbd14b79db8cf36980e969c5a97cf794f5cde1cfd9` |

Both live metadata requests in the read-only Figma MCP session returned the Starter-plan call limit. The archived exports remain available. They establish rendered dimensions and appearance, with no verified live version ID or inspect properties from this session. The active Overview row is visible. Historical Analytics active, hover, focus, toggle and current account states are absent from these frames.

## Comparison at the base revision

Current values below are from stylesheet and component inspection. Reference values are observed in the PNG and prior archive, in the 1× reference viewport. The browser measurements of the candidate are due after implementation.

| Area | Reference evidence | Current shell |
| --- | --- | --- |
| Panel | Expanded 224 px and collapsed 80 px. Flat surface RGB `#151D29` in both PNGs. | `md:w-60` (240 px) or `md:w-20` (80 px), `surface` `#111A2C`, 12 px desktop padding and right border. |
| Active row | Expanded row bounds 192 × 42 px at x=16, y=138 for Overview. Collapsed row 48 × 42 px at x=16, same y. Flat active fill samples `#273547`. | 40 px high, 8 px radius, 40 px square when collapsed. Active fill `#17223A`. Previous verification already established that the 80 px rail centers existing glyphs. |
| Brand, labels and icons | Expanded wind mark and lowercase wordmark with prominent visual hierarchy, grid Overview icon and trend-style Analytics icon, muted inactive foreground. | CloudSun appears as brand and Overview icon; analytics uses BarChart3. Brand is 16 px semibold, route labels 14 px with shared system typography. |
| Separators and footer | Expanded separators at y=358 and y=895, beginning at x=24 and ending before x=200, sampled fill `#324052`. First separator belongs to the mock favorites section; the lower separator precedes the account region. Collapsed footer is a simple avatar cue. | Existing account area has a top border and bottom placement. It also exposes actions, simulation label, and loading/error text beyond the reference. |

Exact font family, style, line height, icon stroke and component radii cannot be authenticated from the raster alone. Rendered color samples describe the export, rather than the underlying Figma variables. Account area has a functional priority over exact footer bounds when its states need more room.

## Decisions for review

- **SFA-Q-001 — Reference handoff.** Confirm the pinned repository PNGs may be used for desktop rendered comparisons during the MCP limit. For exact editable typography, color styles and geometry, provide read-only Inspect/Dev Mode access to sidebar layers in `3:272` and `3:1385`, or export both frames as native 1440 × 1000 1× PNGs with a sidebar Inspect handoff listing font family/size/weight/line height, colors, spacing, radii and icon dimensions. If a newer approved revision exists, provide node URLs and its version or export date. Where exact properties remain unavailable, record the comparison limit.
- **SFA-Q-002 — Scope adaptations.** Confirm compact flow for the existing two links with the reference row spacing and account separator, without placeholders for Weather Map, Weather Alerts, Favorites or Settings. Keep the existing route labels, working toggle and synthetic account footer. Apply the comparable active visual style to either route and the shared accessible interaction treatment to states absent from the reference. Approve these adaptations before the technical plan fixes their details.

## Trace

| Requirement | Acceptance | Baseline |
| --- | --- | --- |
| FFE-SHELL-008 | SFA-FE-AC-001–003 | Approved Light Map Focus variant 2; FFE-SHELL-003/006; archived Overview comparison |
| FFE-SHELL-009 | SFA-FE-AC-004–006 | FFE-SHELL-001–007; AF-FE-AC-003–004, 012–016, 019; HAF-FE-AC-025–026 |
| FFE-SHELL-010 | SFA-FE-AC-007–008 | WOV-REQ-007 and the existing Design Compliance VERIFY workflow; archived reference exports |

Use `apps/web/src/components/layout/app-shell.tsx`, `apps/web/src/features/auth/account-area.tsx` and `apps/web/src/index.css` as the current presentation baseline. Start browser coverage from the existing app sidebar checks and Playwright Overview, Analytics and standard-build account cases. Compare both desktop states at 1440 × 1000 and check behavior at 820 × 1180 and 390 × 844. For comparison isolate the sidebar, including its extents and axis; use app captures, computed styles and reference crops together. The old PNGs show the original mockup. No new visual PASS is claimed here.
