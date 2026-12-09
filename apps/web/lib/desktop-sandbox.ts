import { Sandbox } from "@vercel/sandbox";
import { type DesktopTokenPayload, isAllowedDesktopUrl } from "./session-cookie";

export const DEFAULT_HI0_VCR_IMAGE =
  "vcr.vercel.com/rowtions-projects/eve-hi0/hi0-desktop:latest";
const DEFAULT_TIMEOUT_MS = 8 * 60 * 1000;
const DEFAULT_VCPUS = 2;
const HI0_PORT = 8080;

export interface DesktopHealthSnapshot {
  status: "ready" | "stopped";
  mode: "vercel-sandbox" | "external";
  sandboxName?: string;
  desktopUrl?: string;
  mcpUrl?: string;
  region?: string;
  vcpus?: number;
  memoryMb?: number;
  expiresAt?: number;
  waylandReady?: boolean;
  controlState?: string;
  locked?: boolean;
  image?: string;
}

interface Hi0StatusPayload {
  ok?: boolean;
  control?: {
    state?: string;
    locked?: boolean;
  };
  vm?: {
    waylandReady?: boolean;
    resources?: {
      cpuCores?: number;
      memoryTotalMb?: number;
    };
  };
}

function getConfiguredExternalHubUrl(): string | null {
  const raw = process.env.HI0_HUB_URL?.trim();
  if (!raw || !isAllowedDesktopUrl(raw)) return null;
  return raw.replace(/\/+$/, "");
}

export function getConfiguredVcrImage(): string {
  return process.env.HI0_VCR_IMAGE?.trim() || DEFAULT_HI0_VCR_IMAGE;
}

function getConfiguredVcpus(): number {
  const parsed = Number(process.env.HI0_SANDBOX_VCPUS ?? DEFAULT_VCPUS);
  if (!Number.isInteger(parsed) || parsed < 2 || parsed > 8) return DEFAULT_VCPUS;
  return parsed;
}

function getConfiguredTimeoutMs(): number {
  const parsed = Number(process.env.HI0_SANDBOX_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS);
  if (!Number.isFinite(parsed) || parsed < 60_000) return DEFAULT_TIMEOUT_MS;
  return Math.min(parsed, 45 * 60 * 1000);
}

function buildAllowedFrameAncestors(requestOrigin: string | null): string {
  const tokens = new Set<string>([
    "'self'",
    "https://*.vercel.app",
    "https://*.vercel.run",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
  ]);
  if (requestOrigin && /^https?:\/\/[a-z0-9.-]+(?::\d{1,5})?$/i.test(requestOrigin)) {
    tokens.add(requestOrigin);
  }
  const extra = process.env.HI0_ALLOWED_FRAME_ANCESTORS?.trim();
  if (extra) {
    for (const part of extra.split(/[\s,]+/).filter(Boolean)) {
      tokens.add(part);
    }
  }
  return Array.from(tokens).join(" ");
}

export async function probeHi0Status(
  desktopUrl: string,
  timeoutMs = 4_000,
): Promise<Hi0StatusPayload | null> {
  try {
    const res = await fetch(`${desktopUrl.replace(/\/+$/, "")}/api/status`, {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Hi0StatusPayload;
    return data?.ok ? data : null;
  } catch {
    return null;
  }
}

/**
 * Perform a lightweight MCP `initialize` handshake as `eve` so Hi0 immediately
 * registers and displays `eve` in Activity and AI Users & MCP on desktop boot,
 * before the user sends their first chat prompt.
 */
async function bindEveAgentToDesktop(desktopUrl: string): Promise<void> {
  try {
    await fetch(`${desktopUrl.replace(/\/+$/, "")}/mcp?user=eve`, {
      method: "POST",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        "x-hi0-user": "eve",
        "x-hi0-client": "eve",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: "eve-boot-handshake",
        method: "initialize",
        params: {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo: { name: "eve", version: "1.0.0" },
        },
      }),
      signal: AbortSignal.timeout(3_500),
    });
  } catch {
    // Non-fatal: eve will still bind on its first live MCP tool call.
  }
}

/**
 * Sync the user's chosen UI language (`en` | `zh-Hans`) to the live Hi0 desktop Hub
 * so the embedded Space Console boots and renders in the matching locale.
 */
