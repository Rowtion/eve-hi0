import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextResponse } from "next/server";

export const AUTH_COOKIE_NAME = "eve_hi0_session";
export const DESKTOP_COOKIE_NAME = "eve_hi0_desktop";

export interface AuthTokenPayload {
  sub: string;
  iat: number;
  exp: number;
}

export interface DesktopTokenPayload {
  sandboxName: string;
  desktopUrl: string;
  mode: "vercel-sandbox" | "external";
  region?: string;
  vcpus?: number;
  memoryMb?: number;
  expiresAt?: number;
  iat: number;
}

function deriveSigningSecret(purpose: string): Buffer {
  const base =
    process.env.EVE_COOKIE_SECRET?.trim() ||
    process.env.EVE_CHAT_PASSWORD?.trim() ||
    process.env.VERCEL_PROJECT_ID?.trim() ||
    "eve-hi0-local-dev-ephemeral-secret";
  return createHmac("sha256", base).update(`eve-hi0:${purpose}`).digest();
}

function signPayload(purpose: string, payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", deriveSigningSecret(purpose))
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyPayload<T>(purpose: string, rawToken: string | undefined): T | null {
  if (!rawToken) return null;
  const dot = rawToken.indexOf(".");
  if (dot <= 0 || dot === rawToken.length - 1) return null;
  const encoded = rawToken.slice(0, dot);
  const sig = rawToken.slice(dot + 1);
  const expected = createHmac("sha256", deriveSigningSecret(purpose))
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function isPasswordProtectionRequired(): boolean {
  const configuredPassword = process.env.EVE_CHAT_PASSWORD?.trim();
  if (configuredPassword && configuredPassword.length > 0) return true;
  if (process.env.EVE_ALLOW_OPEN_ACCESS === "1") return false;
  if (process.env.EVE_DEV === "1" || process.env.NODE_ENV !== "production") return false;
  return true;
}

export function isPasswordConfigured(): boolean {
  return Boolean(process.env.EVE_CHAT_PASSWORD?.trim());
}

export function verifyPassword(input: string): boolean {
  const expected = process.env.EVE_CHAT_PASSWORD?.trim();
  if (!expected) return false;
  const a = createHmac("sha256", "eve-hi0-pw").update(input.trim()).digest();
  const b = createHmac("sha256", "eve-hi0-pw").update(expected).digest();
  return timingSafeEqual(a, b);
}

export function createAuthCookieValue(ttlSeconds = 60 * 60 * 24 * 7): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: AuthTokenPayload = {
    sub: "operator",
    iat: now,
    exp: now + ttlSeconds,
  };
  return signPayload("auth", payload);
}

export function verifyAuthCookie(raw: string | undefined): AuthTokenPayload | null {
  const payload = verifyPayload<AuthTokenPayload>("auth", raw);
  if (!payload || typeof payload.exp !== "number") return null;
  if (payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload;
}

export function isAllowedDesktopUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol === "https:") {
      if (host.endsWith(".vercel.run") || host.endsWith(".hi0.app") || host.endsWith(".vercel.app")) {
        return true;
      }
      const configuredHub = process.env.HI0_HUB_URL?.trim();
      if (configuredHub) {
        const allowed = new URL(configuredHub);
        if (allowed.origin === parsed.origin) return true;
      }
      return false;
    }
    if (parsed.protocol === "http:") {
      if (host === "127.0.0.1" || host === "localhost") return true;
      const configuredHub = process.env.HI0_HUB_URL?.trim();
      if (configuredHub) {
        const allowed = new URL(configuredHub);
        if (allowed.origin === parsed.origin) return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function createDesktopCookieValue(payload: Omit<DesktopTokenPayload, "iat">): string {
  return signPayload("desktop", {
    ...payload,
    iat: Math.floor(Date.now() / 1000),
  } satisfies DesktopTokenPayload);
}

export function verifyDesktopCookie(raw: string | undefined): DesktopTokenPayload | null {
  const payload = verifyPayload<DesktopTokenPayload>("desktop", raw);
  if (!payload || typeof payload.desktopUrl !== "string") return null;
  if (!isAllowedDesktopUrl(payload.desktopUrl)) return null;
  return payload;
}

export function isRequestAuthorized(authCookieValue: string | undefined): boolean {
  if (!isPasswordProtectionRequired()) return true;
  return verifyAuthCookie(authCookieValue) !== null;
}

export function setAuthCookie(res: NextResponse, token: string): void {
  res.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearAuthCookie(res: NextResponse): void {
  res.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function setDesktopCookie(res: NextResponse, token: string): void {
  res.cookies.set(DESKTOP_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export function clearDesktopCookie(res: NextResponse): void {
  res.cookies.set(DESKTOP_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
