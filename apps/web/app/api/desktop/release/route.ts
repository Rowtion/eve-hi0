import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { releaseDesktopIdle } from "@/lib/desktop-sandbox";
import {
  AUTH_COOKIE_NAME,
  DESKTOP_COOKIE_NAME,
  isAllowedDesktopUrl,
  isRequestAuthorized,
  verifyDesktopCookie,
} from "@/lib/session-cookie";

export const dynamic = "force-dynamic";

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
  return NextResponse.json({ ok: true, settled });
}
