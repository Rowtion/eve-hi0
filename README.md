# eve × Hi0 — Live Isolated Wayland Desktop for Durable Agents

> **100% Pure Vercel Agent Stack** (`eve` + `Vercel Sandbox` + `Vercel Container Registry` + `Vercel AI Gateway` + `Next.js`) powering a split-screen durable agent on the left and a live **120 FPS pure Wayland Linux desktop** ([Hi0](https://hi0.app)) on the right.

No VNC. No blind headless scripts. Watch `eve` drive real Chromium, VS Code, Canvas, GIMP, and LibreOffice Calc/Writer windows live — step in anytime with your own mouse & keyboard, then click **✓** to hand control back so `eve` continues durably.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRowtion%2Feve-hi0&env=EVE_CHAT_PASSWORD&envDescription=Password%20to%20protect%20your%20self-hosted%20eve%20%C3%97%20Hi0%20workspace%20from%20unauthorized%20Sandbox%20%26%20AI%20Gateway%20usage&project-name=eve-hi0&repository-name=eve-hi0)

- **Live Demo**: [eve-hi0.vercel.app](https://eve-hi0.vercel.app)
- **Hi0 Core Repository**: [github.com/Rowtion/hi0](https://github.com/Rowtion/hi0)

## Architecture

```text
Browser (Split-Screen Workspace on Vercel)
├── Left Pane:  eve Web Chat (Next.js + useEveAgent + dynamic model switcher)
│               └── /eve/v1/*  (eve durable runtime via Vercel AI Gateway)
│                    └── defineDynamic() MCP Client Connection
│                         │  Streamable HTTP (/mcp?user=eve)
│                         ▼
└── Right Pane: Hi0 Live Desktop <iframe> (https://<sandbox>.vercel.run/?embed=1)
                └── @vercel/sandbox Firecracker microVM (2 vCPU / 4 GB)
                    ├── Public VCR Image: vcr.vercel.com/rowtions-projects/eve-hi0/hi0-desktop:latest
                    ├── wlandr (:48080)          120 FPS pure Wayland compositor (STREAM v2)
                    ├── guest_launcher.py (:48081) CDP + AT-SPI2 + Wayland input bridge
                    └── Hi0 Hub (:8080)          Code Mode MCP (hi0_search, hi0_execute,
                                                 hi0_screenshot, human_takeover) + Web Console
```

## Key Highlights

- **Zero External Infrastructure**: One click on **Deploy with Vercel** provisions everything on your own Vercel account. The Hi0 desktop image is hosted publicly in Vercel Container Registry (`vcr.vercel.com/rowtions-projects/eve-hi0/hi0-desktop:latest`).
- **Dynamic Per-Session Desktop & Model Binding**:
  - `POST /api/desktop/start` boots an isolated Vercel Sandbox, performs an initial `eve` MCP handshake, and stores an HMAC-signed `HttpOnly` desktop cookie; `agent/connections/hi0.ts` dynamically mounts that sandbox's `/mcp?user=eve` endpoint via `defineDynamic` + `defineMcpClientConnection`.
  - `agent/agent.ts` dynamically resolves the user-selected Vercel AI Gateway Token Pass model per turn via `defineDynamic`.
- **Hi0 0.2.0 Code Mode**: Exposes a compact 4-tool Code Mode surface (`hi0_search`, `hi0_execute`, `hi0_screenshot`, `human_takeover`) so `eve` batches multi-step GUI workflows in Python inside the microVM while streaming live 120 FPS Wayland windows to your browser.
- **Real Desktop Workflows**:
  1. **VS Code + Chrome** — edit code and preview live across independent Wayland windows
  2. **HN & GitHub Trending** — browse real sites live in Chromium and generate a clean briefing
  3. **Co-draw with eve** — `eve` sketches half on Hi0 Canvas, hands control over for you to draw the other half, then finishes after you click **✓**
  4. **Retouch photo in GIMP** — color-grade and export artwork in native GIMP 3.0
  5. **Calc financials → Writer report** — build a spreadsheet + chart in LibreOffice Calc and compile a formatted report in LibreOffice Writer
- **Self-Hosted & Cost-Protected by Default**: Fails closed behind `EVE_CHAT_PASSWORD`, reuses active session sandboxes, auto-stops after 15 minutes idle, and provides a 1-click **Stop** button in the header.

## Environment Variables

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `EVE_CHAT_PASSWORD` | **Yes (prod)** | — | Password protecting your self-hosted workspace from public access. |
| `HI0_VCR_IMAGE` | No | `vcr.vercel.com/rowtions-projects/eve-hi0/hi0-desktop:latest` | Public or custom VCR container image for the Hi0 desktop sandbox. |
| `HI0_SANDBOX_VCPUS` | No | `2` | vCPU count per sandbox (`2` = 4 GB RAM, `4` = 8 GB RAM). |
| `HI0_SANDBOX_REGION` | No | `iad1` | Vercel Sandbox region (`iad1`, `sfo1`, `fra1`, `hnd1`, etc.). |
| `HI0_SANDBOX_TIMEOUT_MS` | No | `900000` (15m) | Auto-stop timeout in milliseconds (max 45m on Hobby). |
| `HI0_HUB_URL` | No | — | Optional: point to a local/remote Hi0 Hub (e.g. `http://127.0.0.1:17700`) instead of booting a Vercel Sandbox. |

## Local Development

```bash
pnpm install
vercel link          # links to your Vercel project for Sandbox + AI Gateway OIDC
vercel env pull      # pulls local OIDC credentials into .env.local
pnpm dev:all         # runs Next.js split-screen UI + eve durable agent together
```

Built with [eve](https://eve.dev) and [Hi0](https://github.com/Rowtion/hi0) for the **eve Builder Challenge**.
