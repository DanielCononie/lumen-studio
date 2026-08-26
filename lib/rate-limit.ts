/**
 * A small fixed-window rate limiter, held in process memory.
 *
 * Scope: this guards the "find my booking" lookup, which is the one endpoint
 * a stranger could grind against to enumerate other people's appointments.
 *
 * It is deliberately not Redis. A single Node process is exactly what this
 * app runs as, and adding shared infrastructure for one counter would be the
 * kind of premature architecture this project is meant to avoid. The trade-off
 * is explicit: on a multi-instance deploy each instance keeps its own counter,
 * so the effective limit multiplies by the instance count. If this ever runs
 * behind more than one process, move `hit()` to a shared store — the call
 * sites don't change.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/** Stop the map growing without bound on a long-lived process. */
function sweep(now: number) {
  if (buckets.size < 5_000) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function hit(
  key: string,
  { limit, windowMs }: { limit: number; windowMs: number },
  now: number = Date.now(),
): RateLimitResult {
  sweep(now);

  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  existing.count += 1;
  const retryAfterSeconds = Math.ceil((existing.resetAt - now) / 1000);

  return {
    ok: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds,
  };
}

/** Test seam. */
export function resetRateLimits() {
  buckets.clear();
}
