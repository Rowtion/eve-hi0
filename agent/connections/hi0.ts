import { defineDynamic, defineMcpClientConnection } from "eve/connections";
import { isAllowedDesktopUrl } from "../lib/session-cookie";

export default defineDynamic((ctx) => {
  const attrs = ctx.session.auth.current?.attributes as
    | { desktopUrl?: string; sandboxName?: string }
    | undefined;
  const rawUrl = attrs?.desktopUrl || process.env.HI0_HUB_URL?.trim();
  if (!rawUrl || !isAllowedDesktopUrl(rawUrl)) {
    return null;
  }

  const baseUrl = rawUrl.replace(/\/+$/, "");
  const logicalSessionId = typeof ctx.session?.id === "string" ? ctx.session.id.trim() : "";
  return defineMcpClientConnection({
    url: `${baseUrl}/mcp?user=eve`,
    description:
      "Hi0 live 120 FPS pure Wayland Linux desktop inside Vercel Sandbox. " +
      "Exposes Hi0 Code Mode (`hi0_search`, `hi0_execute`), visual verification (`hi0_screenshot`), " +
      "and human-in-the-loop control handoff (`human_takeover`) for Chromium, VS Code, LibreOffice Calc & Writer, GIMP, and Foot terminal.",
    protocolVersionDiscovery: false,
    headers: {
      "x-hi0-user": "eve",
      "x-hi0-client": "eve",
      ...(logicalSessionId ? { "x-hi0-session-id": logicalSessionId } : {}),
    },
  });
});
