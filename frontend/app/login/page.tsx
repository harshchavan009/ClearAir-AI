"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { AtmosphereBackground } from "@/components/atmosphere/AtmosphereBackground";
import { Button, Card, Input } from "@/components/ui/primitives";
import { useApp } from "@/components/providers";
import { apiFetch, setStoredToken } from "@/lib/api";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const { refreshProfile, refreshEnvironment } = useApp();
  const nextUrl = searchParams.get("next") || "/dashboard";

  const [mode, setMode] = useState<"login" | "reset_request" | "reset_confirm">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loadingAction, setLoadingAction] = useState<"login" | "demo" | "reset" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const loading = loadingAction !== null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAction("login");
    setError(null);
    try {
      const res = await apiFetch<{ access_token: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (typeof window !== "undefined") {
        window.localStorage.removeItem("clearair_demo_opt_in");
      }
      setStoredToken(res.access_token);
      await refreshProfile();
      void refreshEnvironment();
      router.push(nextUrl.startsWith("/") ? nextUrl : "/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : tCommon("offlineNotice"));
    } finally {
      setLoadingAction(null);
    }
  };

  const handleDemoSession = async () => {
    setLoadingAction("demo");
    setError(null);
    try {
      const res = await apiFetch<{ access_token: string }>("/api/auth/demo-session", {
        method: "POST",
      });
      if (typeof window !== "undefined") {
        window.localStorage.setItem("clearair_demo_opt_in", "1");
      }
      setStoredToken(res.access_token);
      await refreshProfile();
      void refreshEnvironment(true);
      router.push("/dashboard");
    } catch (err) {
      if (typeof window !== "undefined") {
        window.localStorage.removeItem("clearair_demo_opt_in");
      }
      setError(err instanceof Error ? err.message : tCommon("offlineNotice"));
    } finally {
      setLoadingAction(null);
    }
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAction("reset");
    setError(null);
    try {
      const res = await apiFetch<{ message: string; dev_reset_token?: string }>(
        "/api/auth/password-reset/request",
        { method: "POST", body: JSON.stringify({ email: email.trim() }) }
      );
      setInfo(res.message + (res.dev_reset_token ? ` (${res.dev_reset_token})` : ""));
      if (res.dev_reset_token) setResetToken(res.dev_reset_token);
      setMode("reset_confirm");
    } catch (err) {
      setError(err instanceof Error ? err.message : tCommon("offlineNotice"));
    } finally {
      setLoadingAction(null);
    }
  };

  const handleResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAction("reset");
    setError(null);
    try {
      await apiFetch("/api/auth/password-reset/confirm", {
        method: "POST",
        body: JSON.stringify({ token: resetToken, new_password: newPassword }),
      });
      setInfo(tCommon("saved"));
      setMode("login");
    } catch (err) {
      setError(err instanceof Error ? err.message : tCommon("offlineNotice"));
    } finally {
      setLoadingAction(null);
    }
  };

  return (
    <Card className="relative z-10 w-full max-w-md p-6 sm:p-8 space-y-5 bg-[var(--bg-surface)]/95 backdrop-blur-sm">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {mode === "login" ? tAuth("loginTitle") : tAuth("resetTitle")}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {tAuth("loginSubtitle")}
        </p>
      </div>

      {info && (
        <div className="rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)] p-3 text-xs text-[var(--accent)] break-all">
          {info}
        </div>
      )}
      {error && (
        <div className="rounded-[8px] border border-[var(--alert)] bg-[var(--aqi-very-poor-bg)] p-3 text-xs text-[var(--alert)]">
          {error}
        </div>
      )}

      {mode === "login" && (
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium mb-1">
              {tAuth("emailLabel")}
            </label>
            <Input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="login-password" className="text-xs font-medium">
                {tAuth("passwordLabel")}
              </label>
              <button
                type="button"
                onClick={() => setMode("reset_request")}
                className="text-xs text-[var(--accent)] underline"
              >
                {tAuth("forgotPassword")}
              </button>
            </div>
            <Input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <Button type="submit" loading={loadingAction === "login"} disabled={loading} className="w-full" size="lg">
            {tAuth("signInBtn")}
          </Button>
        </form>
      )}

      {mode === "reset_request" && (
        <form onSubmit={handleResetRequest} className="space-y-4">
          <div>
            <label htmlFor="reset-email" className="block text-xs font-medium mb-1">
              {tAuth("emailLabel")}
            </label>
            <Input id="reset-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <Button type="submit" loading={loadingAction === "reset"} disabled={loading} className="w-full">
            {tAuth("resetTitle")}
          </Button>
          <button
            type="button"
            onClick={() => setMode("login")}
            className="w-full text-center text-xs text-[var(--text-secondary)] underline"
          >
            {tAuth("signInLink")}
          </button>
        </form>
      )}

      {mode === "reset_confirm" && (
        <form onSubmit={handleResetConfirm} className="space-y-4">
          <div>
            <label htmlFor="reset-token" className="block text-xs font-medium mb-1">
              Token
            </label>
            <Input id="reset-token" required value={resetToken} onChange={(e) => setResetToken(e.target.value)} />
          </div>
          <div>
            <label htmlFor="new-pw" className="block text-xs font-medium mb-1">
              {tAuth("passwordMinLabel")}
            </label>
            <Input
              id="new-pw"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <Button type="submit" loading={loadingAction === "reset"} disabled={loading} className="w-full">
            {tCommon("save")}
          </Button>
        </form>
      )}

      <div className="border-t border-[var(--border)] pt-4 space-y-3">
        <Button
          type="button"
          variant="outline"
          onClick={handleDemoSession}
          loading={loadingAction === "demo"}
          disabled={loading}
          className="w-full"
        >
          {tAuth("demoBtn")}
        </Button>
        <p className="text-center text-xs text-[var(--text-secondary)]">
          {tAuth("noAccount")}{" "}
          <Link href="/register" className="font-medium text-[var(--accent)] underline">
            {tAuth("createAccountLink")}
          </Link>
        </p>
      </div>
    </Card>
  );
}

export default function LoginPage() {
  const tCommon = useTranslations("common");

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="relative flex flex-1 items-center justify-center px-4 py-12 overflow-hidden">
        <AtmosphereBackground variant="public" bandOverride="good" showCaption={false} />
        <Suspense fallback={<div className="relative z-10 text-sm text-[var(--text-secondary)]">{tCommon("loading")}</div>}>
          <LoginFormInner />
        </Suspense>
      </main>
      <PublicFooter />
    </div>
  );
}
