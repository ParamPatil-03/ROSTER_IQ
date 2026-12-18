# ROSTER-IQ — Smart Roster Management System

**ROSTER-IQ** (*Rule-driven Operations Scheduling & Team Eligibility Resolver*) is a deterministic monthly roster scheduling, coverage validation, and conflict-resolution system built for **Datastraw Ops**. It manages **32 specialists** across **5 operational pods**, **4 core processes** (`CS`, `ACC`, `RET`, `NDR`), and **25 D2C brands** (with an 80% single-owner / 20% multi-specialist split).

> **Core design principle:** A brand/process's **operating calendar** (demand: *when coverage is required*) is modeled independently from an individual specialist's **working schedule** (supply: *when that person works, rests, or is on leave*). A roster is valid only when supply meets demand on every open slot without silently violating hard constraints.

---

## Table of Contents
1. [The Problem & Design Philosophy](#1-the-problem--design-philosophy)
2. [System Architecture](#2-system-architecture)
3. [Domain & Data Model](#3-domain--data-model)
4. [Scheduling Engine Algorithm](#4-scheduling-engine-algorithm)
5. [Conflict Catalogue & Single-Path Repair](#5-conflict-catalogue--single-path-repair)
6. [Demo Dataset (`2027-01`) & Modeling Assumptions](#6-demo-dataset-2027-01--modeling-assumptions)
7. [Persistence, Concurrency & Security Architecture](#7-persistence-concurrency--security-architecture)
8. [Application Routes & UI Features](#8-application-routes--ui-features)
9. [Repository Structure](#9-repository-structure)
10. [Local Setup, Scripts & Deployment](#10-local-setup-scripts--deployment)
11. [Tell Us How You Think (Engineering Q&A)](#11-tell-us-how-you-think-engineering-design-qa)

---

## 1. The Problem & Design Philosophy

Manual roster spreadsheets break quickly in multi-brand D2C operations:
- **Non-uniform brand teams:** ~80% of brands have a single dedicated specialist handling all processes for that brand; ~20% have 2–3 specialists split across processes or sharing high-volume processes.
- **Heterogeneous operating calendars:** A brand's Customer Support (`CS`) may run 365 days/year while its `NDR` process runs Mon–Sat excluding public holidays. Some weekdays require higher minimum headcounts (e.g., Monday surges).
- **Cross-brand ripple effects:** A single specialist assigned to multiple brands taking one day of leave or a weekly off can create coverage gaps across multiple clients simultaneously.

ROSTER-IQ treats this as a **constraint-driven scheduling and verification problem**, not a calendar UI:
1. **Demand vs. Supply Separation:** Client SLAs (`OperatingCalendar`, `BrandProcessRule`, `CoverageOverride`) never assume employee shifts; employee availability (`weeklyOffDays`, `LeaveRecord`, `maxDailyWorkload`) never hardcodes client calendars.
2. **Hard Constraints vs. Soft Preferences:** Hard constraints (`COVERAGE_GAP_ZERO`, `COVERAGE_UNDER_MINIMUM`, `LEAVE_CONFLICT`, `DOUBLE_BOOKING_OVERLAP`, `MULTI_BRAND_RIPPLE_GAP`, etc.) are never silently bypassed. Soft preferences (`preferredOffDays`, fair off spread, cross-cover usage) produce `SOFT` warnings without blocking generation.
3. **Zero Silent Failures:** Every mutation (`ADD_LEAVE`, `MANUAL_CELL_EDIT`, `COVER_SLOT`, `COVER_PLAN`, `UPDATE_MIN_HEADCOUNT`, etc.) is validated atomically through one `applyChange` pipeline and surfaces a live `ChangeImpactBanner` showing exact conflicts raised and resolved.

---

## 2. System Architecture

```mermaid
flowchart LR
  UI["Next.js App Router UI (/overview, /roster, /conflicts, /team, /brands, /rules, /leaves, /assumptions, /settings)"] --> Store["Zustand Store + 50-Step Undo/Redo (src/store/rosterStore.ts)"]
  Store --> Engine["Pure UTC Scheduling Engine (src/engine/: demand, availability, weeklyOffs, generate, validate, backups, coverPlans, changes, coverage)"]
  Store --> Repo["ResilientRepository (600ms debounce, backoff retry, pagehide flush)"]
  Repo -->|Primary| API["Next.js API (/api/workspace, /api/workspace/reset, /api/health)"]
  Repo -->|Fallback| LS["Browser localStorage (Offline / no-DB mode)"]
  API -->|Service Role + Zod + Integrity Check| DB[("Supabase Postgres + RLS Deny-by-Default + save_workspace RPC")]
```

### Architectural Layers
1. **Pure Scheduling Engine (`src/engine/`):** Zero imports from React, Next.js, DOM APIs, `src/mock/`, or Supabase. Uses pure `Date.UTC` arithmetic (`src/engine/dates.ts`) and forbids `Math.random`, `Date.now`, and argument-less `new Date()` (enforced by static purity tests).
2. **Reactive Store & Undo/Redo (`src/store/rosterStore.ts`):** Holds organization config + generated month rosters, detects staleness (`computeOrgInputHash`) whenever rules/calendars/assignments change, maintains a capped 50-snapshot undo/redo stack and 200-entry activity log, and provides `ResilientRepository` synchronization.
3. **Server-Side Persistence (`src/app/api/**`, `src/lib/supabase/`, `src/lib/workspace/`):** Each browser session receives an isolated `roster_iq_ws` `httpOnly` UUID v4 cookie. All database access happens server-side via `SUPABASE_SERVICE_ROLE_KEY`. Conflicts are **never stored in Postgres**—they are deterministically recomputed via `validateRoster` on load so stale conflicts are impossible.

---

## 3. Domain & Data Model

All core types live in [src/engine/types.ts](src/engine/types.ts):

### Demand Side (When coverage is needed)
- **`OperatingCalendar`**: Defines `workingWeekdays` (`0` = Sun … `6` = Sat) and `excludePublicHolidays`.
- **`BrandProcessRule`**: Connects a `brandId` + `processId` + `calendarId` with base `minHeadcount` and `workloadUnits` (default `1`).
- **`CoverageOverride`**: Per-rule headcount overrides with strict precedence: `SPECIFIC_DATE` > `WEEKDAY` > base `minHeadcount` (`0` means closed on that date).
- **`DemandSlot`**: Expanded per `(date, brandId, processId)` for open days only.

### Supply Side (Who can work)
- **`Pod`**: Operational team (`pod-alpha` … `pod-epsilon`) with a `leadEmployeeId` who belongs to that pod.
- **`Employee`**: Includes `podId`, `isPodLead`, `active`, `weeklyOffMode` (`"FIXED"` | `"FLEXIBLE"`), `weeklyOffDays`, `preferredOffDays`, `maxWorkingDaysPerWeek`, and `maxDailyWorkload` (default `3`).
- **`EmployeeAssignment`**: Maps `employeeId` ↔ `brandId` ↔ `processId` with `isPrimary: boolean`:
  - `isPrimary = true`: Regular owner allocated daily in Pass 1.
  - `isPrimary = false`: Backup/floater allocated in Pass 2 **only** when a slot remains below `requiredHeadcount`.
- **`LeaveRecord`**: Date ranges (`startDate`..`endDate`) of type `PLANNED_LEAVE`, `COMP_OFF`, or `UNAVAILABLE` with status `APPROVED`, `PENDING`, or `REJECTED`. Only `APPROVED` records block availability; overlaps resolve as `UNAVAILABLE > PLANNED_LEAVE > COMP_OFF`.
- **`PublicHoliday`**: Active holiday dates (`isActive: boolean`).

### Schedule & Audit Output
- **`EngineRosterEntry`**: Per `(employeeId, date)` status (`WORKING`, `WEEKLY_OFF`, `PUBLIC_HOLIDAY`, `PLANNED_LEAVE`, `COMP_OFF`, `UNAVAILABLE`), `allocations: { brandId, processId, isCover? }[]`, `isManualOverride`, and `compOffEligible`.
- **`EngineConflict`**: Deterministic `id` (built from `ruleCode + date + brandId + processId + sorted employeeIds`), `severity` (`HARD` | `SOFT`), plain-English `explanation`, and `suggestedResolutions`.

---

## 4. Scheduling Engine Algorithm

`generateRoster(input, month)` in [src/engine/generator.ts](src/engine/generator.ts) executes in deterministic steps:

1. **Demand Expansion (`expandDemand`):** Iterates every UTC date in `month` and every active `BrandProcessRule` (for active brands). Skips non-working weekdays and active public holidays (when `excludePublicHolidays` is true). Applies `SPECIFIC_DATE` > `WEEKDAY` > `minHeadcount` overrides; skips `0`-headcount days. Output sorted by `(date, brandId, processId)`.
2. **Availability Resolution (`computeAvailability`):** Expands approved leave/comp-off/unavailability ranges for active employees (inactive employees are excluded).
3. **Weekly-Off Planning (`planWeeklyOffs`):**
   - `FIXED` employees receive their configured `weeklyOffDays`.
   - `FLEXIBLE` employees are processed scarcest-first (fewest peers on their brands) per Monday–Sunday week, picking `minWeeklyOffsPer7Days` days (scaled by `floor(daysInPartialWeek / 7 * minWeeklyOffs)` at month edges) maximizing coverage slack, with tie-breaks: preferred off days → streak avoidance → spreading same-brand peers → earliest date.
4. **Baseline Daily Status:** Hard-unavailable → that status; else weekly off → `WEEKLY_OFF`; else active public holiday → `PUBLIC_HOLIDAY` (default off, pullable for 365-day brands); else `WORKING`. If a holiday falls on an employee's weekly off, it counts as `WEEKLY_OFF`.
5. **Two-Pass Scarcity-First Daily Allocation:**
   - Slots are ordered most-constrained first (fewest eligible available specialists).
   - **Pass 1 (Primary):** Allocates `WORKING` employees with `isPrimary = true` respecting `maxDailyWorkload`.
   - **Pass 2 (Backups):** For slots still under `requiredHeadcount`, allocates `WORKING` employees with `isPrimary = false` (fewest allocated units → fewest days worked → `id`).
   - **Holiday / Override Pulling:** If still under minimum, pulls `PUBLIC_HOLIDAY` employees assigned to that slot (marking `compOffEligible = true`). Weekly-off employees are **never** auto-pulled in `STRICT` mode; only in `OVERRIDE_WITH_WARNING` mode (raising a `SOFT` `WEEKLY_OFF_OVERRIDDEN`).
6. **Full Validation (`validateRoster`):** Runs the complete rule auditor on the generated entries so generator conflicts and validator conflicts are guaranteed identical.

---

## 5. Conflict Catalogue & Single-Path Repair

### Hard Rules (`HARD`)
| Rule Code | Meaning |
| --- | --- |
| `COVERAGE_GAP_ZERO` | Open demand slot has `0` working specialists allocated. |
| `COVERAGE_UNDER_MINIMUM` | Open demand slot has fewer specialists than `requiredHeadcount`. |
| `LEAVE_CONFLICT` | Specialist is marked `WORKING` on a date with an `APPROVED` leave, comp-off, or unavailability. |
| `DOUBLE_BOOKING_OVERLAP` | Specialist's daily allocated `workloadUnits` exceed their `maxDailyWorkload` cap. |
| `MULTI_BRAND_RIPPLE_GAP` | One specialist's absence causes coverage gaps across 2+ brands on the same date. |
| `NON_OPERATING_DAY_ASSIGNMENT` | Specialist is allocated to a brand/process on a closed calendar day. |
| `UNASSIGNED_ALLOCATION` | Specialist is allocated to a brand/process they are not permanently assigned to (without `isCover: true`). |
| `ROSTER_INCOMPLETE` | An active specialist is missing a roster entry for a date in the month. |

### Soft Rules & Informational Notices (`SOFT`)
| Rule Code | Meaning |
| --- | --- |
| `WEEKLY_OFF_OVERRIDDEN` | Specialist scheduled to work on their weekly off (`OVERRIDE_WITH_WARNING` or manual cover). |
| `PREFERRED_OFF_VIOLATED` | Specialist scheduled to work on one of their `preferredOffDays`. |
| `INSUFFICIENT_WEEKLY_OFFS` | Fewer than `minWeeklyOffsPer7Days` offs in a full Mon–Sun week. |
| `CONSECUTIVE_DAYS_EXCEEDED` | Working streak exceeds `maxConsecutiveWorkingDays`. |
| `UNFAIR_OFF_DISTRIBUTION` | Pod off-day spread exceeds `unfairOffThreshold`. |
| `CROSS_COVER_USED` | Specialist covering a brand/process they are not permanently assigned to (`isCover: true`). |
| `COMP_OFF_ELIGIBLE` | Informational notice when a specialist works on an active public holiday (excluded from the Soft Warnings badge by default behind a toggle on `/conflicts`). |

### Date-Scoped `COVER_SLOT` & Bulk `COVER_PLAN`
- **Single-slot repair (`COVER_SLOT`):** Attaches `{ brandId, processId, isCover: true }` to **one** specialist's entry on **one** date without mutating permanent `EmployeeAssignment` records.
- **Multi-slot / multi-brand bulk repair (`findCoverPlans` + `COVER_PLAN`):** When one absence affects multiple slots on the same date (e.g., Ananya Sharma owning both `CS` and `ACC` for `Kaveri Botanics`, or Karthik Rao spanning `Nizam Coffee` + `Deccan Roasters`), `findCoverPlans` evaluates 1-specialist and 2-specialist combinations using the **exact same `applyCoverSlotToEntries` helper** used by `applyChange`, applying the entire plan as one atomic undoable step.

---

## 6. Demo Dataset (`2027-01`) & Modeling Assumptions

- **Target month:** `DEMO_MONTH = "2027-01"` (January 2027, 31 days).
- **Scale:** 32 employees, 5 pods (1 lead per pod belonging to that pod), 25 brands (`80.0%` single-owner, `20.0%` multi-specialist), 4 processes (`CS`, `ACC`, `RET`, `NDR`).
- **Demand & Baseline:** `890` total demand slots; `4` intentional baseline `HARD` conflicts (e.g., Deepak Chauhan's approved leave on `2027-01-12` for `Banyan Pet Care`, and Karthik Rao's approved leave on `2027-01-19` causing a `MULTI_BRAND_RIPPLE_GAP` across `Nizam Coffee` and `Deccan Roasters`).
- **Synthetic Data Notice:** All employee names, emails, brand names, and leave records are fictional demo data — no real-world personal data (PII) is stored.
- **Workspace Retention:** Stale visitor workspaces can be purged via `SELECT public.purge_old_workspaces(30);` in Supabase.

All 8 operational policy decisions (`asm-01` through `asm-08`) are documented in the app on `/assumptions` and stored in `MOCK_ASSUMPTIONS` ([src/mock/data.ts](src/mock/data.ts)).

---

## 7. Persistence, Concurrency & Security Architecture

- **Private Per-Visitor Workspaces:** On first visit, `GET /api/workspace` mints a `crypto.randomUUID()` v4 token stored in an `httpOnly`, `SameSite=Lax`, `Secure` (in production) cookie (`roster_iq_ws`), seeded automatically from the demo dataset. Workspace IDs in query params, headers, or request bodies are ignored.
- **Server-Side Supabase Only:** `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are read exclusively on the server (`src/lib/supabase/env.ts`, guarded by `import "server-only"` in `src/lib/supabase/server.ts`). The browser communicates only with `/api/workspace`, `/api/workspace/reset`, and `/api/health`.
- **Database Hardening (`supabase/schema.sql` + `0002_harden_functions.sql`):**
  - All 14 `workspace_id`-scoped tables have `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` with **zero** `anon` or `authenticated` policies (deny-by-default), `ON DELETE CASCADE` foreign keys, indexes on `workspace_id`, and `CHECK` constraints.
  - `save_workspace` and `purge_old_workspaces` run as `SECURITY INVOKER` with `SET search_path = public, pg_temp` and `EXECUTE` revoked from `PUBLIC`, `anon`, and `authenticated` (granted only to `service_role`).
- **API Route Guards (`src/lib/workspace/security.ts`):**
  - Origin / `Sec-Fetch-Site` CSRF checks (`403`), `Content-Type: application/json` (`415`), `2 MB` body cap pre-checked on `Content-Length` and stream (`413`), prototype-pollution / depth / null-byte JSON inspection (`400`), strict Zod schemas (`src/lib/workspace/schema.ts`), server-side referential integrity validation (`422`), optimistic concurrency (`409` with latest state for Reload/Overwrite), per-IP & per-workspace sliding-window rate limits with `Retry-After` (`429`), and `Cache-Control: no-store` + `X-Content-Type-Options: nosniff`.
- **Resilient Client Sync (`src/store/repository.ts`):** `ResilientRepository` writes every edit immediately to `localStorage` (schema-validated on read), debounces `PUT /api/workspace` saves (`600 ms`), flushes on `visibilitychange` / `pagehide`, retries with exponential backoff, awaits any in-flight reset before saving, and exposes a live status chip (`Loading...` / `Saved` / `Saving...` / `Offline: saved in this browser only` / `Sync conflict`).
- **Frontend & Export Hardening:** Strict Content-Security-Policy, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `poweredByHeader: false`, `productionBrowserSourceMaps: false`, `ErrorBoundary` + `error.tsx` + `global-error.tsx` + `not-found.tsx`, `HydrationGate` (prevents seed-data flash on refresh), and CSV formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r` prefixed with `'`).

---

## 8. Application Routes & UI Features

| Route | Purpose |
| --- | --- |
| `/` | Landing showcase with lazy-loaded Three.js backdrop (`prefers-reduced-motion` and no-WebGL dark fallback), navigation to workspace routes, and `Open workspace` CTA. |
| `/overview` | Operations KPI strip, month coverage heatmap, interactive **Scenario 1 & 2** demos, unresolved hard conflicts table, pod coverage bars, and brands-at-minimum list. |
| `/roster` | Primary monthly matrix (`Company`, `Pod`, `Brand`, `Process`, `Employee` views), sticky axes, coverage matrix footer, formula-safe CSV export, and cell-edit drawer. |
| `/conflicts` | Full conflict audit (`HARD` / `SOFT` + `"Show informational notices"` toggle), group-by (`Date` / `Brand` / `Employee`), ripple impact, and single-slot / bulk `COVER_PLAN` repair drawer. |
| `/team` | Employees and Pods directory with search, filters, and add/edit drawer. |
| `/brands` | Master/detail Brand & Process configuration, calendar assignments, primary/backup allocations, and headcount overrides. |
| `/rules` | Operating calendars, weekday/date overrides, and `STRICT` vs. `OVERRIDE_WITH_WARNING` toggles. |
| `/leaves` | Planned leaves, comp-offs, and public holidays management. |
| `/assumptions` | Centered 880px searchable, categorized documentation of all system assumptions with collapsible rationale. |
| `/settings` | Organization defaults, publish guardrails, and per-visitor **Reset demo data** button. |

---

## 9. Repository Structure

```text
├── public/landing-pages/        # Three.js runtime & Kage WebGL world script (used exclusively by /)
├── scripts/
│   ├── db-check.ts              # Live Supabase seed/save/cleanup verification
│   ├── engine-demo.ts           # CLI walkthrough of baseline stats, Scenario 1 & backups
│   └── preflight.mjs            # Full CI/pre-deploy gate (tsc, lint, vitest, audit, build, leak scan)
├── supabase/
│   ├── migrations/              # 0001_init.sql, 0002_harden_functions.sql
│   └── schema.sql               # Full idempotent schema for Supabase SQL Editor
├── src/
│   ├── app/                     # App Router pages, error/not-found boundaries, robots.ts, icon.svg, /api/*
│   ├── components/              # AppShell, TopBar, HydrationGate, Drawer, ConfirmDialog, RosterGrid, etc.
│   ├── engine/                  # Pure UTC scheduling, validation, backups, coverPlans, coverage & tests
│   ├── lib/
│   │   ├── supabase/            # Server-only Supabase client & Zod env validation
│   │   └── workspace/           # Zod schemas, DB row mappers, security/integrity checks, rate limiter & tests
│   ├── mock/                    # January 2027 seed dataset, lookup helpers & integrity tests
│   └── store/                   # Zustand store, ResilientRepository, CSV export & store tests
└── start-roster-iq.bat          # Windows one-click local launcher
```

---

## 10. Local Setup, Scripts & Deployment

### Prerequisites
- **Node.js `>= 22`** (matches `.nvmrc` and `package.json` `engines`)
- Optional for cloud persistence: a free [Supabase](https://supabase.com) project (otherwise the app automatically runs in `localStorage` offline mode)

### Local Quick Start
```bash
npm install
cp .env.example .env.local   # Optional: add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
npm run dev
```
Or on Windows, double-click `start-roster-iq.bat`.

### Available Scripts
- `npm run dev` — Start local development server on `http://localhost:3000`.
- `npm run build` / `npm run start` — Production build and server.
- `npm test` — Run all **69** Vitest unit, property, adversarial security, and component tests.
- `npm run lint` — ESLint check (0 warnings).
- `npm run engine:demo` — Run the CLI engine demo against the January 2027 dataset.
- `npm run db:check` — Verify live Supabase connectivity, seeding, `save_workspace` RPC, and cleanup.
- `npm run preflight` — Full release gate (`tsc`, `eslint`, `vitest`, `npm audit --omit=dev --audit-level=critical`, `next build`, and `.next/static` secret-leak scan).

### Deploying to Supabase + Vercel
1. Run `supabase/schema.sql` in the **Supabase SQL Editor**.
2. Import the repository into **Vercel** and set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (server-side only, never `NEXT_PUBLIC_`) under **Project Settings → Environment Variables**.
3. After deploying, verify `/api/health` returns `{"ok":true,"database":{"configured":true,"reachable":true}}`.

---

## 11. Tell Us How You Think (Engineering Design Q&A)

1. **How did you model employees, brands, processes, pods, and their relationships?**
   Employees belong to a `Pod` (each with a `leadEmployeeId` inside that pod). Brands belong to a `Pod` and define `BrandProcessRule` rows linking `(brandId, processId, calendarId, minHeadcount)` plus optional `CoverageOverride` rules (`SPECIFIC_DATE > WEEKDAY`). Many-to-many `EmployeeAssignment` records connect `(employeeId, brandId, processId)` with an `isPrimary` flag separating dedicated owners from on-demand backup floaters.

2. **How does your system generate a roster and determine whether it satisfies the required constraints?**
   `expandDemand(input, month)` converts active rules, calendars, holidays, and overrides into sorted `DemandSlot[]`. `computeAvailability` expands approved leaves (`UNAVAILABLE > PLANNED_LEAVE > COMP_OFF`), `planWeeklyOffs` assigns `FIXED` or scarcity-ordered `FLEXIBLE` offs, and `generateRoster` allocates specialists in two passes (primary first, backups second) within `maxDailyWorkload`. Finally, `validateRoster` checks every demand slot and employee entry against all `HARD` and `SOFT` rules so zero invalid slots go unflagged.

3. **How did you handle the difference between single-resource brands and brands with multiple employees?**
   The engine makes no structural split—it evaluates each `(brandId, processId)` demand slot and allocates `isPrimary = true` specialists in Pass 1 and `isPrimary = false` backups in Pass 2. Single-owner brands (~80%) naturally route all processes to their dedicated owner on working days and pull same-pod backups only when that owner is off or on leave; multi-specialist brands (~20%) allocate separate specialists per process or stack multiple specialists onto shared high-headcount processes (e.g., `Aura Naturals` Monday minimum of 3).

4. **What happens when an employee manages all processes for a brand but is unavailable on a required working day?**
   In default `STRICT` mode, the specialist's approved leave or weekly off is respected and `validateRoster` raises `HARD` `COVERAGE_GAP_ZERO` conflicts for every open process slot that day (plus `MULTI_BRAND_RIPPLE_GAP` if multiple brands are affected). `findCoverPlans` then simulates 1- and 2-person same-pod replacements using the exact same `applyCoverSlotToEntries` helper as `applyChange`, proposing an atomic date-scoped `COVER_PLAN` that closes all affected slots in one undoable step.

5. **How does your system handle conflicting requirements or insufficient staffing?**
   It never silently invents capacity or hides deficits. Every shortfall becomes an explicit `HARD` conflict (`COVERAGE_GAP_ZERO` or `COVERAGE_UNDER_MINIMUM`) naming the brand, process, date, and each assigned specialist's status. Ops managers can either apply a date-scoped backup/`COVER_PLAN`, toggle `OVERRIDE_WITH_WARNING` (which converts auto-pulled weekly offs into `SOFT` `WEEKLY_OFF_OVERRIDDEN` warnings), or publish with a mandatory operational sign-off note.

6. **Which parts of the process did you automate, and which did you leave under human control? Why?**
   **Automated:** UTC calendar expansion, availability locking, scarcity-first weekly-off & two-pass shift allocation, full conflict/ripple auditing, and ranked backup/cover-plan simulation—because humans shouldn't manually cross-check 890 monthly slots. **Human-controlled:** approving leaves, deciding when to override a weekly off (`STRICT` vs. `OVERRIDE_WITH_WARNING`), choosing which backup covers an unexpected gap (`Apply plan`), and signing off to publish with open `HARD` conflicts—because client SLAs and employee wellbeing require human accountability.

7. **If the company doubled its team and brand count, what would you change about your solution?**
   Engine benchmarks already show `200 × 80` running in `~151 ms` and `500 × 300` in `~2.26 s`, so the pure engine scales well past 2× (`64 × 50`). At 10×+ scale, I would: (a) move `save_workspace` from full-workspace row replacement to granular entity-level diffs/mutations to shrink payload sizes, (b) add indexed month pagination & virtualized rows in the `/roster` matrix, and (c) replace in-memory rate limiting with Redis/Upstash for multi-region quota enforcement.

8. **If you had one additional week to work on this, what would you improve first?**
   First, add explicit shift windows (`Morning` / `Afternoon` / `Night`) on `BrandProcessRule` alongside daily workload units so overlapping time-of-day shifts are modeled natively. Second, add cross-month streak continuity (reading the last 6 days of month *M−1* when planning month *M*). Third, add Pod Lead approval workflows and automated Slack/webhook notifications when a published roster changes.
