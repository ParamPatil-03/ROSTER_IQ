# ROSTER-IQ — Smart Roster Management System

**ROSTER-IQ** is a deterministic monthly roster scheduling, coverage validation, and conflict-resolution system built for **Datastraw Ops** (32 specialists across 5 pods and 25 D2C brands).

> **Core design principle:** A brand/process's **operating calendar** (demand: when coverage is required) is modeled independently from an individual specialist's **working schedule** (supply: when that person works, rests, or is on leave). A roster is valid only when supply meets demand on every open slot without violating hard constraints.

---

## Architecture

```mermaid
flowchart LR
  UI["Next.js App Router UI (/overview, /roster, /conflicts, /team, /brands, /rules, /leaves)"] --> Store["Zustand Store + Undo/Redo (rosterStore.ts)"]
  Store --> Engine["Pure Scheduling Engine (src/engine/: dates, demand, availability, weeklyOffs, generate, validate, backups, coverPlans, coverage)"]
  Store --> Repo["ResilientRepository (600ms debounce, flush on pagehide)"]
  Repo -->|Primary| API["Next.js API (/api/workspace, /api/workspace/reset, /api/health)"]
  Repo -->|Fallback| LS["Browser localStorage (Offline mode)"]
  API -->|Service Role + Zod| DB[("Supabase Postgres + RLS + save_workspace RPC")]
```

### Key Layers
1. **Pure Engine (`src/engine/`)**: Zero React, Next.js, DOM, `Math.random`, or `Date.now` calls. All dates are UTC ISO strings (`YYYY-MM-DD`) and months are `'YYYY-MM'`.
2. **State & Undo/Redo (`src/store/`)**: Atomic `applyChange` mutations with 50-step undo/redo, staleness detection (`computeOrgInputHash`), and a live `ChangeImpactBanner` showing raised vs. resolved conflicts.
3. **Persistence (`src/lib/workspace/`, `src/app/api/`, `supabase/`)**: Per-visitor isolated workspaces via an `httpOnly` `roster_iq_ws` cookie, strict Zod validation (2 MB body cap), optimistic concurrency (`version` + `409` conflict recovery), and automatic `localStorage` fallback when offline or unconfigured.

---

## Quick Start

```bash
npm install
npm run dev
```

Or on Windows, double-click `start-roster-iq.bat`.
See [DEPLOY.md](DEPLOY.md) for Supabase + Vercel deployment instructions.

---

## Conflict Rule Catalogue

### Hard Rules (must be resolved or explicitly acknowledged before publishing)
- `COVERAGE_GAP_ZERO`: Required open slot has 0 working specialists assigned.
- `COVERAGE_UNDER_MINIMUM`: Required open slot has fewer specialists than `requiredHeadcount`.
- `LEAVE_CONFLICT`: Specialist marked `WORKING` on a date with an approved leave, comp-off, or unavailability record.
- `DOUBLE_BOOKING_OVERLAP`: Specialist's daily allocated `workloadUnits` exceed `maxDailyWorkload`.
- `MULTI_BRAND_RIPPLE_GAP`: One specialist's absence creates coverage gaps across multiple brands on the same day.
- `NON_OPERATING_DAY_ASSIGNMENT`: Specialist allocated to a brand/process on a closed date.
- `UNASSIGNED_ALLOCATION`: Specialist allocated to a brand/process they are not assigned to (without `isCover: true`).
- `ROSTER_INCOMPLETE`: Active specialist is missing an entry for a date in the month.

### Soft Rules (warnings & informational notices)
- `WEEKLY_OFF_OVERRIDDEN`: Specialist pulled in on their weekly off (only in `OVERRIDE_WITH_WARNING` mode or manual cover).
- `PREFERRED_OFF_VIOLATED`: Specialist scheduled to work on a preferred off day.
- `INSUFFICIENT_WEEKLY_OFFS`: Fewer than `minWeeklyOffsPer7Days` offs in a full Mon–Sun week.
- `CONSECUTIVE_DAYS_EXCEEDED`: Working streak exceeds `maxConsecutiveWorkingDays`.
- `UNFAIR_OFF_DISTRIBUTION`: Off-day spread across a pod exceeds `unfairOffThreshold`.
- `CROSS_COVER_USED`: Specialist covering a brand/process they are not permanently assigned to (`isCover: true`).
- `COMP_OFF_ELIGIBLE`: Informational notice when a specialist works an active public holiday (excluded from the Soft Warnings badge by default).

