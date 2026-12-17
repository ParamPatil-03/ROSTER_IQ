import {
  getSupabaseAdminClient,
  isSupabaseConfigured,
  ensureAndSeedWorkspace,
  saveWorkspaceToDb,
} from "../src/lib/supabase/server";

async function main() {
  if (!isSupabaseConfigured()) {
    console.error(
      "Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local to run db:check."
    );
    process.exit(1);
  }

  const client = getSupabaseAdminClient();
  if (!client) {
    console.error("Failed to create Supabase admin client.");
    process.exit(1);
  }

  const testWorkspaceId = crypto.randomUUID();
  console.log(`Checking Supabase connectivity with ephemeral workspace ${testWorkspaceId}...`);

  try {
    const seeded = await ensureAndSeedWorkspace(client, testWorkspaceId);
    console.log(`Seeded workspace version=${seeded.version}, employees=${seeded.state.org.employees.length}`);

    const saved = await saveWorkspaceToDb(client, testWorkspaceId, seeded.version, seeded.state);
    if (!saved.ok) {
      throw new Error("Unexpected version conflict on fresh workspace");
    }
    console.log(`Saved workspace version=${saved.version}`);

    await client.from("workspaces").delete().eq("id", testWorkspaceId);
    console.log("Cleaned up ephemeral workspace. Database check PASSED.");
  } catch (err) {
    console.error("Database check FAILED:", err);
    await client.from("workspaces").delete().eq("id", testWorkspaceId);
    process.exit(1);
  }
}

void main();
