# Deploying ROSTER-IQ (Supabase + Vercel)

ROSTER-IQ works out of the box in browser-local mode (`localStorage` fallback), and upgrades automatically to private per-visitor server persistence when connected to Supabase.

---

## 1. Create a Supabase Project & Apply the Schema

1. Go to [supabase.com](https://supabase.com) and create a new project (free tier is sufficient).
2. Open **SQL Editor** in your Supabase dashboard and click **New query**.
3. Open `supabase/schema.sql` from this repository, copy its entire contents, paste into the SQL Editor, and click **Run**.
4. Confirm the query succeeds and creates the 14 `workspace_id`-scoped tables (`workspaces`, `pods`, `employees`, `processes`, `brands`, `calendars`, `brand_process_rules`, `coverage_overrides`, `assignments`, `leaves`, `holidays`, `workspace_settings`, `roster_months`, `activity_log`) plus `save_workspace` and `purge_old_workspaces`.
5. In Supabase **Project Settings -> API**, copy:
   - **Project URL** (`SUPABASE_URL`)
   - **`service_role` secret key** (`SUPABASE_SERVICE_ROLE_KEY`)

> **Security note:** Never prefix these variables with `NEXT_PUBLIC_`. All database reads and writes happen server-side inside `/api/workspace/*` route handlers, and Row Level Security (RLS) denies all direct `anon` or `authenticated` browser access by default.

---

## 2. Local Verification (Optional)

Create a `.env.local` file in the project root (already gitignored):

```bash
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-secret
```

Run the database connectivity check:

```bash
npm run db:check
```

---

## 3. Deploy to Vercel

1. Push the repository to GitHub (verify `.env.local` is not tracked).
2. Import the repository into [vercel.com](https://vercel.com) using the Next.js framework preset.
3. Under **Project Settings -> Environment Variables**, add:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Click **Deploy**.

---

## 4. Post-Deploy Verification Checklist

1. Open `https://<your-app>.vercel.app/api/health` and confirm it returns:
   `{"ok":true,"database":{"configured":true,"reachable":true}}`
2. Open `/overview`: confirm the top bar shows the **"Saved"** sync chip.
3. Run Scenario 1 (`Add leave` -> `Apply plan`), refresh the browser, and confirm the edited roster and resolved conflicts persist.
4. Open the same URL in an incognito/private window and confirm it gets an independent seeded workspace (`roster_iq_ws` cookie) without overwriting your first tab.
5. Open `/settings` and click **Reset demo data** to confirm only the current visitor's workspace resets.
6. Run `curl -I https://<your-app>.vercel.app/overview` and confirm `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options: DENY`, and `X-Content-Type-Options: nosniff` are present.

---

## Security Notes

- **Service-role isolation:** `SUPABASE_SERVICE_ROLE_KEY` is read only by [env.ts](src/lib/supabase/env.ts) / [server.ts](src/lib/supabase/server.ts) (protected by `import "server-only"`) inside `/api/workspace/*` route handlers and is never exposed to browser bundles.
- **Key rotation:** In Supabase **Project Settings -> API Keys**, generate/rotate the secret key, update `SUPABASE_SERVICE_ROLE_KEY` in Vercel Environment Variables and `.env.local`, and redeploy.
- **Workspace retention & revocation:** Run `SELECT public.purge_old_workspaces(30);` in Supabase SQL Editor to delete stale visitor workspaces older than 30 days, or delete a specific row from `public.workspaces` (`ON DELETE CASCADE` removes all child rows).
- **Schema hardening:** See [supabase/SECURITY.md](supabase/SECURITY.md) for the full RLS and function-grant checklist.

---

## Troubleshooting

1. **Sync chip shows `Offline: saved in this browser only` on Vercel**
   - Check `/api/health`. If `configured: false`, add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in Vercel Environment Variables and redeploy. If `reachable: false`, verify `supabase/schema.sql` was executed in the Supabase SQL Editor.
2. **`Sync conflict` chip appears**
   - Two tabs sharing the same `roster_iq_ws` cookie edited the same workspace concurrently, bumping the optimistic `version` counter. Click **Reload latest** to accept the newer server state or **Overwrite** to push your local edits.
3. **Database grows over time from reviewer visits**
   - Run `SELECT purge_old_workspaces(30);` in the Supabase SQL Editor to delete inactive visitor workspaces older than 30 days.
