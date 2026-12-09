import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { extendDesktopSandbox, releaseDesktopIdle } from "@/lib/desktop-sandbox";
import {
  AUTH_COOKIE_NAME,
  DESKTOP_COOKIE_NAME,
  createDesktopCookieValue,
  isAllowedDesktopUrl,
  isRequestAuthorized,
  setDesktopCookie,
  verifyDesktopCookie,
} from "@/lib/session-cookie";

export const dynamic = "force-dynamic";

const AUTO_EXTEND_THRESHOLD_MS = 10 * 60 * 1000;
const AUTO_EXTEND_STEP_MS = 10 * 60 * 1000;

export async function POST() {
  const store = await cookies();
  if (!isRequestAuthorized(store.get(AUTH_COOKIE_NAME)?.value)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const configuredExternal = process.env.HI0_HUB_URL?.trim();
  const desktopCookie = verifyDesktopCookie(store.get(DESKTOP_COOKIE_NAME)?.value);
  const desktopUrl =
    configuredExternal && isAllowedDesktopUrl(configuredExternal)
      ? configuredExternal
      : desktopCookie?.desktopUrl;

  if (!desktopUrl) {
    return NextResponse.json({ ok: true, settled: false });
  }

  const settled = await releaseDesktopIdle(desktopUrl);

  // Give the user comfortable time to return and inspect results after a finished turn.
  let nextExpiresAt = desktopCookie?.expiresAt;
  if (
    desktopCookie &&
    desktopCookie.mode === "vercel-sandbox" &&
    desktopCookie.sandboxName &&
    (!desktopCookie.expiresAt || desktopCookie.expiresAt - Date.now() < AUTO_EXTEND_THRESHOLD_MS)
  ) {
    try {
      nextExpiresAt = await extendDesktopSandbox(desktopCookie.sandboxName, AUTO_EXTEND_STEP_MS);
    } catch {
      // Non-fatal (e.g. already at Vercel's max sandbox lifetime).
    }
  }

  const response = NextResponse.json({
    ok: true,
    settled,
    ...(nextExpiresAt ? { expiresAt: nextExpiresAt } : {}),
  });

  if (desktopCookie && nextExpiresAt && nextExpiresAt !== desktopCookie.expiresAt) {
    setDesktopCookie(
      response,
      createDesktopCookieValue({
        sandboxName: desktopCookie.sandboxName,
        desktopUrl: desktopCookie.desktopUrl,
        mode: desktopCookie.mode,
        region: desktopCookie.region,
        vcpus: desktopCookie.vcpus,
        memoryMb: desktopCookie.memoryMb,
        expiresAt: nextExpiresAt,
      }),
    );
  }

  return response;
}
