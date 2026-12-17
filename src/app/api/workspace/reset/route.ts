import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import {
  getSupabaseAdminClient,
  isSupabaseConfigured,
  resetWorkspaceInDb,
} from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/workspace/rateLimit";
import {
  WORKSPACE_COOKIE,
  apiJson,
  getClientIp,
  isValidUuidV4,
  setWorkspaceCookie,
  validateSameOrigin,
} from "@/lib/workspace/security";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();

  if (!validateSameOrigin(req)) {
    return apiJson(
      { error: "Cross-origin state-changing requests are forbidden.", requestId },
      403
    );
  }

  if (!isSupabaseConfigured()) {
    return apiJson(
      { error: "Database persistence is not configured.", requestId },
      503
    );
  }

  const client = getSupabaseAdminClient();
  if (!client) {
    return apiJson(
      { error: "Database client unavailable.", requestId },
      503
    );
  }

  const ip = getClientIp(req);
  const cookieStore = await cookies();
  const existingCookie = cookieStore.get(WORKSPACE_COOKIE)?.value;
  const isValidCookie = isValidUuidV4(existingCookie);

  if (!isValidCookie) {
    const createLimit = checkRateLimit(`ws_create:${ip}`, 20, 60 * 60_000);
    if (!createLimit.allowed) {
      return apiJson(
        { error: "Workspace creation rate limit exceeded. Please try again later.", requestId },
        429,
        { "Retry-After": String(createLimit.retryAfterSeconds) }
      );
    }
  }

  const workspaceId = isValidCookie ? existingCookie : crypto.randomUUID();

  const rl = checkRateLimit(`reset:${workspaceId}:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return apiJson(
      { error: "Too many reset requests. Please wait.", requestId },
      429,
      { "Retry-After": String(rl.retryAfterSeconds) }
    );
  }

  try {
    const result = await resetWorkspaceInDb(client, workspaceId);
    const res = apiJson(result, 200);
    if (!isValidCookie) {
      setWorkspaceCookie(res, workspaceId);
    }
    return res;
  } catch (err) {
    console.error(`[POST /api/workspace/reset] requestId=${requestId} failed:`, err);
    return apiJson(
      { error: "Failed to reset workspace.", requestId },
      500
    );
  }
}
