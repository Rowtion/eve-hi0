import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  isPasswordConfigured,
  isPasswordProtectionRequired,
  isRequestAuthorized,
} from "@/lib/session-cookie";

export async function GET() {
  const store = await cookies();
  const token = store.get(AUTH_COOKIE_NAME)?.value;
  const passwordRequired = isPasswordProtectionRequired();
  const passwordConfigured = isPasswordConfigured();
  const authenticated = isRequestAuthorized(token);

  return NextResponse.json({
    authenticated,
    passwordRequired,
    passwordConfigured,
  });
}
