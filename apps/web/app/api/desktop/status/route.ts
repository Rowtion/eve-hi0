import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { inspectDesktop } from "@/lib/desktop-sandbox";
import {
  AUTH_COOKIE_NAME,
  DESKTOP_COOKIE_NAME,
  clearDesktopCookie,
  isRequestAuthorized,
  verifyDesktopCookie,
} from "@/lib/session-cookie";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = await cookies();
  if (!isRequestAuthorized(store.get(AUTH_COOKIE_NAME)?.value)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const existing = verifyDesktopCookie(store.get(DESKTOP_COOKIE_NAME)?.value);
  const snapshot = await inspectDesktop(existing);

  const response = NextResponse.json({ ok: true, desktop: snapshot });
  if (existing && snapshot.status === "stopped") {
    clearDesktopCookie(response);
  }
  return response;
}
