"use client";

import { AlertCircleIcon, ArrowRightIcon, Loader2Icon, LockIcon } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BrandLockup } from "./brand-marks";

export function PasswordGate({
  passwordConfigured,
  onAuthenticated,
}: {
  readonly passwordConfigured: boolean;
  readonly onAuthenticated: () => void;
}) {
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
        setError(data.error || "Incorrect password.");
        return;
      }
      setPassword("");
      onAuthenticated();
    } catch {
      setError("Network error.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-background px-6 text-foreground">
      <div aria-hidden="true" className="hi0-stage-backdrop pointer-events-none absolute inset-0 opacity-70" />

      <div className="relative z-10 flex w-full max-w-[296px] flex-col items-center gap-7">
        <BrandLockup size="md" />

        {passwordConfigured ? (
          <form className="w-full space-y-2.5" onSubmit={(e) => void handleSubmit(e)}>
            <Input
              aria-label="Password"
              autoComplete="current-password"
              autoFocus
              className="h-10 rounded-xl bg-card px-3.5 text-sm shadow-none"
              disabled={submitting}
              id="eve-hi0-password"
              onChange={(e) => setPassword(e.currentTarget.value)}
              placeholder="Password"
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
                  <span>Continue</span>
                  <ArrowRightIcon className="size-3.5" />
                </>
              )}
            </Button>
          </form>
        ) : (
          <div className="flex w-full items-center gap-2.5 rounded-xl border bg-card px-3.5 py-3 text-muted-foreground text-xs">
            <LockIcon className="size-3.5 shrink-0" />
            <span>
              Set <code className="font-mono text-foreground">EVE_CHAT_PASSWORD</code> in Vercel
              environment variables.
            </span>
          </div>
        )}
      </div>
    </main>
  );
}
