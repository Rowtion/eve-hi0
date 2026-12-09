"use client";

import { AlertCircleIcon, ArrowRightIcon, Loader2Icon, LockIcon } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { BrandLockup } from "./brand-marks";

export function PasswordGate({
  passwordConfigured,
  onAuthenticated,
}: {
  readonly passwordConfigured: boolean;
  readonly onAuthenticated: () => void;
}) {
  const { m, toggleLocale } = useI18n();
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(
          res.status === 401 ? m.gate.incorrectPassword : data.error || m.gate.incorrectPassword,
        );
        return;
      }
      setPassword("");
      onAuthenticated();
    } catch {
      setError(m.common.networkError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-background px-6 text-foreground">
      <div aria-hidden="true" className="hi0-stage-backdrop pointer-events-none absolute inset-0 opacity-70" />

      <div className="absolute top-3.5 right-4 z-20">
        <button
          aria-label={m.common.languageToggleTooltip}
          className="inline-flex h-6 min-w-6 items-center justify-center rounded-[6px] border border-border/85 bg-background/80 px-1.5 font-medium text-[0.6875rem] leading-none text-muted-foreground backdrop-blur-xs transition-colors hover:border-foreground/20 hover:bg-accent/70 hover:text-foreground"
          onClick={toggleLocale}
          title={m.common.languageToggleTooltip}
          type="button"
        >
          {m.common.languageToggleLabel}
        </button>
      </div>

      <div className="relative z-10 flex w-full max-w-[296px] flex-col items-center gap-7">
        <BrandLockup size="md" />

        {passwordConfigured ? (
          <form className="w-full space-y-2.5" onSubmit={(e) => void handleSubmit(e)}>
            <Input
              aria-label={m.gate.passwordPlaceholder}
              autoComplete="current-password"
              autoFocus
              className="h-10 rounded-xl bg-card px-3.5 text-sm shadow-none"
              disabled={submitting}
              id="eve-hi0-password"
              onChange={(e) => setPassword(e.currentTarget.value)}
              placeholder={m.gate.passwordPlaceholder}
              required
              type="password"
              value={password}
            />

            {error ? (
              <div
                className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-destructive text-xs"
                role="alert"
              >
                <AlertCircleIcon className="size-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            <Button
              className="h-10 w-full gap-1.5 rounded-xl font-medium text-[13px] shadow-none"
              disabled={submitting || !password.trim()}
              type="submit"
            >
              {submitting ? (
                <Loader2Icon className="size-3.5 animate-spin" />
              ) : (
                <>
                  <span>{m.gate.continueLabel}</span>
                  <ArrowRightIcon className="size-3.5" />
                </>
              )}
            </Button>
          </form>
        ) : (
          <div className="flex w-full items-center gap-2.5 rounded-xl border bg-card px-3.5 py-3 text-muted-foreground text-xs">
            <LockIcon className="size-3.5 shrink-0" />
            <span>
              {m.gate.envPrefix}
              <code className="font-mono text-foreground">EVE_CHAT_PASSWORD</code>
              {m.gate.envSuffix}
            </span>
          </div>
        )}
      </div>
    </main>
  );
}
