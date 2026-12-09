import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { uploadFilesToDesktop } from "@/lib/desktop-sandbox";
import {
  checkSlidingWindow,
  extractClientIp,
  isRateLimitEnabled,
  readPositiveIntEnv,
} from "@/lib/rate-limit";
import {
  AUTH_COOKIE_NAME,
  DESKTOP_COOKIE_NAME,
  isAllowedDesktopUrl,
  isPasswordProtectionRequired,
  isRequestAuthorized,
  verifyDesktopCookie,
} from "@/lib/session-cookie";

export const dynamic = "force-dynamic";

const MAX_FILES_PER_REQUEST = 5;
const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB per file (fits cleanly within serverless body limits)
const MAX_TOTAL_BYTES = 4.2 * 1024 * 1024;
const HOUR_MS = 60 * 60 * 1000;

export async function POST(request: Request) {
  const store = await cookies();
  if (!isRequestAuthorized(store.get(AUTH_COOKIE_NAME)?.value)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  if (isRateLimitEnabled() && !isPasswordProtectionRequired()) {
    const maxUploads = readPositiveIntEnv("HI0_RL_UPLOADS_PER_HOUR", 20);
    const ip = extractClientIp(request.headers);
    const check = checkSlidingWindow(`desktop:upload:${ip}`, maxUploads, HOUR_MS);
    if (!check.allowed) {
      return NextResponse.json(
        {
          ok: false,
          code: "rate_limited",
          error: `Upload limit reached (${maxUploads}/hour). Please try again later.`,
        },
        { status: 429, headers: { "Retry-After": String(check.retryAfterSec) } },
      );
    }
  }

  const configuredExternal = process.env.HI0_HUB_URL?.trim();
  const desktopCookie = verifyDesktopCookie(store.get(DESKTOP_COOKIE_NAME)?.value);

  const target =
    configuredExternal && isAllowedDesktopUrl(configuredExternal)
      ? ({ mode: "external", desktopUrl: configuredExternal } as const)
      : desktopCookie?.mode === "vercel-sandbox"
        ? ({ mode: "vercel-sandbox", sandboxName: desktopCookie.sandboxName } as const)
        : desktopCookie?.desktopUrl
          ? ({ mode: "external", desktopUrl: desktopCookie.desktopUrl } as const)
          : null;

  if (!target) {
    return NextResponse.json(
      { ok: false, error: "Launch the desktop first before uploading files." },
      { status: 409 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid multipart form data." }, { status: 400 });
  }

  const entries = formData.getAll("files").filter((item): item is File => item instanceof File);
  if (entries.length === 0) {
    return NextResponse.json({ ok: false, error: "No files provided." }, { status: 400 });
  }
  if (entries.length > MAX_FILES_PER_REQUEST) {
    return NextResponse.json(
      { ok: false, error: `Up to ${MAX_FILES_PER_REQUEST} files can be uploaded at once.` },
      { status: 400 },
    );
  }

  let totalBytes = 0;
  const incoming: Array<{ name: string; mediaType: string; content: Buffer }> = [];
  for (const file of entries) {
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { ok: false, error: `"${file.name}" exceeds the 4 MB upload limit.` },
        { status: 413 },
      );
    }
    totalBytes += file.size;
    if (totalBytes > MAX_TOTAL_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Total upload size exceeds 4 MB." },
        { status: 413 },
      );
    }
    const content = Buffer.from(await file.arrayBuffer());
    incoming.push({
      name: file.name || "upload.bin",
      mediaType: file.type || "application/octet-stream",
      content,
    });
  }

  try {
    const files = await uploadFilesToDesktop(target, incoming);
    return NextResponse.json({ ok: true, files });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to upload files to desktop.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
