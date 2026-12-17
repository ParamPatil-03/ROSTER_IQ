Subject: Datastraw Ops Engineering Assignment — ROSTER-IQ Submission

Hi [Hiring Manager / Team],

I have completed and deployed **ROSTER-IQ**, a deterministic monthly roster scheduling, coverage validation, and conflict-resolution system for D2C operations.

**Live URL:** <deployed-vercel-url>
**GitHub Repository:** <github-repo-url>
**Demo Walkthrough:** <loom-or-video-url>

### Approach Summary
ROSTER-IQ models client demand (`OperatingCalendar` + `BrandProcessRule` + `CoverageOverride`) separately from specialist supply (`Employee` weekly offs, `isPrimary` vs. backup assignments, and approved leaves) inside a pure, UTC-deterministic TypeScript engine with zero UI or database dependencies. Every schedule mutation runs through a single atomic `applyChange` pipeline that recomputes conflicts, surfaces multi-brand ripple effects (`MULTI_BRAND_RIPPLE_GAP`), and simulates date-scoped `COVER_SLOT` / `COVER_PLAN` repairs before committing with 50-step undo/redo. For public deployment, each reviewer gets an isolated cookie-scoped workspace persisted via server-side Supabase RPC with optimistic locking (`409` recovery) and seamless `localStorage` fallback.

### Quick Things to Try
1. Open `/overview` and click **Run Scenario 1** (adds an approved leave for Ananya Sharma on Jan 13, 2027), inspect the `Change impact` banner, and click **Apply plan** to resolve both `Kaveri Botanics` gaps in one atomic step (then press `Ctrl+Z` to undo).
2. Open `/conflicts` to inspect `MULTI_BRAND_RIPPLE_GAP` (Karthik Rao across `Nizam Coffee` & `Deccan Roasters`) and test ranked same-pod backup simulation.
3. Open `/roster` to browse the `32 × 31` monthly matrix across `Company`, `Pod`, `Brand`, `Process`, and `Employee` views, edit any cell, and export CSV.

Best regards,
Param