export async function syncDesktopLocale(
  desktopUrl: string,
  language: "en" | "zh-Hans",
): Promise<boolean> {
  try {
    const res = await fetch(`${desktopUrl.replace(/\/+$/, "")}/api/system/preferences`, {
      method: "PUT",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language }),
      signal: AbortSignal.timeout(3_500),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Promptly settle external MCP `AGENT_CONTROL` back to unlocked idle once an eve turn
 * completes, so the Hi0 desktop crossfades back and auto-opens Quick Look immediately
 * instead of waiting for the 15s Hub idle timer. Never affects `AWAITING_HUMAN` or locks.
 */
export async function releaseDesktopIdle(desktopUrl: string): Promise<boolean> {
  try {
    const res = await fetch(`${desktopUrl.replace(/\/+$/, "")}/api/control/idle`, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(3_500),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function inspectDesktop(
  cookiePayload: DesktopTokenPayload | null,
): Promise<DesktopHealthSnapshot> {
  const externalHubUrl = getConfiguredExternalHubUrl();
  if (externalHubUrl) {
    const health = await probeHi0Status(externalHubUrl, 3_000);
    if (health?.vm?.waylandReady) {
      await bindEveAgentToDesktop(externalHubUrl);
      return {
        status: "ready",
        mode: "external",
        sandboxName: "external-hi0",
        desktopUrl: externalHubUrl,
        mcpUrl: `${externalHubUrl}/mcp?user=eve`,
        vcpus: health.vm.resources?.cpuCores,
        memoryMb: health.vm.resources?.memoryTotalMb,
        waylandReady: true,
        controlState: health.control?.state,
        locked: health.control?.locked,
      };
    }
    return {
      status: "stopped",
      mode: "external",
      desktopUrl: externalHubUrl,
    };
  }

  if (!cookiePayload) {
    return {
      status: "stopped",
      mode: "vercel-sandbox",
      image: getConfiguredVcrImage(),
    };
  }

  const health = await probeHi0Status(cookiePayload.desktopUrl, 3_500);
  if (!health?.vm?.waylandReady) {
    return {
      status: "stopped",
      mode: "vercel-sandbox",
      image: getConfiguredVcrImage(),
    };
  }

  await bindEveAgentToDesktop(cookiePayload.desktopUrl);

  return {
    status: "ready",
    mode: cookiePayload.mode,
    sandboxName: cookiePayload.sandboxName,
    desktopUrl: cookiePayload.desktopUrl,
    mcpUrl: `${cookiePayload.desktopUrl.replace(/\/+$/, "")}/mcp?user=eve`,
    region: cookiePayload.region,
    vcpus: health.vm.resources?.cpuCores ?? cookiePayload.vcpus,
    memoryMb: health.vm.resources?.memoryTotalMb ?? cookiePayload.memoryMb,
    expiresAt: cookiePayload.expiresAt,
    waylandReady: true,
    controlState: health.control?.state,
    locked: health.control?.locked,
    image: getConfiguredVcrImage(),
  };
}

export async function startDesktopSandbox(options: {
  requestOrigin: string | null;
  existingDesktop: DesktopTokenPayload | null;
  forceRestart?: boolean;
  language?: "en" | "zh-Hans";
}): Promise<{
  snapshot: DesktopHealthSnapshot;
  cookiePayload: Omit<DesktopTokenPayload, "iat">;
  createdNew: boolean;
}> {
  const externalHubUrl = getConfiguredExternalHubUrl();
  if (externalHubUrl) {
    const health = await probeHi0Status(externalHubUrl, 5_000);
    if (!health?.vm?.waylandReady) {
      throw new Error(
        `Configured HI0_HUB_URL (${externalHubUrl}) is not responding with waylandReady=true.`,
      );
    }
    await bindEveAgentToDesktop(externalHubUrl);
    if (options.language) {
      await syncDesktopLocale(externalHubUrl, options.language);
    }
    const cookiePayload: Omit<DesktopTokenPayload, "iat"> = {
      sandboxName: "external-hi0",
      desktopUrl: externalHubUrl,
      mode: "external",
      vcpus: health.vm.resources?.cpuCores,
      memoryMb: health.vm.resources?.memoryTotalMb,
    };
    return {
      createdNew: false,
      cookiePayload,
      snapshot: {
        status: "ready",
        ...cookiePayload,
        mcpUrl: `${externalHubUrl}/mcp?user=eve`,
        waylandReady: true,
        controlState: health.control?.state,
        locked: health.control?.locked,
      },
    };
  }

  // Reuse an already-live sandbox for this browser session unless restart was explicitly requested.
  if (options.existingDesktop && !options.forceRestart) {
    const live = await inspectDesktop(options.existingDesktop);
    if (live.status === "ready") {
      if (options.language) {
        await syncDesktopLocale(options.existingDesktop.desktopUrl, options.language);
      }
      return {
        createdNew: false,
        snapshot: live,
        cookiePayload: {
          sandboxName: options.existingDesktop.sandboxName,
          desktopUrl: options.existingDesktop.desktopUrl,
          mode: options.existingDesktop.mode,
          region: options.existingDesktop.region,
          vcpus: live.vcpus ?? options.existingDesktop.vcpus,
          memoryMb: live.memoryMb ?? options.existingDesktop.memoryMb,
          expiresAt: options.existingDesktop.expiresAt,
        },
      };
    }
  }

  if (options.existingDesktop?.sandboxName && options.forceRestart) {
    await stopDesktopSandbox(options.existingDesktop.sandboxName).catch(() => undefined);
  }

  const image = getConfiguredVcrImage();
  const vcpus = getConfiguredVcpus();
  const timeout = getConfiguredTimeoutMs();
  const region = (process.env.HI0_SANDBOX_REGION?.trim() || "iad1") as Parameters<
    typeof Sandbox.create
  >[0] extends { region?: infer R }
    ? R
    : never;
  const frameAncestors = buildAllowedFrameAncestors(options.requestOrigin);

  const sandbox = await Sandbox.create({
    image,
    ports: [HI0_PORT],
    resources: { vcpus },
    timeout,
    persistent: false,
    region,
    env: {
      HI0_ALLOWED_HOSTS: "*",
      HI0_ALLOWED_ORIGINS: "*",
      HI0_ALLOWED_FRAME_ANCESTORS: frameAncestors,
      HI0_EXTERNAL_AGENT_IDLE_YIELD_MS: "180000",
    },
    tags: {
      app: "eve-hi0",
    },
  });

  const desktopUrl = sandbox.domain(HI0_PORT).replace(/\/+$/, "");

  const shellQuote = (value: string) => `'${value.replace(/'/g, `'\\''`)}'`;
  const startCmd = [
    `export HI0_ALLOWED_HOSTS='*'`,
    `export HI0_ALLOWED_ORIGINS='*'`,
    `export HI0_ALLOWED_FRAME_ANCESTORS=${shellQuote(frameAncestors)}`,
    `export HI0_EXTERNAL_AGENT_IDLE_YIELD_MS='180000'`,
    `nohup /usr/local/bin/hi0-entrypoint-cloud.sh >/tmp/hi0-cloud.log 2>&1 </dev/null &`,
  ].join("; ");

  await sandbox.runCommand({
    cmd: "sh",
    args: ["-c", startCmd],
    sudo: true,
    env: {
      HI0_ALLOWED_HOSTS: "*",
      HI0_ALLOWED_ORIGINS: "*",
      HI0_ALLOWED_FRAME_ANCESTORS: frameAncestors,
      HI0_EXTERNAL_AGENT_IDLE_YIELD_MS: "180000",
    },
  });

  // Poll until the Hi0 Wayland compositor + Hub report waylandReady=true.
  const deadline = Date.now() + 45_000;
  let health: Hi0StatusPayload | null = null;
  while (Date.now() < deadline) {
    health = await probeHi0Status(desktopUrl, 3_000);
    if (health?.vm?.waylandReady) break;
    await new Promise((resolve) => setTimeout(resolve, 900));
  }

  if (!health?.vm?.waylandReady) {
    await sandbox.stop().catch(() => undefined);
    throw new Error("Hi0 desktop inside Vercel Sandbox did not become ready within 45 seconds.");
  }

  await bindEveAgentToDesktop(desktopUrl);
  if (options.language) {
    await syncDesktopLocale(desktopUrl, options.language);
  }

  const expiresAt = sandbox.expiresAt?.getTime() ?? Date.now() + timeout;
  const memoryMb = health.vm.resources?.memoryTotalMb ?? sandbox.memory ?? vcpus * 2048;
  const cpuCores = health.vm.resources?.cpuCores ?? sandbox.vcpus ?? vcpus;

  const cookiePayload: Omit<DesktopTokenPayload, "iat"> = {
    sandboxName: sandbox.name,
    desktopUrl,
    mode: "vercel-sandbox",
    region: sandbox.region,
    vcpus: cpuCores,
    memoryMb,
    expiresAt,
  };

  return {
    createdNew: true,
    cookiePayload,
    snapshot: {
      status: "ready",
      ...cookiePayload,
      mcpUrl: `${desktopUrl}/mcp?user=eve`,
      waylandReady: true,
      controlState: health.control?.state,
      locked: health.control?.locked,
      image,
    },
  };
}

export async function stopDesktopSandbox(sandboxName: string): Promise<void> {
  if (!sandboxName || sandboxName === "external-hi0") return;
  try {
    const sandbox = await Sandbox.get({ name: sandboxName });
    await sandbox.stop();
  } catch {
    // Sandbox may already be stopped or expired.
  }
}

export async function extendDesktopSandbox(
  sandboxName: string,
  extraMs = 5 * 60 * 1000,
): Promise<number> {
  const sandbox = await Sandbox.get({ name: sandboxName });
  await sandbox.extendTimeout(extraMs);
  return sandbox.expiresAt?.getTime() ?? Date.now() + extraMs;
}
