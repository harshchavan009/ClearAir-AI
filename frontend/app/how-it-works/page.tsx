import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { AtmosphereBackground } from "@/components/atmosphere/AtmosphereBackground";
import { VerifiedMediaFigure } from "@/components/environmental/VerifiedMediaFigure";
import { Card } from "@/components/ui/primitives";

export default async function HowItWorksPage() {
  const tNav = await getTranslations("nav");
  const tLand = await getTranslations("landing");
  const tMeth = await getTranslations("methodology");

  const STEPS = [
    { step: tLand("pipe1Title"), desc: tLand("pipe1Desc") },
    { step: tLand("pipe2Title"), desc: tLand("pipe2Desc") },
    { step: tLand("pipe3Title"), desc: tLand("pipe3Desc") },
    { step: tLand("pipe4Title"), desc: tLand("pipe4Desc") },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <section className="relative overflow-hidden border-b border-[var(--border)]">
        <AtmosphereBackground variant="public" bandOverride="moderate" />
        <div className="relative z-10 mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="type-kicker text-[var(--accent)]">{tNav("howItWorks")}</div>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{tLand("pipelineTitle")}</h1>
              <p className="text-base leading-relaxed text-[var(--text-secondary)]">{tMeth("subtitle")}</p>
            </div>
            <div className="lg:col-span-5">
              <VerifiedMediaFigure slug="metro-transit" aspectClass="aspect-[16/9]" />
            </div>
          </div>
        </div>
      </section>
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-12 sm:px-6 space-y-12">
        <div className="grid gap-4 md:grid-cols-2">
          {STEPS.map((block, idx) => (
            <Card key={block.step} elevation={idx % 2 === 0 ? "raised" : "base"} className="p-6 space-y-2.5">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">{block.step}</h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{block.desc}</p>
            </Card>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/learn"
            className="inline-flex h-10 items-center rounded-[8px] bg-[var(--accent)] px-5 text-sm font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)]"
          >
            {tLand("learnBtn")}
          </Link>
          <Link
            href="/methodology"
            className="inline-flex h-10 items-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-sm font-medium"
          >
            {tNav("methodology")}
          </Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
