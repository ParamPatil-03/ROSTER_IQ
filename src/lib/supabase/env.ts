import "server-only";
import { z } from "zod";

const EnvSchema = z.object({
  SUPABASE_URL: z.string().url().startsWith("https://"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
});

let cachedWarningLogged = false;

export function getValidatedSupabaseEnv(): {
  configured: boolean;
  valid: boolean;
  url?: string;
  serviceRoleKey?: string;
} {
  const rawUrl = process.env.SUPABASE_URL;
  const rawKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!rawUrl && !rawKey) {
    return { configured: false, valid: true };
  }

  const parsed = EnvSchema.safeParse({
    SUPABASE_URL: rawUrl ?? "",
    SUPABASE_SERVICE_ROLE_KEY: rawKey ?? "",
  });

  if (!parsed.success) {
    if (!cachedWarningLogged) {
      cachedWarningLogged = true;
      console.error(
        "[env] SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is present but invalid (falling back to local browser mode)."
      );
    }
    return { configured: true, valid: false };
  }

  return {
    configured: true,
    valid: true,
    url: parsed.data.SUPABASE_URL,
    serviceRoleKey: parsed.data.SUPABASE_SERVICE_ROLE_KEY,
  };
}
