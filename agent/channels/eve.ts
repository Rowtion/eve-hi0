import {
  type AuthFn,
  UnauthenticatedError,
  localDev,
  vercelOidc,
} from "eve/channels/auth";
import { defaultEveAuth, eveChannel } from "eve/channels/eve";
import {
  AUTH_COOKIE_NAME,
  DESKTOP_COOKIE_NAME,
  isAllowedDesktopUrl,
  isPasswordConfigured,
  isPasswordProtectionRequired,
  parseCookieHeader,
  verifyAuthCookie,
  verifyDesktopCookie,
} from "../lib/session-cookie";
import { MODEL_COOKIE_NAME, resolveModelOption } from "../lib/models";

function operatorDesktopAuth(): AuthFn<Request> {
  return async (request) => {
    const cookies = parseCookieHeader(request.headers.get("cookie"));
    const desktop = verifyDesktopCookie(cookies[DESKTOP_COOKIE_NAME]);
    const configuredHub = process.env.HI0_HUB_URL?.trim();
    const fallbackUrl =
      configuredHub && isAllowedDesktopUrl(configuredHub)
        ? configuredHub.replace(/\/+$/, "")
        : undefined;
    const desktopUrl = desktop?.desktopUrl.replace(/\/+$/, "") ?? fallbackUrl;
    const sandboxName = desktop?.sandboxName ?? (fallbackUrl ? "external-hi0" : undefined);
    const modelId = resolveModelOption(cookies[MODEL_COOKIE_NAME]).id;

    const passwordRequired = isPasswordProtectionRequired();
    const authPayload = verifyAuthCookie(cookies[AUTH_COOKIE_NAME]);

    if (authPayload) {
      return {
        authenticator: "eve-hi0-cookie",
        principalId: authPayload.sub,
        principalType: "user",
        attributes: {
          modelId,
          ...(desktopUrl ? { desktopUrl } : {}),
          ...(sandboxName ? { sandboxName } : {}),
        },
      };
    }

    if (!passwordRequired) {
      // Local dev or explicitly open self-hosted mode: admit browser caller with signed desktop binding.
      return {
        authenticator: "eve-hi0-local",
        principalId: "local-operator",
        principalType: "user",
        attributes: {
          modelId,
          ...(desktopUrl ? { desktopUrl } : {}),
          ...(sandboxName ? { sandboxName } : {}),
        },
      };
    }

    // If the caller sent an Authorization header (e.g., Vercel OIDC CLI), let the next strategy try.
    if (request.headers.get("authorization")) {
      return null;
    }

    throw new UnauthenticatedError({
      code: isPasswordConfigured() ? "password_required" : "password_not_configured",
      message: isPasswordConfigured()
        ? "Sign in with EVE_CHAT_PASSWORD to use this workspace."
        : "Set EVE_CHAT_PASSWORD in your Vercel project environment variables to unlock this self-hosted workspace.",
    });
  };
}

export default eveChannel({
  auth: [operatorDesktopAuth(), vercelOidc(), localDev()],
  onMessage(ctx) {
    const auth = defaultEveAuth(ctx);
    const attrs = ctx.eve.caller?.attributes as
      | { desktopUrl?: string; sandboxName?: string }
      | undefined;
    const desktopConnected = Boolean(attrs?.desktopUrl || process.env.HI0_HUB_URL);

    return {
      auth,
      clientContext: desktopConnected
        ? [
            "Live Hi0 120 FPS Wayland Linux desktop is connected via the `hi0` MCP connection. " +
              "The user is watching the desktop live in the right pane beside this chat.",
          ]
        : [
            "No live Hi0 desktop sandbox is running yet. Tell the user to click 'Launch Live Desktop' " +
              "in the right pane so you can control Chromium, VS Code, LibreOffice, and GIMP live.",
          ],
    };
  },
  events: {
    async "turn.settled"(_event, ctx) {
      const attrs = ctx.session.auth.current?.attributes as
        | { desktopUrl?: string }
        | undefined;
      const rawUrl = attrs?.desktopUrl || process.env.HI0_HUB_URL?.trim();
      if (!rawUrl || !isAllowedDesktopUrl(rawUrl)) return;
      try {
        await fetch(`${rawUrl.replace(/\/+$/, "")}/api/control/idle`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
          signal: AbortSignal.timeout(3_000),
        });
      } catch {
        // Non-fatal: Hi0 Hub's own idle timer settles cleanly as fallback.
      }
    },
  },
});
