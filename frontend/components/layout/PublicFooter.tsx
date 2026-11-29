"use client";

import React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { BrandLogo } from "@/components/layout/BrandLogo";

export function PublicFooter() {
  const tLand = useTranslations("landing");
  const tNav = useTranslations("nav");
  const tAuth = useTranslations("auth");

  return (
    <footer className="mt-auto border-t border-[var(--border)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="space-y-3">
            <BrandLogo />
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {tLand("footerTagline")}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              {tLand("footerDesc")}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              {tNav("intelligenceGroup")}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/features" className="hover:text-[var(--text-primary)]">{tNav("features")}</Link></li>
              <li><Link href="/how-it-works" className="hover:text-[var(--text-primary)]">{tNav("howItWorks")}</Link></li>
              <li><Link href="/learn" className="hover:text-[var(--text-primary)]">{tNav("learn")}</Link></li>
              <li><Link href="/methodology" className="hover:text-[var(--text-primary)]">{tNav("methodology")}</Link></li>
              <li><Link href="/dashboard" className="hover:text-[var(--text-primary)]">{tNav("openWorkspace")}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              {tLand("transparencyKicker")}
            </h3>
            <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              {tLand("sourcesLine")}
            </p>
            <div className="mt-3">
              <Link href="/status" className="text-xs font-medium text-[var(--accent)] hover:underline">
                {tNav("status")}
              </Link>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              {tNav("accountGroup")}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/about" className="hover:text-[var(--text-primary)]">{tNav("about")}</Link></li>
              <li><Link href="/credits" className="hover:text-[var(--text-primary)]">{tLand("creditsBtn")}</Link></li>
              <li><Link href="/contact" className="hover:text-[var(--text-primary)]">{tNav("contact")}</Link></li>
              <li><Link href="/engineering" className="hover:text-[var(--text-primary)]">{tNav("engineering")}</Link></li>
              <li><Link href="/api-docs" className="hover:text-[var(--text-primary)]">{tNav("apiDocs")}</Link></li>
              <li><Link href="/privacy" className="hover:text-[var(--text-primary)]">{tAuth("privacyLink")}</Link></li>
              <li><Link href="/terms" className="hover:text-[var(--text-primary)]">{tAuth("termsLink")}</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-6 text-xs text-[var(--text-secondary)]">
          <p>{tLand("footerDisclaimer")}</p>
          <p>OpenStreetMap / CARTO MapLibre</p>
        </div>
      </div>
    </footer>
  );
}
