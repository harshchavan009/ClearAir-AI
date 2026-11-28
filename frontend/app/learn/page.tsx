import { getTranslations } from "next-intl/server";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { AtmosphereBackground } from "@/components/atmosphere/AtmosphereBackground";
import { LearningCentreView } from "@/components/environmental/LearningCentreView";

export default async function PublicLearnPage() {
  const tLearn = await getTranslations("learn");

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <section className="relative overflow-hidden border-b border-[var(--border)]">
        <AtmosphereBackground variant="public" bandOverride="good" />
        <div className="relative z-10 mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
              {tLearn("title")}
            </div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              {tLearn("title")}
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {tLearn("subtitle")}
            </p>
          </div>
        </div>
      </section>
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-10 sm:px-6 space-y-8">
        <LearningCentreView />
      </main>
      <PublicFooter />
    </div>
  );
}
