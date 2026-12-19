"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { AtmosphereBackground } from "@/components/atmosphere/AtmosphereBackground";
import { Button, Card, Input } from "@/components/ui/primitives";
import { useApp } from "@/components/providers";
import { apiFetch, setStoredToken } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const { refreshProfile, refreshEnvironment } = useApp();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifyToken, setVerifyToken] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ access_token: string; dev_verification_token?: string }>(
        "/api/auth/register",
        {
          method: "POST",
          body: JSON.stringify({
            full_name: fullName,
            email,
            password,
            accept_terms: acceptTerms,
          }),
        }
      );
      if (typeof window !== "undefined") {
        window.localStorage.removeItem("clearair_demo_opt_in");
      }
      setStoredToken(res.access_token);
      await refreshProfile();
      void refreshEnvironment();
      if (res.dev_verification_token) {
        setVerifyToken(res.dev_verification_token);
      } else {
        router.push("/dashboard");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : tCommon("offlineNotice"));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyNow = async () => {
    if (!verifyToken) return;
    setLoading(true);
    try {
      await apiFetch("/api/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ token: verifyToken }),
      });
      setVerified(true);
      await refreshProfile();
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : tCommon("offlineNotice"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="relative flex flex-1 items-center justify-center px-4 py-12 overflow-hidden">
        <AtmosphereBackground variant="public" bandOverride="good" showCaption={false} />
        <Card className="relative z-10 w-full max-w-md p-6 sm:p-8 space-y-5 bg-[var(--bg-surface)]/95 backdrop-blur-sm">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{tAuth("registerTitle")}</h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{tAuth("registerSubtitle")}</p>
          </div>

          {error && (
            <div className="rounded-[8px] border border-[var(--alert)] bg-[var(--aqi-very-poor-bg)] p-3 text-xs text-[var(--alert)]">
              {error}
            </div>
          )}

          {verifyToken ? (
            <div className="space-y-4 rounded-[10px] border border-[var(--accent)] bg-[var(--accent-soft)]/50 p-4 text-xs">
              <div className="font-semibold text-[var(--accent)]">{tAuth("verifyCreated")}</div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={handleVerifyNow} loading={loading}>
                  {verified ? tCommon("saved") : tAuth("verifyBtn")}
                </Button>
                <Button variant="outline" onClick={() => router.push("/dashboard")}>
                  {tAuth("continueDash")}
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-medium mb-1">
                  {tAuth("fullNameLabel")}
                </label>
                <Input
                  id="reg-name"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="reg-email" className="block text-xs font-medium mb-1">
                  {tAuth("emailLabel")}
                </label>
                <Input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                />
              </div>
              <div>
                <label htmlFor="reg-password" className="block text-xs font-medium mb-1">
                  {tAuth("passwordMinLabel")}
                </label>
                <Input
                  id="reg-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  required
                  className="mt-0.5 h-4 w-4 rounded border-[var(--border)] accent-[var(--accent)]"
                />
                <span>
                  {tAuth("acceptTermsPrefix")}{" "}
                  <Link href="/privacy" className="font-medium text-[var(--accent)] underline">
                    {tAuth("privacyLink")}
                  </Link>{" "}
                  ·{" "}
                  <Link href="/terms" className="font-medium text-[var(--accent)] underline">
                    {tAuth("termsLink")}
                  </Link>
                </span>
              </label>

              <Button type="submit" loading={loading} className="w-full" size="lg">
                {tAuth("createAccountLink")}
              </Button>
            </form>
          )}

          <p className="text-center text-xs text-[var(--text-secondary)] border-t border-[var(--border)] pt-4">
            {tAuth("alreadyHaveAccount")}{" "}
            <Link href="/login" className="font-medium text-[var(--accent)] underline">
              {tAuth("signInLink")}
            </Link>
          </p>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
