# Supabase Database Security Summary

## 1. Tables & Row Level Security (RLS)
All 14 tables in `public` have `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` enabled with **zero** `anon` or `authenticated` policies (deny-by-default):

1. `public.workspaces`
2. `public.pods`
3. `public.employees`
4. `public.processes`
5. `public.brands`
6. `public.calendars`
7. `public.brand_process_rules`
8. `public.coverage_overrides`
9. `public.assignments`
10. `public.leaves`
11. `public.holidays`
12. `public.workspace_settings`
13. `public.roster_months`
14. `public.activity_log`

All database reads and writes run exclusively server-side in Next.js API route handlers using `SUPABASE_SERVICE_ROLE_KEY`. The `anon` / publishable key is never used.

## 2. Functions & Grants
- `public.save_workspace(uuid, integer, jsonb)`: `SECURITY INVOKER`, `SET search_path = public, pg_temp`, `EXECUTE` revoked from `PUBLIC`, `anon`, and `authenticated`, granted only to `service_role`.
- `public.purge_old_workspaces(integer)`: `SECURITY INVOKER`, `SET search_path = public, pg_temp`, `EXECUTE` revoked from `PUBLIC`, `anon`, and `authenticated`, granted only to `service_role`.

## 3. Manual Dashboard Checks
1. In **Supabase -> Database -> Tables**, confirm every table shows the **RLS Enabled** badge with 0 permissive policies.
2. In **Supabase -> SQL Editor**, run `supabase/migrations/0002_harden_functions.sql` if you applied `schema.sql` prior to this audit.
3. In **Supabase -> Project Settings -> Data API**, optionally restrict exposed schemas or leave PostgREST enabled (safe because RLS denies all `anon`/`authenticated` rows and RPC execute is revoked).
4. Periodically run `SELECT public.purge_old_workspaces(30);` in SQL Editor to remove stale visitor workspaces.
