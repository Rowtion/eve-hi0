import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { stopDesktopSandbox } from "@/lib/desktop-sandbox";
import {
  AUTH_COOKIE_NAME,
  DESKTOP_COOKIE_NAME,
  clearDesktopCookie,
  isRequestAuthorized,
  verifyDesktopCookie,
} from "@/lib/session-cookie";

export const dynamic = "force-dynamic";

export async function POST() {
  const store = await cookies();
  if (!isRequestAuthorized(store.get(AUTH_COOKIE_NAME)?.value)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const existing = verifyDesktopCookie(store.get(DESKTOP_COOKIE_NAME)?.value);
  if (existing?.sandboxName) {
    await stopDesktopSandbox(existing.sandboxName);
  }

  const response = NextResponse.json({ ok: true });
  clearDesktopCookie(response);
  return response;
}
