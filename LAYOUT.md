# ROSTER-IQ — Layout & UI Scaffold Overview

Status: **UI Scaffold Milestone** (`src/engine/` is intentionally a stub; all pages read static typed data from `src/mock/`).

## 1. Routes
| Route | Title | Purpose |
|---|---|---|
| `/` | Landing Gateway | Adapted Three.js WebGL interactive ROSTER-IQ landing experience (`public/landing-pages/roster-iq.html`) with 5-stage pipeline overview, cloth-shader view cards, and direct entry into the workspace |
| `/overview` | Overview | 5-metric inline status strip, 30-day worst-status heatmap, Needs Attention conflicts table, Pod coverage bars, Brands at minimum list |
| `/roster` | Roster | Segmented views (`Company`, `Pod`, `Brand`, `Process`, `Employee`), filters, sticky 32×30 `RosterGrid`, clickable cell override drawer, and daily `CoverageCell` matrix |
| `/conflicts` | Conflicts | Filterable/sortable conflicts table (`HARD`/`SOFT`), group-by switcher (`Flat`, `Date`, `Brand`, `Employee`), detail drawer with ripple impact & backup candidates |
| `/team` | Team | `Employees` & `Pods` tabs, searchable/filterable table, add/edit employee drawer, delete confirmation dialog |
| `/brands` | Brands & Processes | Master-detail brand view (`single-owner` / `multi-owner`), per-process operating calendars & minimums, master process list tab |
| `/rules` | Calendars & Rules | Reusable operating calendars with 7-day weekday strips, coverage overrides table, Hard vs. Soft policy toggles |
| `/leaves` | Leaves & Holidays | `Leaves & comp-offs` & `Public holidays` tabs with clean add drawers |
| `/assumptions` | Assumptions | Documented operational assumptions & policy decisions |
| `/settings` | Settings | Organization baseline defaults & publish gate configuration |

## 2. Reusable Components (`src/components/`)
- **Shell & Navigation:** `AppShell`, `AppContext`, `Sidebar`, `TopBar`, `MonthSwitcher`
- **Data Display & Grid:** `RosterGrid`, `PodGroupRow`, `CoverageCell`, `DataTable`, `FilterBar`, `Legend`, `EmptyState`
- **Status & Codes:** `StatusPill`, `SeverityChip`, `ConflictStatusChip`, `CodeBadge` (`W`, `WO`, `PH`, `L`, `CO`, `!`)
- **Overlays & Controls:** `Drawer` (Esc-dismissible), `ConfirmDialog`, `ToastViewport`, `SegmentedControl`

## 3. Design Tokens (`src/styles/tokens.css` & `src/app/globals.css`)
- **Typography:** `IBM Plex Sans` (UI, 14px base / 12px dense / 11px tracked headers) & `IBM Plex Mono` (dates, counts, cell codes, tabular numerals)
- **Surfaces & Borders:** Warm paper/stone palette (`--bg-app: #f7f6f3`, `--bg-surface: #ffffff`, `--bg-subtle: #f1efea`, `--border-default: #e2dfd7`, `--border-strong: #c8c3b8`)
- **Primary Accent:** Deep Teal (`--accent: #0f6e6e`, `--accent-hover: #0b5656`, `--accent-subtle: #eaf4f3`)
- **Semantic Status (always paired with text/codes):**
  - Covered / OK: Green (`--status-ok-*`)
  - At Minimum: Amber-gold (`--status-min-*`)
  - Gap / Hard Conflict: Red (`--status-gap-*`)
  - Soft Warning: Burnt orange (`--status-soft-*`, distinct from Amber)
  - Off / Leave / Holiday: Warm neutral grays (`--status-off-*`, `--status-holiday-*`) + CSS diagonal hatch / dot patterns
