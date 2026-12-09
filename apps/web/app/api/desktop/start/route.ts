import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { inspectDesktop, startDesktopSandbox } from "@/lib/desktop-sandbox";
import {
  SANDBOX_QUOTA_COOKIE,
  checkSlidingWindow,
  extractClientIp,
  isRateLimitEnabled,
  readPositiveIntEnv,
  readSignedQuotaTimestamps,
  writeSignedQuotaCookie,
} from "@/lib/rate-limit";
import {
  AUTH_COOKIE_NAME,
  DESKTOP_COOKIE_NAME,
  createDesktopCookieValue,
  isPasswordProtectionRequired,
  isRequestAuthorized,
  setDesktopCookie,
  verifyDesktopCookie,
} from "@/lib/session-cookie";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const HOUR_MS = 60 * 60 * 1000;

export async function POST(request: Request) {
  const store = await cookies();
  if (!isRequestAuthorized(store.get(AUTH_COOKIE_NAME)?.value)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let forceRestart = false;
  let language: "en" | "zh-Hans" | undefined;
  try {
    const body = (await request.json()) as { forceRestart?: unknown; locale?: unknown };
    forceRestart = body?.forceRestart === true;
    if (body?.locale === "zh" || body?.locale === "zh-Hans") {
      language = "zh-Hans";
    } else if (body?.locale === "en") {
      language = "en";
    }
  } catch {
    // Empty body is valid.
  }

  const existingDesktop = verifyDesktopCookie(store.get(DESKTOP_COOKIE_NAME)?.value);
  const requestOrigin = request.headers.get("origin") || new URL(request.url).origin;

  // Enforce lightweight abuse guard only when launching a brand-new sandbox in open-access production.
  const shouldRateLimit =
    isRateLimitEnabled() &&
    !isPasswordProtectionRequired() &&
    !process.env.HI0_HUB_URL?.trim();

  const maxPerHour = readPositiveIntEnv("HI0_RL_SANDBOX_PER_HOUR", 3);
  const ip = extractClientIp(request.headers);
  const cookieTs = readSignedQuotaTimestamps(store.get(SANDBOX_QUOTA_COOKIE)?.value, HOUR_MS);

  if (shouldRateLimit) {
    const canReuseLive =
      !forceRestart &&
      existingDesktop !== null &&
      (await inspectDesktop(existingDesktop)).status === "ready";

    if (!canReuseLive) {
      if (cookieTs.length >= maxPerHour) {
        const retryAfterSec = Math.max(1, Math.ceil((cookieTs[0]! + HOUR_MS - Date.now()) / 1000));
        return NextResponse.json(
          {
            ok: false,
            code: "rate_limited",
            error: `Too many desktops launched recently (limit ${maxPerHour}/hour). Try again in ${Math.ceil(retryAfterSec / 60)}m.`,
          },
          { status: 429, headers: { "Retry-After": String(retryAfterSec) } },
        );
      }

      const ipCheck = checkSlidingWindow(`sandbox:start:${ip}`, maxPerHour, HOUR_MS, {
        minIntervalMs: 15_000,
        dryRun: true,
      });
      if (!ipCheck.allowed) {
        return NextResponse.json(
          {
            ok: false,
            code: "rate_limited",
            error: `Rate limit reached — please wait ${ipCheck.retryAfterSec}s before launching another desktop.`,
          },
          { status: 429, headers: { "Retry-After": String(ipCheck.retryAfterSec) } },
        );
      }
    }
  }

  try {
    const { snapshot, cookiePayload, createdNew } = await startDesktopSandbox({
      requestOrigin,
      existingDesktop,
      forceRestart,
      language,
    });
    const response = NextResponse.json({ ok: true, desktop: snapshot });
    setDesktopCookie(response, createDesktopCookieValue(cookiePayload));
    if (shouldRateLimit && createdNew) {
      checkSlidingWindow(`sandbox:start:${ip}`, maxPerHour, HOUR_MS, { minIntervalMs: 15_000 });
      writeSignedQuotaCookie(response, [...cookieTs, Date.now()], HOUR_MS);
    }
    return response;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to boot Hi0 desktop in Vercel Sandbox.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
