interface BucketEntry {
  timestamps: number[];
  touchedAt: number;
}

const buckets = new Map<string, BucketEntry>();
const MAX_BUCKETS = 5_000;

function pruneBuckets(now: number): void {
  if (buckets.size <= MAX_BUCKETS) return;
  const cutoff = now - 60 * 60 * 1000;
  for (const [key, entry] of buckets) {
    if (entry.touchedAt < cutoff) buckets.delete(key);
    if (buckets.size <= MAX_BUCKETS * 0.8) break;
  }
}

export function extractClientIp(headers: Headers): string {
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export function isRateLimitEnabled(): boolean {
  if (process.env.HI0_DISABLE_RATE_LIMIT === "1") return false;
  if (process.env.EVE_DEV === "1" || process.env.NODE_ENV !== "production") return false;
  return true;
}

export function readPositiveIntEnv(name: string, fallback: number): number {
  const raw = Number(process.env[name] ?? "");
  if (!Number.isInteger(raw) || raw <= 0) return fallback;
  return raw;
}

export function checkSlidingWindow(
  bucketKey: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  pruneBuckets(now);

  const entry = buckets.get(bucketKey) ?? { timestamps: [], touchedAt: now };
  const cutoff = now - windowMs;
  const recent = entry.timestamps.filter((ts) => ts > cutoff);

  if (recent.length >= limit) {
    const oldest = recent[0]!;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    entry.timestamps = recent;
    entry.touchedAt = now;
    buckets.set(bucketKey, entry);
    return { allowed: false, retryAfterSec };
  }

  recent.push(now);
  entry.timestamps = recent;
  entry.touchedAt = now;
  buckets.set(bucketKey, entry);
  return { allowed: true, retryAfterSec: 0 };
}
