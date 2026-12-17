/**
 * Best-effort in-memory sliding-window rate limiter for API routes.
 * Note: on serverless platforms (e.g. Vercel), each warm instance maintains its own
 * in-memory map, so this provides best-effort burst protection rather than a global quota.
 */
const buckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests = 60,
  windowMs = 60_000
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const prev = (buckets.get(key) ?? []).filter((t) => t > cutoff);
  if (prev.length >= maxRequests) {
    buckets.set(key, prev);
    const oldest = prev[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
  prev.push(now);
  buckets.set(key, prev);
  return {
    allowed: true,
    remaining: maxRequests - prev.length,
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitsForTest(): void {
  buckets.clear();
}
