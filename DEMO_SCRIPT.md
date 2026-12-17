# ROSTER-IQ — Demo Video Script (4:30)

- **0:00 – 0:30 | Problem & Architecture Overview**
  - Open `/` (`ROSTER-IQ` landing) and click **Open workspace** -> `/overview`.
  - Explain the core idea: demand (`OperatingCalendar` + `BrandProcessRule`) is separated from supply (`Employee` schedules + leaves + `isPrimary` vs. backup assignments).
  - Point to the January 2027 baseline: 32 employees, 5 pods, 25 brands (80% single-owner), 890 demand slots, 4 intentional baseline HARD conflicts.

- **0:30 – 1:15 | Navigating the Roster Matrix (`/roster`)**
  - Switch to `/roster` (`Company` view, sticky headers, mono codes `W`, `WO`, `PH`, `L`, `CO`).
  - Toggle to `Brand` view and show `Aura Naturals` Monday override (3 specialists) vs. single-owner brands with same-pod backups.
  - Click a cell to open the edit drawer and show manual override + `Reset` / `Undo`.

- **1:15 – 2:30 | Scenario 1: Single-Specialist Multi-Process Leave & Bulk Cover Plan**
  - Return to `/overview`, run **Scenario 1** (adds an approved leave for **Ananya Sharma** on **Wed 13 Jan 2027**, sole owner of `Kaveri Botanics` CS & ACC).
  - Show the `Change impact` banner: HARD conflicts jump from `4` to `6` (2 `COVERAGE_GAP_ZERO` slots).
  - Open the conflict drawer, show both single-slot backups and the bulk **Cover Plan** ("Cover all 2 affected slots with Aarav Deshmukh"), click **Apply plan**.
  - Show HARD conflicts return to `4`, then press `Ctrl+Z` (Undo) to revert to `6` and `Ctrl+Shift+Z` (Redo) back to `4`.

- **2:30 – 3:30 | Scenario 2: Multi-Brand Ripple Gap (`/conflicts`)**
  - Run **Scenario 2** on `/overview` or inspect **Karthik Rao**'s leave on **Tue 19 Jan 2027** in `/conflicts`.
  - Show `MULTI_BRAND_RIPPLE_GAP` across `Nizam Coffee` and `Deccan Roasters`, plus the `"Show informational notices"` toggle for `COMP_OFF_ELIGIBLE`.
  - Apply the bulk `COVER_PLAN` to close both brand gaps in one atomic step.

- **3:30 – 4:10 | Rules, Calendars, and CSV Export (`/rules`, `/leaves`, `/roster`)**
  - Briefly show `/rules` (`STRICT` vs. `OVERRIDE_WITH_WARNING`) and `/leaves` (add/approve/reject leave).
  - Show CSV export on `/roster` (formula-injection hardened) and the top-bar sync chip (`Saved` / `Offline: saved in this browser only`).

- **4:10 – 4:30 | Testing & Wrap-Up**
  - Mention `npm test` (47 tests across integrity, engine invariants, store undo/redo, and persistence) and `200×80` generation+validation in ~105 ms.
