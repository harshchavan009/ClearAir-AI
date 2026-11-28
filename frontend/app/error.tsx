"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const tCommon = useTranslations("common");
  const tNav = useTranslations("nav");

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-page)] px-4 text-center">
      <div className="max-w-md rounded-[14px] border border-[var(--border)] bg-[var(--bg-surface)] p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[10px] bg-[var(--aqi-very-poor-bg)] text-[var(--alert)]">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-semibold text-[var(--text-primary)]">
          {tCommon("errorTitle")}
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {tCommon("errorBody")}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-2 rounded-[8px] bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--on-accent)]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{tCommon("tryAgain")}</span>
          </button>
          <Link
            href="/"
            className="inline-flex items-center rounded-[8px] border border-[var(--border)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)]"
          >
            <span>{tNav("home")}</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
