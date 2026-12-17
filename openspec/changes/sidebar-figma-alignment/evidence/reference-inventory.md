# SFA-TASK-01 — Reference inventory

**Status:** Produced by SFA-TASK-01 (Claude Code) on plan `5fd336417c303930c13d64bbdc2aaeab2584bb56`. Raster observations only. Inspect values are **not** available (see gaps).

## Reference identities

Verified locally with `shasum -a 256` and PNG header parsing.

| Node | File | Size | SHA-256 | Match |
| --- | --- | --- | --- | --- |
| 3:272 expanded | `openspec/changes/archive/2026-12-11-interactive-map/evidence/design-verify-2026-12-11/figma-expanded.png` | 1440 × 1000 RGBA | `de769c6178b32aec7f345151dfc2567b69bd7417a1656589a4424778ad2cdb99` | yes |
| 3:1385 collapsed | `…/figma-collapsed.png` | 1440 × 1000 RGBA | `7ca42a40795e76ab61d117bbd14b79db8cf36980e969c5a97cf794f5cde1cfd9` | yes |

## Live Figma access

- `create_session` succeeded (read-only, file `i0FXJtXZgBgX5KnSEUbeR4`).
- `get_metadata` for node 3:272 returned the **Starter plan tool-call limit**. No live metadata, variables or Inspect values were obtained.
- Consequence: all typography, icon-stroke, radius and exact color-token values below are **estimates from the raster**, not Figma-verified.

## Measured geometry (raster, CSS px at 1× = 1440 × 1000)

| Target | Expanded (3:272) | Collapsed (3:1385) | Method and confidence |
| --- | --- | --- | --- |
| Panel width | 224 (edge at x=224) | 80 (edge at x=80) | Colour change along y=500. High. |
| Panel surface | `#151D29` | `#151D29` | Solid sample at (5,500), (20,500), (100,700). High. |
| Active row bounds | x 16–207 (192 wide), y 138–179 (42 high) | x 16–63 (48 wide), height ~42 at y 138–179 | Fill run `#273547` at y=158. Width high; collapsed height from column x=60 is 141–176 because of rounded corners. Medium for collapsed height. |
| Row centre y (Overview / Analytics) | 158 / ~208 | 158 / ~208 | Pitch 50 = 42 row + 8 gap. Medium. |
| Row inset | 16 left, 16 right of panel | 16 left, 16 right of rail | Row bounds. High. |
| Rail centre axis | — | x = 40 (row 16–63 centre 39.5) | High. |
| Active fill | `#273547` | `#273547` | Solid sample. High for the raster colour, unknown Figma variable. |
| Separators | y=358 (favorites group, removed), y=895 (above account) | none | Full-width run of `#324052` px in x 30–190. Colour High, span medium. |
| Brand mark glyph | bbox ~30 × 27 px at x 25–54, y 32–58 | same | Glyph bbox, medium (wind-line mark). |
| Brand wordmark `atmos` | bbox 88 × 22 px at x 69–156, y 31–52 | not shown | Width/height imply ~30 px font (estimate, low–medium). Lowercase in artwork. |
| Overview icon | grid mark, ~18–20 px | grid mark, same position | Visual and bbox contaminated by fill. Low. |
| Analytics icon | trend line, bbox 18 × 16 px at x 31–48, y 201–216 | same | Medium. |

## Gaps (Inspect or 1× export required)

These properties are **not verified**. Each dependent AC stays incomplete until Inspect or a parameter handoff is available (SFA-DEC-001):

1. Font family, exact weights and line heights for brand, route labels and account text.
2. Exact text colours (active, inactive, muted) and icon stroke widths.
3. Corner radii of active rows and rail controls.
4. Exact separator stroke width and tokens behind `#324052`.
5. Collapsed row height (rounded-corner contamination; est. 42).
6. Absent states from the artwork: Historical Analytics active, keyboard focus, hover, toggle, account states. These use the shared accessible treatment per FFE-SHELL-009 and are **not** reference-verified.

## Approved adaptations (not deviations)

- WORKSPACE section label and favorites list are mockup-only and omitted. Their spacing is omitted as well.
- Only Overview and Historical Analytics routes. "Weather map", "Weather alerts" and "Settings" are omitted.
- Account area keeps the shipped Sign in/Sign up/Sign out and demo label. The mockup's avatar, "Artem K." and "Personal workspace" are not rendered.
- CloudSun brand and Overview icon are replaced by the reference wind mark and grid icon from the existing lucide library (`Wind`, `LayoutGrid`). Analytics uses `ChartLine` (trend-style).
