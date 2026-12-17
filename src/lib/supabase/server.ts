import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEMO_MONTH } from "@/mock/data";
import { createRosterStore } from "@/store/rosterStore";
import { getValidatedSupabaseEnv } from "./env";
import {
  dbRowsToState,
  stateToDbPayload,
  type DbWorkspacePayload,
} from "../workspace/mappers";
import {
  CURRENT_SCHEMA_VERSION,
  type WorkspacePayload,
} from "../workspace/schema";

export function isSupabaseConfigured(): boolean {
  const env = getValidatedSupabaseEnv();
  return env.configured && env.valid;
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const env = getValidatedSupabaseEnv();
  if (!env.configured || !env.valid || !env.url || !env.serviceRoleKey) {
    return null;
  }
  return createClient(env.url, env.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function buildSeedWorkspacePayload(): WorkspacePayload {
  const store = createRosterStore({ demoMonth: DEMO_MONTH });
  const s = store.getState();
  const rosters: WorkspacePayload["rosters"] = {};
  for (const [m, r] of Object.entries(s.rosters)) {
    const { conflicts: _omit, ...rest } = r;
    rosters[m] = rest;
  }
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    org: s.org,
    rosters,
    activity: s.activity,
    seqCounter: s.seqCounter,
  };
}

export async function loadWorkspaceFromDb(
  client: SupabaseClient,
  workspaceId: string
): Promise<{ version: number; state: WorkspacePayload } | null> {
  const { data: ws, error: wsErr } = await client
    .from("workspaces")
    .select("id, version")
    .eq("id", workspaceId)
    .maybeSingle();

  if (wsErr) throw wsErr;
  if (!ws) return null;

  const [
    pods,
    employees,
    processes,
    brands,
    calendars,
    rules,
    overrides,
    assignments,
    leaves,
    holidays,
    settings,
    rosterMonths,
    activityLog,
  ] = await Promise.all([
    client.from("pods").select("*").eq("workspace_id", workspaceId),
    client.from("employees").select("*").eq("workspace_id", workspaceId),
    client.from("processes").select("*").eq("workspace_id", workspaceId),
    client.from("brands").select("*").eq("workspace_id", workspaceId),
    client.from("calendars").select("*").eq("workspace_id", workspaceId),
    client
      .from("brand_process_rules")
      .select("*")
      .eq("workspace_id", workspaceId),
    client
      .from("coverage_overrides")
      .select("*")
      .eq("workspace_id", workspaceId),
    client.from("assignments").select("*").eq("workspace_id", workspaceId),
    client.from("leaves").select("*").eq("workspace_id", workspaceId),
    client.from("holidays").select("*").eq("workspace_id", workspaceId),
    client
      .from("workspace_settings")
      .select("*")
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
    client.from("roster_months").select("*").eq("workspace_id", workspaceId),
    client
      .from("activity_log")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("seq", { ascending: false })
      .limit(200),
  ]);

  const firstErr = [
    pods.error,
    employees.error,
    processes.error,
    brands.error,
    calendars.error,
    rules.error,
    overrides.error,
    assignments.error,
    leaves.error,
    holidays.error,
    settings.error,
    rosterMonths.error,
    activityLog.error,
  ].find(Boolean);
  if (firstErr) throw firstErr;
  if (!settings.data) return null;

  const dbPayload: DbWorkspacePayload = {
    pods: pods.data ?? [],
    employees: employees.data ?? [],
    processes: processes.data ?? [],
    brands: brands.data ?? [],
    calendars: calendars.data ?? [],
    brand_process_rules: rules.data ?? [],
    coverage_overrides: overrides.data ?? [],
    assignments: assignments.data ?? [],
    leaves: leaves.data ?? [],
    holidays: holidays.data ?? [],
    settings: settings.data,
    roster_months: rosterMonths.data ?? [],
    activity_log: activityLog.data ?? [],
  };

  const { payload } = dbRowsToState(dbPayload);
  return { version: ws.version, state: payload };
}

export async function saveWorkspaceToDb(
  client: SupabaseClient,
  workspaceId: string,
  expectedVersion: number,
  state: WorkspacePayload
): Promise<{ ok: true; version: number } | { ok: false; conflict: true }> {
  const dbPayload = stateToDbPayload(state);
  const { data, error } = await client.rpc("save_workspace", {
    p_workspace: workspaceId,
    p_expected_version: expectedVersion,
    p_payload: dbPayload,
  });

  if (error) {
    if (
      error.code === "40001" ||
      error.message?.includes("VERSION_CONFLICT")
    ) {
      return { ok: false, conflict: true };
    }
    throw error;
  }

  return { ok: true, version: Number(data) };
}

export async function ensureAndSeedWorkspace(
  client: SupabaseClient,
  workspaceId: string
): Promise<{ version: number; state: WorkspacePayload }> {
  const existing = await loadWorkspaceFromDb(client, workspaceId);
  if (existing) return existing;

  const seed = buildSeedWorkspacePayload();
  const { error: insErr } = await client
    .from("workspaces")
    .upsert({ id: workspaceId, version: 1 }, { onConflict: "id" });
  if (insErr) throw insErr;

  const saved = await saveWorkspaceToDb(client, workspaceId, 1, seed);
  if (saved.ok) {
    return { version: saved.version, state: seed };
  }
  const reload = await loadWorkspaceFromDb(client, workspaceId);
  if (!reload) throw new Error("Failed to initialize workspace");
  return reload;
}

export async function resetWorkspaceInDb(
  client: SupabaseClient,
  workspaceId: string
): Promise<{ version: number; state: WorkspacePayload }> {
  const existing = await loadWorkspaceFromDb(client, workspaceId);
  const expectedVersion = existing?.version ?? 1;
  if (!existing) {
    await client
      .from("workspaces")
      .upsert({ id: workspaceId, version: 1 }, { onConflict: "id" });
  }
  const seed = buildSeedWorkspacePayload();
  const saved = await saveWorkspaceToDb(
    client,
    workspaceId,
    expectedVersion,
    seed
  );
  if (!saved.ok) {
    const latest = await loadWorkspaceFromDb(client, workspaceId);
    const retry = await saveWorkspaceToDb(
      client,
      workspaceId,
      latest?.version ?? 1,
      seed
    );
    if (!retry.ok) throw new Error("Reset conflicted twice");
    return { version: retry.version, state: seed };
  }
  return { version: saved.version, state: seed };
}
