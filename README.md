# eve × Hi0

A split-screen workspace pairing an [eve](https://eve.dev) durable agent with a live 120 FPS pure Wayland Linux desktop powered by [Hi0](https://github.com/Rowtion/hi0) inside Vercel Sandbox.

Watch the agent operate real Chromium, VS Code, Canvas, GIMP, and LibreOffice windows live — step in anytime with your own mouse and keyboard, then hand control back to continue.

- Live: [eve-hi0.vercel.app](https://eve-hi0.vercel.app)
- Desktop engine: [github.com/Rowtion/hi0](https://github.com/Rowtion/hi0)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRowtion%2Feve-hi0&env=EVE_CHAT_PASSWORD&envDescription=Password%20to%20protect%20your%20eve-hi0%20workspace&project-name=eve-hi0&repository-name=eve-hi0)

## How it works

1. **Dynamic desktop binding** — `POST /api/desktop/start` boots an isolated Linux microVM in Vercel Sandbox running Hi0's Wayland compositor (`wlandr`) and Code Mode MCP server, storing an HMAC-signed session cookie.
2. **Per-session MCP & model routing** — `agent/connections/hi0.ts` mounts that sandbox's `/mcp` endpoint via `defineDynamic` + `defineMcpClientConnection`, while `agent/agent.ts` resolves the selected model per turn.
3. **Human-in-the-loop takeover** — Real Linux windows stream over WebSocket (no VNC). Step in anytime with your own mouse and keyboard, then hand control back when ready.

## Run locally

```bash
pnpm install
vercel link
vercel env pull
pnpm dev:all
```

Set `EVE_CHAT_PASSWORD` in production to gate access (see [`.env.example`](./.env.example) for optional overrides).
