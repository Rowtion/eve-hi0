"use client";

import {
  AlertCircleIcon,
  ExternalLinkIcon,
  Loader2Icon,
  LogOutIcon,
  MessageSquareIcon,
  MonitorIcon,
  PlayIcon,
  PlusIcon,
  PowerOffIcon,
  RefreshCwIcon,
  XIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { type Locale, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { AgentChat } from "./agent-chat";
import { BrandLockup, Hi0Mark } from "./brand-marks";
import { PasswordGate } from "./password-gate";

interface AuthStatus {
  authenticated: boolean;
  passwordRequired: boolean;
  passwordConfigured: boolean;
}

interface DesktopSnapshot {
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

const BOOT_PHASE_COUNT = 4;

function formatRemaining(expiresAt: number | undefined, now: number): string | null {
  if (!expiresAt) return null;
  const remainingSec = Math.max(0, Math.floor((expiresAt - now) / 1000));
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  if (mins >= 60) {
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  }
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function DesktopWorkspace({
  sessionId,
  sessionless = false,
}: {
  readonly sessionId?: string;
  readonly sessionless?: boolean;
}) {
  const { locale, m, setLocale } = useI18n();
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [desktop, setDesktop] = useState<DesktopSnapshot | null>(null);
  const [booting, setBooting] = useState(false);
  const [bootPhaseIdx, setBootPhaseIdx] = useState(0);
  const [stopping, setStopping] = useState(false);
  const [extending, setExtending] = useState(false);
  const [desktopError, setDesktopError] = useState<string | null>(null);
  const [iframeKey, setIframeKey] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [systemTheme, setSystemTheme] = useState<"light" | "dark">("dark");
  const [leftWidth, setLeftWidth] = useState(400);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const howDialogRef = useRef<HTMLDialogElement | null>(null);

  const openHowItWorks = useCallback(() => {
    const el = howDialogRef.current;
    if (el && !el.open) {
      el.showModal();
    }
  }, []);

  const closeHowItWorks = useCallback(() => {
    const el = howDialogRef.current;
    if (el?.open) {
      el.close();
    }
  }, []);

  useEffect(() => {
    const el = howDialogRef.current;
    if (!el || "closedBy" in HTMLDialogElement.prototype) return;
    const onBackdropClick = (event: MouseEvent) => {
      if (event.target !== el) return;
      const rect = el.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) el.close();
    };
    el.addEventListener("click", onBackdropClick);
    return () => el.removeEventListener("click", onBackdropClick);
  }, []);
  const [mobileTab, setMobileTab] = useState<"chat" | "desktop">("chat");
  const [hasActiveSession, setHasActiveSession] = useState(Boolean(sessionId));
  const startInFlightRef = useRef<Promise<boolean> | null>(null);

  // Sync explicit theme query param to the embedded Hi0 iframe (ensures Safari theme parity).
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => setSystemTheme(mq.matches ? "dark" : "light");
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/status", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as AuthStatus;
      setAuth(data);
    } catch {
      setAuth({
        authenticated: false,
        passwordRequired: true,
        passwordConfigured: true,
      });
    }
  }, []);

  const fetchDesktopStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/desktop/status", { cache: "no-store" });
      if (res.status === 401) {
        setAuth((prev) => (prev ? { ...prev, authenticated: false } : prev));
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { ok?: boolean; desktop?: DesktopSnapshot };
      if (data.ok && data.desktop) {
        setDesktop(data.desktop);
      }
    } catch {
      // Ignore transient poll errors.
    }
  }, []);

  useEffect(() => {
    void fetchAuthStatus();
  }, [fetchAuthStatus]);

  useEffect(() => {
    if (!auth?.authenticated) return;
    void fetchDesktopStatus();
  }, [auth?.authenticated, fetchDesktopStatus]);

  // Gently refresh live desktop health while running & tab visible.
  useEffect(() => {
    if (!auth?.authenticated || desktop?.status !== "ready") return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchDesktopStatus();
      }
    }, 20_000);
    return () => window.clearInterval(interval);
  }, [auth?.authenticated, desktop?.status, fetchDesktopStatus]);

  // Countdown tick while a timed sandbox is live.
  useEffect(() => {
    if (desktop?.status !== "ready" || !desktop.expiresAt) return;
    const tick = window.setInterval(() => setNowMs(Date.now()), 1_000);
    return () => window.clearInterval(tick);
  }, [desktop?.status, desktop?.expiresAt]);

  // Cycle concise boot progress labels while Sandbox boots.
  useEffect(() => {
    if (!booting) {
      setBootPhaseIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setBootPhaseIdx((prev) => Math.min(prev + 1, BOOT_PHASE_COUNT - 1));
    }, 3_000);
    return () => window.clearInterval(timer);
  }, [booting]);

  // Pointer drag handler for the split-pane divider.
  useEffect(() => {
    if (!draggingSplit) return;
    const onMove = (event: PointerEvent) => {
      const next = Math.max(320, Math.min(620, event.clientX));
      setLeftWidth(next);
    };
    const onUp = () => setDraggingSplit(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [draggingSplit]);

  const startDesktop = useCallback(
    async (forceRestart = false): Promise<boolean> => {
      if (!forceRestart && desktop?.status === "ready") return true;
      if (startInFlightRef.current && !forceRestart) {
        return startInFlightRef.current;
      }

      const task = (async () => {
        setBooting(true);
        setDesktopError(null);
        try {
          const res = await fetch("/api/desktop/start", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ forceRestart, locale }),
          });
          const data = (await res.json()) as {
            ok?: boolean;
            desktop?: DesktopSnapshot;
            error?: string;
          };
          if (!res.ok || !data.ok || !data.desktop) {
            setDesktopError(data.error || m.workspace.failedToLaunch);
            return false;
          }
          setDesktop(data.desktop);
          setIframeKey((k) => k + 1);
          return true;
        } catch (err) {
          setDesktopError(err instanceof Error ? err.message : m.common.networkError);
          return false;
        } finally {
          setBooting(false);
          startInFlightRef.current = null;
        }
      })();

      startInFlightRef.current = task;
      return task;
    },
    [desktop?.status, locale, m.common.networkError, m.workspace.failedToLaunch],
  );

  const stopDesktop = useCallback(async () => {
    if (stopping) return;
    setStopping(true);
    setDesktopError(null);
    try {
      await fetch("/api/desktop/stop", { method: "POST" });
      setDesktop((prev) => ({
        status: "stopped",
        mode: prev?.mode ?? "vercel-sandbox",
        image: prev?.image,
      }));
    } catch {
      setDesktopError(m.workspace.unableToStop);
    } finally {
      setStopping(false);
    }
  }, [m.workspace.unableToStop, stopping]);

  const extendDesktop = useCallback(async () => {
    if (extending) return;
    setExtending(true);
    try {
      const res = await fetch("/api/desktop/extend", { method: "POST" });
      const data = (await res.json()) as { ok?: boolean; expiresAt?: number };
      if (res.ok && data.ok && data.expiresAt) {
        setDesktop((prev) => (prev ? { ...prev, expiresAt: data.expiresAt } : prev));
      }
    } finally {
      setExtending(false);
    }
  }, [extending]);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuth((prev) => (prev ? { ...prev, authenticated: false } : prev));
  }, []);

  const desktopReady = desktop?.status === "ready" && Boolean(desktop.desktopUrl);

  const handleToggleLocale = useCallback(() => {
    const next: Locale = locale === "zh" ? "en" : "zh";
    setLocale(next);
    if (desktopReady) {
      void fetch("/api/desktop/locale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: next }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { synced?: boolean } | null) => {
          if (data?.synced) {
            setIframeKey((k) => k + 1);
          }
        })
        .catch(() => undefined);
    }
  }, [desktopReady, locale, setLocale]);

  const embedSrc = useMemo(() => {
    if (!desktop?.desktopUrl) return null;
    const base = desktop.desktopUrl.replace(/\/+$/, "");
    return `${base}/?embed=1&theme=${systemTheme}`;
  }, [desktop?.desktopUrl, systemTheme]);

  const remainingLabel = formatRemaining(desktop?.expiresAt, nowMs);

  if (auth === null) {
    return (
      <main className="flex h-dvh items-center justify-center bg-background text-muted-foreground">
        <Loader2Icon className="size-4 animate-spin" />
      </main>
    );
  }

  if (!auth.authenticated) {
    return (
      <PasswordGate
        onAuthenticated={() => {
          setAuth((prev) => (prev ? { ...prev, authenticated: true } : prev));
        }}
        passwordConfigured={auth.passwordConfigured}
      />
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      {/* Single minimal studio top chrome */}
      <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-border/80 bg-background/95 px-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <a
            aria-label={m.workspace.homeAria}
            className="inline-flex items-center transition-opacity hover:opacity-80"
            href="/"
          >
            <BrandLockup size="sm" />
          </a>

          <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-border/90" />

          <div className="flex items-center gap-1">
            <a
              aria-label={m.workspace.githubAria}
              className="inline-flex size-6 items-center justify-center rounded-[6px] border border-border/85 bg-transparent text-muted-foreground transition-colors hover:border-foreground/20 hover:bg-accent/70 hover:text-foreground"
              href="https://github.com/Rowtion/eve-hi0"
              rel="noreferrer"
              target="_blank"
              title={m.workspace.githubTitle}
            >
              <svg aria-hidden="true" className="size-3 fill-current" viewBox="0 0 16 16">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
              </svg>
            </a>
            <button
              aria-label={m.workspace.howItWorks}
              className="inline-flex size-6 items-center justify-center rounded-[6px] border border-border/85 bg-transparent font-medium text-[0.6875rem] leading-none text-muted-foreground transition-colors hover:border-foreground/20 hover:bg-accent/70 hover:text-foreground"
              onClick={openHowItWorks}
              title={m.workspace.howItWorks}
              type="button"
            >
              ?
            </button>
            <button
              aria-label={m.common.languageToggleTooltip}
              className="inline-flex h-6 min-w-6 items-center justify-center rounded-[6px] border border-border/85 bg-transparent px-1.5 font-medium text-[0.6875rem] leading-none text-muted-foreground transition-colors hover:border-foreground/20 hover:bg-accent/70 hover:text-foreground"
              onClick={handleToggleLocale}
              title={m.common.languageToggleTooltip}
              type="button"
            >
              {m.common.languageToggleLabel}
            </button>
          </div>

          {hasActiveSession ? (
            <>
              <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-border/90" />
              <Button
                aria-label={m.workspace.newChatAria}
                className="h-7 gap-1 rounded-md px-2 font-medium text-[0.75rem] text-muted-foreground hover:text-foreground"
                onClick={() => window.location.assign("/")}
                size="sm"
                type="button"
                variant="ghost"
              >
                <PlusIcon className="size-3.5" strokeWidth={1.75} />
                <span>{m.workspace.newChat}</span>
              </Button>
            </>
          ) : null}
        </div>

        {/* Narrow-viewport view switch */}
        <div className="flex items-center rounded-full border border-border/85 bg-muted/60 p-0.5 lg:hidden">
          <button
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium text-[0.75rem] leading-none transition-colors",
              mobileTab === "chat"
                ? "bg-background text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
            onClick={() => setMobileTab("chat")}
            type="button"
          >
            <MessageSquareIcon className="size-3" strokeWidth={1.75} />
            {m.workspace.tabChat}
          </button>
          <button
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium text-[0.75rem] leading-none transition-colors",
              mobileTab === "desktop"
                ? "bg-background text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
            onClick={() => setMobileTab("desktop")}
            type="button"
          >
            <MonitorIcon className="size-3" strokeWidth={1.75} />
            {m.workspace.tabDesktop}
          </button>
        </div>

        {/* Quiet desktop session controls */}
        <div className="flex items-center gap-1">
          {desktopReady ? (
            <>
              <div className="mr-0.5 hidden h-6.5 items-center rounded-full border border-border/80 bg-muted/55 pl-2.5 pr-1 text-[0.6875rem] text-muted-foreground sm:inline-flex">
                <span aria-hidden="true" className="mr-1.5 size-1.5 rounded-full bg-emerald-500" />
                <span className="font-mono font-medium tabular-nums text-foreground/80">
                  {remainingLabel ?? m.workspace.liveStatus}
                </span>
                {desktop?.mode === "vercel-sandbox" ? (
                  <>
                    <span aria-hidden="true" className="mx-1.5 h-3 w-px bg-border" />
                    <button
                      className="inline-flex h-5 items-center rounded-full px-1.5 font-mono font-medium text-[0.6875rem] text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:opacity-50"
                      disabled={extending}
                      onClick={() => void extendDesktop()}
                      title={m.workspace.extendTooltip}
                      type="button"
                    >
                      {extending ? "…" : "+10m"}
                    </button>
                  </>
                ) : null}
              </div>

              <Button
                aria-label={m.workspace.reloadDesktopAria}
                className="size-7 rounded-md p-0 text-muted-foreground hover:text-foreground"
                onClick={() => setIframeKey((k) => k + 1)}
                size="icon-sm"
                title={m.workspace.reloadDesktop}
                type="button"
                variant="ghost"
              >
                <RefreshCwIcon className="size-3.5" strokeWidth={1.75} />
              </Button>

              {desktop?.desktopUrl ? (
                <Button
                  asChild
                  className="hidden size-7 rounded-md p-0 text-muted-foreground hover:text-foreground md:inline-flex"
                  size="icon-sm"
                  title={m.workspace.openNewTab}
                  variant="ghost"
                >
                  <a
                    aria-label={m.workspace.openNewTab}
                    href={desktop.desktopUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    <ExternalLinkIcon className="size-3.5" strokeWidth={1.75} />
                  </a>
                </Button>
              ) : null}

              {desktop?.mode === "vercel-sandbox" ? (
                <Button
                  className="h-7 gap-1 rounded-md px-2 font-medium text-[0.75rem] text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  disabled={stopping}
                  onClick={() => void stopDesktop()}
                  size="sm"
                  title={m.workspace.stopTooltip}
                  type="button"
                  variant="ghost"
                >
                  <PowerOffIcon className="size-3.5" strokeWidth={1.75} />
                  <span className="hidden sm:inline">
                    {stopping ? m.workspace.stopping : m.workspace.stop}
                  </span>
                </Button>
              ) : null}
            </>
          ) : (
            <Button
              className="h-7 gap-1.5 rounded-full px-3 font-medium text-[0.75rem] lg:hidden"
              disabled={booting}
              onClick={() => void startDesktop(false)}
              size="sm"
              type="button"
            >
              {booting ? (
                <Loader2Icon className="size-3 animate-spin" />
              ) : (
                <PlayIcon className="size-2.5 fill-current" />
              )}
              <span>{booting ? m.workspace.booting : m.workspace.launch}</span>
            </Button>
          )}

          {auth.passwordRequired ? (
            <Button
              aria-label={m.workspace.signOut}
              className="size-7 rounded-md p-0 text-muted-foreground hover:text-foreground"
              onClick={() => void signOut()}
              size="icon-sm"
              title={m.workspace.signOut}
              type="button"
              variant="ghost"
            >
              <LogOutIcon className="size-3.5" strokeWidth={1.75} />
            </Button>
          ) : null}
        </div>
      </header>

      {/* Main split workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left Pane: eve Chat */}
        <div
          className={cn(
            "min-h-0 shrink-0 flex-col bg-background",
            mobileTab === "chat"
              ? "relative z-10 flex w-full lg:static lg:z-auto lg:w-auto"
              : "hidden lg:flex",
          )}
        >
          <div
            className="h-full w-full lg:w-[var(--left-pane-width)]"
            style={{ ["--left-pane-width" as string]: `${leftWidth}px` }}
          >
            <AgentChat
              desktopBooting={booting}
              desktopReady={desktopReady}
              onActiveSessionChange={setHasActiveSession}
              onEnsureDesktop={() => startDesktop(false)}
              sessionId={sessionId}
              sessionless={sessionless}
            />
          </div>
        </div>

        {/* Hairline split resize handle */}
        <div
          aria-label={m.workspace.resizeAria}
          aria-orientation="vertical"
          className="group relative hidden w-px shrink-0 cursor-col-resize bg-border lg:block"
          onPointerDown={() => setDraggingSplit(true)}
          role="separator"
        >
          <div
            className={cn(
              "absolute inset-y-0 -right-1 -left-1 transition-colors group-hover:bg-foreground/10",
              draggingSplit ? "bg-foreground/15" : "",
            )}
          />
        </div>

        {/* Right Pane: Hi0 Wayland Desktop (kept mounted offscreen on narrow Chat tab) */}
        <section
          aria-hidden={mobileTab !== "desktop" ? true : undefined}
          aria-label={m.workspace.desktopAria}
          className={cn(
            "relative flex min-h-0 min-w-0 flex-1 flex-col bg-[var(--stage-bg)]",
            mobileTab === "desktop"
              ? "relative z-10 lg:static lg:z-auto"
              : "pointer-events-none invisible absolute inset-0 z-0 -translate-x-[200vw] lg:pointer-events-auto lg:visible lg:static lg:z-auto lg:translate-x-0",
          )}
        >
          {desktopReady && embedSrc ? (
            <div className="relative h-full w-full">
              <iframe
                allow="clipboard-read; clipboard-write"
                className={cn(
                  "h-full w-full border-0 bg-[var(--stage-bg)]",
                  draggingSplit ? "pointer-events-none" : "",
                )}
                key={`${embedSrc}:${iframeKey}`}
                src={embedSrc}
                title={m.workspace.desktopTitle}
              />
            </div>
          ) : (
            <div className="relative flex h-full w-full items-center justify-center overflow-hidden p-8">
              <div aria-hidden="true" className="hi0-stage-backdrop pointer-events-none absolute inset-0" />

              <div className="relative z-10 flex w-full max-w-xs flex-col items-center gap-5 text-center">
                <Hi0Mark className="h-7 text-foreground/85" />

                {booting ? (
                  <div className="flex w-44 flex-col items-center gap-2.5">
                    <div className="h-0.5 w-full overflow-hidden rounded-full bg-border">
                      <div
                        className="h-full rounded-full bg-foreground/75 transition-all duration-700"
                        style={{
                          width: `${Math.min(92, ((bootPhaseIdx + 1) / BOOT_PHASE_COUNT) * 85)}%`,
                        }}
                      />
                    </div>
                    <span className="font-mono text-[0.75rem] text-muted-foreground">
                      {m.workspace.bootPhases[bootPhaseIdx]}
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    {desktopError ? (
                      <div
                        className="flex items-center gap-2 rounded-full border border-destructive/30 bg-destructive/10 px-3 py-1 text-[0.75rem] text-destructive"
                        role="alert"
                      >
                        <AlertCircleIcon className="size-3.5 shrink-0" />
                        <span>{desktopError}</span>
                      </div>
                    ) : null}

                    <Button
                      className="h-8.5 gap-2 rounded-full px-4.5 font-medium text-[0.8125rem] shadow-none"
                      onClick={() => void startDesktop(false)}
                      type="button"
                    >
                      <PlayIcon className="size-3 fill-current" />
                      {m.workspace.launchDesktop}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* How it works — native top-layer light-dismiss dialog */}
      <dialog
        aria-labelledby="hi0-how-title"
        className="hi0-how-dialog"
        ref={howDialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
      >
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2.5">
            <BrandLockup size="sm" />
            <span aria-hidden="true" className="h-3 w-px bg-border" />
            <h2 className="font-medium text-foreground text-xs" id="hi0-how-title">
              {m.workspace.howItWorks}
            </h2>
          </div>
          <button
            aria-label={m.common.close}
            className="inline-flex size-6.5 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            onClick={closeHowItWorks}
            type="button"
          >
            <XIcon className="size-3.5" />
          </button>
        </div>

        <div className="space-y-3.5 px-4 py-4 text-[13px] leading-relaxed">
          {m.workspace.howSteps.map((step, idx) => (
            <div className="flex gap-3" key={step.title}>
              <span className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                0{idx + 1}
              </span>
              <div>
                <p className="font-medium text-foreground">{step.title}</p>
                <p className="mt-0.5 text-muted-foreground text-xs">{step.body}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between border-t bg-muted/35 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-3 text-muted-foreground">
            <a
              className="transition-colors hover:text-foreground"
              href="https://github.com/Rowtion/eve-hi0"
              rel="noreferrer"
              target="_blank"
            >
              GitHub ↗
            </a>
            <a
              className="transition-colors hover:text-foreground"
              href="https://hi0.app"
              rel="noreferrer"
              target="_blank"
            >
              hi0.app ↗
            </a>
            <a
              className="transition-colors hover:text-foreground"
              href="https://eve.dev"
              rel="noreferrer"
              target="_blank"
            >
              eve.dev ↗
            </a>
          </div>
          <Button
            className="h-7 px-2.5 text-xs"
            onClick={closeHowItWorks}
            size="sm"
            type="button"
            variant="secondary"
          >
            {m.common.done}
          </Button>
        </div>
      </dialog>
    </div>
  );
}
