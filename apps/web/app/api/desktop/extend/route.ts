import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { extendDesktopSandbox } from "@/lib/desktop-sandbox";
import {
  checkSlidingWindow,
  extractClientIp,
  isRateLimitEnabled,
  readPositiveIntEnv,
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

const HOUR_MS = 60 * 60 * 1000;

export async function POST(request: Request) {
  const store = await cookies();
  if (!isRequestAuthorized(store.get(AUTH_COOKIE_NAME)?.value)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const existing = verifyDesktopCookie(store.get(DESKTOP_COOKIE_NAME)?.value);
  if (!existing || existing.mode !== "vercel-sandbox") {
    return NextResponse.json(
      { ok: false, error: "No active Vercel Sandbox desktop to extend." },
      { status: 404 },
    );
  }

  if (isRateLimitEnabled() && !isPasswordProtectionRequired()) {
    const maxExtends = readPositiveIntEnv("HI0_RL_EXTEND_PER_HOUR", 6);
    const ip = extractClientIp(request.headers);
    const check = checkSlidingWindow(`sandbox:extend:${ip}`, maxExtends, HOUR_MS);
    if (!check.allowed) {
      return NextResponse.json(
        {
          ok: false,
          code: "rate_limited",
          error: `Session extension limit reached (${maxExtends}/hour).`,
        },
        { status: 429, headers: { "Retry-After": String(check.retryAfterSec) } },
      );
    }
  }

  try {
    const expiresAt = await extendDesktopSandbox(existing.sandboxName, 10 * 60 * 1000);
    const updated = {
      sandboxName: existing.sandboxName,
      desktopUrl: existing.desktopUrl,
      mode: existing.mode,
      region: existing.region,
      vcpus: existing.vcpus,
      memoryMb: existing.memoryMb,
      expiresAt,
    };
    const response = NextResponse.json({ ok: true, expiresAt });
    setDesktopCookie(response, createDesktopCookieValue(updated));
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to extend sandbox timeout.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
