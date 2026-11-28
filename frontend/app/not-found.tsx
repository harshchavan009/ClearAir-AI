import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const tCommon = await getTranslations("common");

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-page)] px-4 text-center">
      <div className="max-w-md rounded-[14px] border border-[var(--border)] bg-[var(--bg-surface)] p-8 shadow-[var(--shadow-raised)]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent)]">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          {tCommon("notFoundTitle")}
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {tCommon("notFoundBody")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-[8px] bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)]"
          >
            <ArrowLeft className="rtl-flip h-4 w-4" aria-hidden="true" />
            <span>{tCommon("backHome")}</span>
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center rounded-[8px] border border-[var(--border)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <span>{tCommon("backDashboard")}</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
