import { NextResponse } from "next/server";
import {
  createAuthCookieValue,
  isPasswordConfigured,
  isPasswordProtectionRequired,
  setAuthCookie,
  verifyPassword,
} from "@/lib/session-cookie";

export async function POST(request: Request) {
  if (!isPasswordProtectionRequired()) {
    return NextResponse.json({ ok: true, authenticated: true });
  }

  if (!isPasswordConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "EVE_CHAT_PASSWORD is not configured in Vercel Project Environment Variables yet.",
      },
      { status: 503 },
    );
  }

  let body: { password?: unknown };
  try {
    body = (await request.json()) as { password?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const password = typeof body.password === "string" ? body.password : "";
  if (!password || !verifyPassword(password)) {
    return NextResponse.json(
      { ok: false, error: "Incorrect workspace password." },
      { status: 401 },
    );
  }

  const response = NextResponse.json({ ok: true, authenticated: true });
  setAuthCookie(response, createAuthCookieValue());
  return response;
}
