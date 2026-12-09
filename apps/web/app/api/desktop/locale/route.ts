import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { syncDesktopLocale } from "@/lib/desktop-sandbox";
import {
  AUTH_COOKIE_NAME,
  DESKTOP_COOKIE_NAME,
  isAllowedDesktopUrl,
  isRequestAuthorized,
  verifyDesktopCookie,
} from "@/lib/session-cookie";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const store = await cookies();
  if (!isRequestAuthorized(store.get(AUTH_COOKIE_NAME)?.value)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let language: "en" | "zh-Hans" = "en";
  try {
    const body = (await request.json()) as { locale?: unknown };
    if (body?.locale === "zh" || body?.locale === "zh-Hans") {
      language = "zh-Hans";
    }
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request body" }, { status: 400 });
  }

  const configuredExternal = process.env.HI0_HUB_URL?.trim();
  const desktopCookie = verifyDesktopCookie(store.get(DESKTOP_COOKIE_NAME)?.value);
  const desktopUrl =
    configuredExternal && isAllowedDesktopUrl(configuredExternal)
      ? configuredExternal
      : desktopCookie?.desktopUrl;

  const shortLocale = language === "zh-Hans" ? "zh" : "en";
  const applyLocaleCookie = (res: NextResponse) => {
    res.cookies.set("eve_hi0_locale", shortLocale, {
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
    });
    return res;
  };

  if (!desktopUrl) {
    return applyLocaleCookie(NextResponse.json({ ok: true, synced: false }));
  }

  const synced = await syncDesktopLocale(desktopUrl, language);
  return applyLocaleCookie(NextResponse.json({ ok: true, synced, language }));
}
