# ROSTER-IQ — Architecture & Layout

**ROSTER-IQ** (*Rule-driven Operations Scheduling & Team Eligibility Resolver*) is a browser-based operations scheduling and conflict-detection application for Datastraw D2C operations.

## 1. Routes

| Route | Purpose |
| --- | --- |
| `/` | Landing showcase with Kage Three.js night-sanctuary backdrop (lazy-loaded after first paint, with `prefers-reduced-motion` and no-WebGL dark fallback), navigation to all workspace routes, and `Open workspace` CTA. |
| `/overview` | Operations summary strip, month coverage heatmap strip, interactive Scenario 1 & 2 demos, unresolved hard conflicts table, pod coverage bars, and brands-at-minimum list. |
| `/roster` | Primary monthly roster matrix (`Company`, `Pod`, `Brand`, `Process`, `Employee` views), sticky employee/header axes, coverage matrix footer, CSV export, and cell-edit drawer. |
| `/conflicts` | Full conflict audit table (`HARD` / `SOFT` + optional `COMP_OFF_ELIGIBLE` toggle), group-by (`Date` / `Brand` / `Employee`), ripple impact, and ranked backup / bulk cover plan drawer. |
| `/team` | Employees and Pods directory with search, filters, and add/edit drawer. |
| `/brands` | Master/detail Brand & Process configuration, calendar assignments, and headcount overrides. |
| `/rules` | Reusable operating calendars, weekday/date coverage overrides, and global Hard vs. Soft scheduling rules. |
| `/leaves` | Planned leaves, comp-offs, and public holidays management. |
| `/assumptions` | Documented operational assumptions and configuration locations. |
| `/settings` | Organization defaults, publish guardrails, and per-visitor workspace reset. |
| `/api/workspace` | `GET` / `PUT` server-side workspace load/save via `roster_iq_ws` `httpOnly` cookie, Zod validation, and optimistic locking (`409`). |
| `/api/workspace/reset` | `POST` re-seeds only the current visitor's workspace. |
| `/api/health` | `GET` reports Supabase configuration and reachability without leaking secrets. |

## 2. Directory Structure

- `src/app/` — Next.js App Router pages, error/not-found boundaries, and `/api/*` route handlers.
- `src/components/` — Reusable UI components (`AppShell`, `ErrorBoundary`, `TopBar` with sync chip, `ChangeImpactBanner`, `RosterGrid`, `Drawer` & `ConfirmDialog` with focus traps, `Toast`, etc.).
- `src/engine/` — Pure TypeScript scheduling & validation engine (`types.ts`, `dates.ts`, `demand.ts`, `availability.ts`, `weeklyOffs.ts`, `generate.ts`, `validate.ts`, `backups.ts`, `coverPlans.ts`, `changes.ts`, `coverage.ts`) with zero React/Next/Supabase/random/clock dependencies.
- `src/store/` — Zustand store (`rosterStore.ts`), `ResilientRepository` + `LocalStorageRepository` + `ApiRepository` (`repository.ts`), and formula-hardened CSV export (`csv.ts`).
- `src/lib/` — Server-side Supabase admin client (`supabase/server.ts`) and Zod schemas, DB row mappers, and rate limiter (`workspace/`).
- `src/mock/` — January 2027 demo seed (`data.ts`), lookup helpers (`helpers.ts`), and integrity tests (`__tests__/integrity.test.ts`).
- `supabase/` — Relational Postgres schema (`migrations/0001_init.sql` and `schema.sql`) with RLS deny-by-default and `save_workspace` RPC.
- `scripts/` — `preflight.mjs`, `db-check.ts`, and `engine-demo.ts`.
- `start-roster-iq.bat` — Windows one-click launcher.
