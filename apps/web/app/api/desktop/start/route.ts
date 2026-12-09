import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { startDesktopSandbox } from "@/lib/desktop-sandbox";
import {
  AUTH_COOKIE_NAME,
  DESKTOP_COOKIE_NAME,
  createDesktopCookieValue,
  isRequestAuthorized,
  setDesktopCookie,
  verifyDesktopCookie,
} from "@/lib/session-cookie";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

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

  try {
    const { snapshot, cookiePayload } = await startDesktopSandbox({
      requestOrigin,
      existingDesktop,
      forceRestart,
      language,
    });
    const response = NextResponse.json({ ok: true, desktop: snapshot });
    setDesktopCookie(response, createDesktopCookieValue(cookiePayload));
    return response;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to boot Hi0 desktop in Vercel Sandbox.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