---

## Tell Us How You Think

1. **How did you separate demand from supply in the data model?**
   Demand is modeled via `OperatingCalendar` (working weekdays + holiday exclusion), `BrandProcessRule` (brand + process + base `minHeadcount`), and `CoverageOverride` (weekday/specific-date headcount overrides), expanded deterministically by `expandDemand(input, month)` into `DemandSlot[]`. Supply is modeled via `Employee` (weekly off pattern, workload cap), `EmployeeAssignment` (`isPrimary` vs. backup/floater), and `LeaveRecord` / `PublicHoliday`, resolved by `computeAvailability` and `planWeeklyOffs`. Neither side assumes the other's schedule.

2. **How do you distinguish hard constraints from soft preferences?**
   In `EngineSettings`, `weeklyOffMode` defaults to `'STRICT'` (weekly offs are never auto-overridden; unfilled demand becomes a `HARD` `COVERAGE_GAP_ZERO` or `COVERAGE_UNDER_MINIMUM` conflict). Preferences (`preferredOffDays`, fair off spread, cross-cover usage) produce `SOFT` warnings that never block generation and are surfaced separately from `HARD` blockers.

3. **What happens when an employee on multiple brands takes leave?**
   `validateRoster` evaluates every open slot independently, then checks if any absent employee caused gaps on 2+ brands on the same date, raising `MULTI_BRAND_RIPPLE_GAP` (for example, Karthik Rao's approved leave on Tue 19 Jan 2027 gaps both `Nizam Coffee` and `Deccan Roasters`). `findCoverPlans` proposes single- or two-specialist bulk `COVER_PLAN` fixes that cover all affected slots in one atomic undoable step.

4. **Why are non-primary (backup) assignments two-pass?**
   If backups were allocated in Pass 1 alongside primary owners, floaters would be consumed every single day even when the primary owner is working. Two-pass allocation allocates `isPrimary = true` owners first, and only pulls in non-primary backups (`isPrimary = false`) when a slot remains below `requiredHeadcount`.

5. **Why is `COVER_SLOT` date-scoped instead of mutating `assignments`?**
   Adding a permanent `EmployeeAssignment` to fix one absent day silently alters every other day of the month. `COVER_SLOT` and `COVER_PLAN` attach `isCover: true` and `isManualOverride: true` only to that specialist's `EngineRosterEntry` for that single date, preserving the rest of the month and keeping backup simulation (`findBackups` / `findCoverPlans`) identical to `applyChange`.

6. **How do you guarantee deterministic, timezone-independent scheduling?**
   `src/engine/dates.ts` uses pure `Date.UTC` arithmetic on `'YYYY-MM-DD'` strings, all engine inputs/outputs are sorted deterministically by `(date, brandId, processId)` and `employeeId`, and a static purity test in `src/engine/__tests__/engine.test.ts` fails the build if `Math.random`, `Date.now`, or `new Date()` without arguments appears anywhere in `src/engine/`.

7. **How does persistence handle multi-reviewer concurrency and offline environments?**
   Each browser receives an isolated `roster_iq_ws` `httpOnly` cookie backed by `workspace_id`-scoped tables in Supabase Postgres with RLS deny-by-default and an atomic `save_workspace(uuid, int, jsonb)` RPC. Optimistic locking (`expectedVersion`) returns `409` on concurrent tab edits with inline **Reload latest** / **Overwrite** controls, while `ResilientRepository` mirrors every edit to `localStorage` immediately and retries with exponential backoff if the database is unreachable.

8. **What were the performance and verification results?**
   On the January 2027 demo dataset (32 employees, 5 pods, 25 brands — 80.0% single-owner), `generateRoster` produces 890 demand slots with 4 baseline `HARD` conflicts (intentional pre-approved leave gaps) and `200 employees × 80 brands` generation + validation completes in ~105 ms (well under the 1,000 ms budget).
