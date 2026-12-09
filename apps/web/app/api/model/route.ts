import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  AVAILABLE_MODELS,
  MODEL_COOKIE_NAME,
  resolveModelOption,
} from "@/lib/models";
import { AUTH_COOKIE_NAME, isRequestAuthorized } from "@/lib/session-cookie";

export const dynamic = "force-dynamic";

export async function GET() {
  const cookieStore = await cookies();
  if (!isRequestAuthorized(cookieStore.get(AUTH_COOKIE_NAME)?.value)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const current = resolveModelOption(cookieStore.get(MODEL_COOKIE_NAME)?.value);
  return NextResponse.json({
    ok: true,
    modelId: current.id,
    models: AVAILABLE_MODELS,
  });
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  if (!isRequestAuthorized(cookieStore.get(AUTH_COOKIE_NAME)?.value)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let body: { modelId?: unknown };
  try {
    body = (await request.json()) as { modelId?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const rawId = typeof body.modelId === "string" ? body.modelId.trim() : "";
  const matched = AVAILABLE_MODELS.find((m) => m.id === rawId);
  if (!matched) {
    return NextResponse.json({ ok: false, error: "Unsupported model." }, { status: 400 });
  }

  const response = NextResponse.json({ ok: true, modelId: matched.id });
  response.cookies.set(MODEL_COOKIE_NAME, matched.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
