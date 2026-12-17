import { NextRequest } from "next/server";
import { getSupabaseAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/workspace/rateLimit";
import { apiJson, getClientIp } from "@/lib/workspace/security";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`health:${ip}`, 120, 60_000);
  if (!rl.allowed) {
    return apiJson(
      { ok: false, error: "Too many requests." },
      429,
      { "Retry-After": String(rl.retryAfterSeconds) }
    );
  }

  const configured = isSupabaseConfigured();
  if (!configured) {
    return apiJson(
      { ok: true, database: { configured: false, reachable: false } },
      200
    );
  }

  const client = getSupabaseAdminClient();
  if (!client) {
    return apiJson(
      { ok: true, database: { configured: true, reachable: false } },
      200
    );
  }

  try {
    const { error } = await client.from("workspaces").select("id").limit(1);
    return apiJson(
      {
        ok: true,
        database: { configured: true, reachable: !error },
      },
      200
    );
  } catch {
    return apiJson(
      { ok: true, database: { configured: true, reachable: false } },
      200
    );
  }
}
