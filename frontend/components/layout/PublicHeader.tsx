"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { DisplayMenu } from "@/components/layout/DisplayMenu";
import { getLocaleMeta } from "@/i18n/locales";

export function PublicHeader({ overHero = false }: { overHero?: boolean }) {
  const pathname = usePathname();
  const { user, preferences } = useApp();
  const tNav = useTranslations("nav");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  React.useEffect(() => {
    if (!overHero) return;
    const onScroll = () => setScrolled(window.scrollY > 44);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overHero]);

  const isTransparent = overHero && !scrolled && !mobileOpen;

  const navItems = [
    { href: "/", label: tNav("home") },
    { href: "/features", label: tNav("features") },
    { href: "/how-it-works", label: tNav("howItWorks") },
    { href: "/learn", label: tNav("learn") },
    { href: "/engineering", label: tNav("engineering") },
    { href: "/about", label: tNav("about") },
  ];

  const langMeta = getLocaleMeta(preferences.language);

  return (
    <header
      className={`${
        overHero ? "fixed inset-x-0 top-0" : "sticky top-0"
      } z-40 transition-colors duration-300 ${
        isTransparent
          ? "border-b border-white/10 bg-[#23282F]/35 text-[#F8F6F1] backdrop-blur-sm"
          : "border-b border-[var(--border)] bg-[var(--bg-surface)]/95 text-[var(--text-primary)] backdrop-blur-md"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
        >
          <BrandLogo lightText={isTransparent} />
        </Link>

        <nav className="hidden items-center gap-6 lg:flex" aria-label={tNav("home")}>
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-sm font-medium transition-colors ${
                  isTransparent
                    ? active
                      ? "text-[#9FC8E8]"
                      : "text-[#F8F6F1]/85 hover:text-[#F8F6F1]"
                    : active
                      ? "text-[var(--accent)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <DisplayMenu />

          {user ? (
            <Link
              href="/dashboard"
              className="inline-flex h-9 items-center rounded-[8px] bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)]"
            >
              {tNav("openWorkspace")}
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className={`inline-flex h-9 items-center rounded-[8px] border px-3.5 text-sm font-medium transition-colors ${
                  isTransparent
                    ? "border-white/25 bg-white/10 text-[#F8F6F1] hover:bg-white/20"
                    : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                {tNav("login")}
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex h-9 items-center rounded-[8px] bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)]"
              >
                {tNav("openWorkspace")}
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <DisplayMenu compact />
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[var(--border)] bg-[var(--bg-surface)] px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-1" aria-label={tNav("home")}>
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center rounded-[8px] px-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 flex flex-col gap-2 border-t border-[var(--border)] pt-3">
            <div className="flex items-center justify-between px-1 text-xs text-[var(--text-secondary)]">
              <span>{langMeta.nativeName}</span>
              <Link
                href="/methodology"
                onClick={() => setMobileOpen(false)}
                className="text-[var(--accent)] underline"
              >
                {tNav("methodology")}
              </Link>
            </div>
            {user ? (
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="flex h-11 items-center justify-center rounded-[8px] bg-[var(--accent)] text-sm font-medium text-[var(--on-accent)]"
              >
                {tNav("openWorkspace")}
              </Link>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex h-11 items-center justify-center rounded-[8px] border border-[var(--border)] text-sm font-medium"
                >
                  {tNav("login")}
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex h-11 items-center justify-center rounded-[8px] bg-[var(--accent)] text-sm font-medium text-[var(--on-accent)]"
                >
                  {tNav("getStarted")}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
