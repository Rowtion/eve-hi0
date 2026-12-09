import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextResponse } from "next/server";

export const SANDBOX_QUOTA_COOKIE = "eve_hi0_quota";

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

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
  remaining: number;
}

export function checkSlidingWindow(
  bucketKey: string,
  limit: number,
  windowMs: number,
  options?: { minIntervalMs?: number; dryRun?: boolean },
): RateLimitResult {
  const now = Date.now();
  pruneBuckets(now);

  const entry = buckets.get(bucketKey) ?? { timestamps: [], touchedAt: now };
  const cutoff = now - windowMs;
  const recent = entry.timestamps.filter((ts) => ts > cutoff);

  if (options?.minIntervalMs && recent.length > 0) {
    const last = recent[recent.length - 1]!;
    const waitMs = options.minIntervalMs - (now - last);
    if (waitMs > 0) {
      entry.timestamps = recent;
      entry.touchedAt = now;
      buckets.set(bucketKey, entry);
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil(waitMs / 1000)),
        remaining: Math.max(0, limit - recent.length),
      };
    }
  }

  if (recent.length >= limit) {
    const oldest = recent[0]!;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    entry.timestamps = recent;
    entry.touchedAt = now;
    buckets.set(bucketKey, entry);
    return { allowed: false, retryAfterSec, remaining: 0 };
  }

  if (!options?.dryRun) {
    recent.push(now);
  }
  entry.timestamps = recent;
  entry.touchedAt = now;
  buckets.set(bucketKey, entry);
  return {
    allowed: true,
    retryAfterSec: 0,
    remaining: Math.max(0, limit - recent.length),
  };
}

function deriveQuotaSecret(): Buffer {
  const base =
    process.env.EVE_COOKIE_SECRET?.trim() ||
    process.env.VERCEL_PROJECT_ID?.trim() ||
    "eve-hi0-quota-ephemeral-secret";
  return createHmac("sha256", base).update("eve-hi0:quota").digest();
}

export function readSignedQuotaTimestamps(
  rawCookie: string | undefined,
  windowMs: number,
): number[] {
  if (!rawCookie) return [];
  const dot = rawCookie.indexOf(".");
  if (dot <= 0 || dot === rawCookie.length - 1) return [];
  const encoded = rawCookie.slice(0, dot);
  const sig = rawCookie.slice(dot + 1);
  const expected = createHmac("sha256", deriveQuotaSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return [];
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as {
      ts?: unknown;
    };
    if (!Array.isArray(parsed?.ts)) return [];
    const cutoff = Date.now() - windowMs;
    return parsed.ts.filter((n): n is number => typeof n === "number" && Number.isFinite(n) && n > cutoff);
  } catch {
    return [];
  }
}

export function writeSignedQuotaCookie(
  res: NextResponse,
  timestamps: number[],
  windowMs: number,
): void {
  const cutoff = Date.now() - windowMs;
  const pruned = timestamps.filter((n) => n > cutoff).slice(-20);
  const encoded = Buffer.from(JSON.stringify({ ts: pruned }), "utf8").toString("base64url");
  const sig = createHmac("sha256", deriveQuotaSecret())
    .update(encoded)
    .digest("base64url");
  res.cookies.set(SANDBOX_QUOTA_COOKIE, `${encoded}.${sig}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.ceil(windowMs / 1000),
  });
}
