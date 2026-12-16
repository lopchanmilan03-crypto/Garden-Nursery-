/**
 * Tiny in-memory rate limiter for public passcode login attempts.
 * Resets per key on a fixed window. Fine for a single app instance.
 */
type Bucket = { count: number; resetAt: number };

const buckets = globalThis as unknown as {
  gardenRateLimit?: Map<string, Bucket>;
};

function store(): Map<string, Bucket> {
  buckets.gardenRateLimit ??= new Map();
  return buckets.gardenRateLimit;
}

export function allowRateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const map = store();
  const row = map.get(key);
  if (!row || now >= row.resetAt) {
    map.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (row.count >= limit) return false;
  row.count += 1;
  return true;
}

/** Client IP hint for rate limiting (prefer forwarded headers from the host). */
export function clientKeyFromRequest(request: Request, prefix: string): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown";
  return `${prefix}:${ip}`;
}
