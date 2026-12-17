import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import {
  getSupabaseAdminClient,
  isSupabaseConfigured,
  ensureAndSeedWorkspace,
  loadWorkspaceFromDb,
  saveWorkspaceToDb,
} from "@/lib/supabase/server";
import {
  MAX_WORKSPACE_BODY_BYTES,
  PutWorkspaceBodySchema,
} from "@/lib/workspace/schema";
import { checkRateLimit } from "@/lib/workspace/rateLimit";
import {
  WORKSPACE_COOKIE,
  apiJson,
  getClientIp,
  inspectJsonSafety,
  isValidUuidV4,
  setWorkspaceCookie,
  validateSameOrigin,
  validateWorkspaceReferentialIntegrity,
} from "@/lib/workspace/security";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const requestId = crypto.randomUUID();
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

  const rl = checkRateLimit(`get:${workspaceId}:${ip}`, 120, 60_000);
  if (!rl.allowed) {
    return apiJson(
      { error: "Too many requests. Please slow down.", requestId },
      429,
      { "Retry-After": String(rl.retryAfterSeconds) }
    );
  }

  try {
    const result = await ensureAndSeedWorkspace(client, workspaceId);
    const res = apiJson(result, 200);
    if (!isValidCookie) {
      setWorkspaceCookie(res, workspaceId);
    }
    return res;
  } catch (err) {
    console.error(`[GET /api/workspace] requestId=${requestId} failed:`, err);
    return apiJson(
      { error: "Failed to load workspace.", requestId },
      500
    );
  }
}

export async function PUT(req: NextRequest) {
  const requestId = crypto.randomUUID();

  if (!validateSameOrigin(req)) {
    return apiJson(
      { error: "Cross-origin state-changing requests are forbidden.", requestId },
      403
    );
  }

  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return apiJson(
      { error: "Content-Type must be application/json.", requestId },
      415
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

  const cookieStore = await cookies();
  const workspaceId = cookieStore.get(WORKSPACE_COOKIE)?.value;
  if (!isValidUuidV4(workspaceId)) {
    return apiJson(
      { error: "Workspace session missing or invalid. Reload to initialize.", requestId },
      400
    );
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`put:${workspaceId}:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return apiJson(
      { error: "Too many save requests. Please wait a moment.", requestId },
      429,
      { "Retry-After": String(rl.retryAfterSeconds) }
    );
  }

  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > MAX_WORKSPACE_BODY_BYTES) {
      return apiJson(
        { error: "Workspace payload exceeds 2 MB limit.", requestId },
        413
      );
    }
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return apiJson({ error: "Invalid request body.", requestId }, 400);
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_WORKSPACE_BODY_BYTES) {
    return apiJson(
      { error: "Workspace payload exceeds 2 MB limit.", requestId },
      413
    );
  }

  const safety = inspectJsonSafety(rawText, 20);
  if (!safety.ok) {
    return apiJson({ error: safety.reason, requestId }, 400);
  }

  const parsed = PutWorkspaceBodySchema.safeParse(safety.parsed);
  if (!parsed.success) {
    return apiJson(
      { error: "Invalid workspace payload.", requestId },
      400
    );
  }

  const integrityErr = validateWorkspaceReferentialIntegrity(parsed.data.state);
  if (integrityErr) {
    return apiJson(
      { error: integrityErr, requestId },
      422
    );
  }

  try {
    const outcome = await saveWorkspaceToDb(
      client,
      workspaceId,
      parsed.data.expectedVersion,
      parsed.data.state
    );

    if (!outcome.ok) {
      const latest = await loadWorkspaceFromDb(client, workspaceId);
      return apiJson(
        {
          error: "Workspace version conflict.",
          version: latest?.version ?? null,
          state: latest?.state ?? null,
          requestId,
        },
        409
      );
    }

    return apiJson({ version: outcome.version }, 200);
  } catch (err) {
    console.error(`[PUT /api/workspace] requestId=${requestId} failed:`, err);
    return apiJson(
      { error: "Failed to save workspace.", requestId },
      500
    );
  }
}
