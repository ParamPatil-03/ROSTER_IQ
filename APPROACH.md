# ROSTER-IQ — Engineering Approach

## Email Summary (3 Sentences)
ROSTER-IQ models client demand (`OperatingCalendar` + `BrandProcessRule` + `CoverageOverride`) separately from specialist supply (`Employee` weekly offs, `isPrimary` vs. backup assignments, and approved leaves) inside a pure, UTC-deterministic TypeScript engine with zero UI or database dependencies. Every schedule mutation runs through a single atomic `applyChange` pipeline that recomputes conflicts, surfaces multi-brand ripple effects (`MULTI_BRAND_RIPPLE_GAP`), and simulates date-scoped `COVER_SLOT` / `COVER_PLAN` repairs before committing with 50-step undo/redo. For public deployment, each reviewer gets an isolated cookie-scoped workspace persisted via server-side Supabase RPC with optimistic locking (`409` recovery) and seamless `localStorage` fallback.

---

## Core Architectural Decisions

1. **Demand vs. Supply Separation**
   - Demand (`expandDemand`) produces `DemandSlot[]` per `(date, brandId, processId)` from each active brand-process rule's calendar and override hierarchy (`SPECIFIC_DATE > WEEKDAY > minHeadcount`).
   - Supply (`computeAvailability` + `planWeeklyOffs`) resolves approved unavailability (`UNAVAILABLE > PLANNED_LEAVE > COMP_OFF`) and plans weekly offs (`FIXED` vs. `FLEXIBLE` scarcity-ordered).
   - Two-pass daily allocation assigns `isPrimary = true` owners first and `isPrimary = false` backups only when slots remain under minimum.

2. **Explainable Conflict Detection & Single-Path Simulation**
   - `validateRoster` inspects every demand slot and employee entry, generating deterministic conflict IDs and plain-English explanations naming the brand, process, date, and specialist status.
   - `findBackups` and `findCoverPlans` simulate candidates by invoking the exact same `applyCoverSlotToEntries` helper used by `applyChange`, guaranteeing simulated conflict deltas match actual applied diffs.

3. **Zero-Stale Persistence & Safe Concurrency**
   - Conflicts are never stored in Postgres (`roster_months` stores entries and metadata only); `dbRowsToState` and `hydrateFromRepository` recompute conflicts via `validateRoster` on load.
   - Server-side `save_workspace` replaces workspace rows in one transaction and enforces `expectedVersion` optimistic concurrency.
