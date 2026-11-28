import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { AtmosphereBackground } from "@/components/atmosphere/AtmosphereBackground";
import { VerifiedMediaFigure } from "@/components/environmental/VerifiedMediaFigure";
import { Card } from "@/components/ui/primitives";

export default async function AboutPage() {
  const tNav = await getTranslations("nav");
  const tLand = await getTranslations("landing");

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <section className="relative overflow-hidden border-b border-[var(--border)]">
        <AtmosphereBackground variant="public" bandOverride="moderate" />
        <div className="relative z-10 mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="type-kicker text-[var(--accent)]">{tNav("about")}</div>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{tLand("heroTitle")}</h1>
              <p className="text-base leading-relaxed text-[var(--text-secondary)]">{tLand("transparencyBody")}</p>
            </div>
            <div className="lg:col-span-5">
              <VerifiedMediaFigure slug="delhi-smog-skyline" aspectClass="aspect-[16/9]" />
            </div>
          </div>
        </div>
      </section>
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-12 sm:px-6 space-y-12">
        <div className="grid gap-6 md:grid-cols-2">
          <Card elevation="raised" className="p-6 space-y-2.5">
            <h2 className="text-base font-semibold">{tLand("transparencyKicker")}</h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{tLand("transparencyBody")}</p>
          </Card>
          <Card elevation="raised" className="p-6 space-y-2.5">
            <h2 className="text-base font-semibold">{tLand("boundariesKicker")}</h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{tLand("faq4A")}</p>
          </Card>
        </div>

        <Card elevation="subtle" className="p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">{tLand("creditsBtn")}</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">{tLand("sourcesLine")}</p>
          </div>
          <Link
            href="/credits"
            className="inline-flex h-9 items-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-medium hover:bg-[var(--bg-subtle)]"
          >
            {tLand("creditsBtn")}
          </Link>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
