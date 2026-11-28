import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { AtmosphereBackground } from "@/components/atmosphere/AtmosphereBackground";
import { VerifiedMediaFigure } from "@/components/environmental/VerifiedMediaFigure";
import { Card } from "@/components/ui/primitives";
import {
  Bell,
  CalendarClock,
  Home,
  Leaf,
  Map,
  MessageSquareText,
  ShieldCheck,
  TrainFront,
  TrendingUp,
} from "lucide-react";

export default async function FeaturesPage() {
  const tNav = await getTranslations("nav");
  const tLand = await getTranslations("landing");
  const tAq = await getTranslations("airQuality");
  const tPlan = await getTranslations("planner");
  const tExp = await getTranslations("exposure");
  const tInd = await getTranslations("indoor");
  const tCom = await getTranslations("commute");
  const tAst = await getTranslations("assistant");
  const tImp = await getTranslations("impact");
  const tComm = await getTranslations("community");
  const tAlt = await getTranslations("alerts");

  const FEATURE_CLUSTERS = [
    { icon: Map, badge: tNav("airQuality"), title: tAq("title"), desc: tAq("subtitle", { location: "Open-Meteo CAMS" }) },
    { icon: CalendarClock, badge: tNav("dailyPlan"), title: tPlan("title"), desc: tPlan("subtitle", { location: "24h" }) },
    { icon: ShieldCheck, badge: tNav("exposure"), title: tExp("title"), desc: tExp("subtitle", { location: "24h" }) },
    { icon: Home, badge: tNav("indoorAir"), title: tInd("title"), desc: tInd("subtitle") },
    { icon: TrainFront, badge: tNav("commute"), title: tCom("title"), desc: tCom("subtitle", { city: "UK DESNZ 2024" }) },
    { icon: MessageSquareText, badge: tNav("assistant"), title: tAst("title"), desc: tLand("assistantDesc") },
    { icon: TrendingUp, badge: tNav("impact"), title: tImp("title"), desc: tImp("subtitle") },
    { icon: Leaf, badge: tNav("community"), title: tComm("title"), desc: tComm("subtitle") },
    { icon: Bell, badge: tNav("alerts"), title: tAlt("title"), desc: tAlt("subtitle") },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <section className="relative overflow-hidden border-b border-[var(--border)]">
        <AtmosphereBackground variant="public" bandOverride="good" />
        <div className="relative z-10 mx-auto max-w-[1280px] px-4 py-12 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6 space-y-3">
              <div className="type-kicker text-[var(--accent)]">{tNav("features")}</div>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{tLand("heroTitle")}</h1>
              <p className="text-base leading-relaxed text-[var(--text-secondary)]">{tLand("heroSubtitle")}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/register"
                  className="inline-flex h-10 items-center rounded-[8px] bg-[var(--accent)] px-5 text-sm font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)]"
                >
                  {tLand("ctaStartFree")}
                </Link>
                <Link
                  href="/methodology"
                  className="inline-flex h-10 items-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-sm font-medium"
                >
                  {tNav("methodology")}
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 grid gap-4 sm:grid-cols-2">
              <VerifiedMediaFigure slug="delhi-haze-dusk" aspectClass="aspect-[4/3]" />
              <VerifiedMediaFigure slug="indoor-living" aspectClass="aspect-[4/3]" />
            </div>
          </div>
        </div>
      </section>
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-12 sm:px-6 space-y-12">
        <div className="grid gap-4 md:grid-cols-12">
          {FEATURE_CLUSTERS.map((m, idx) => {
            const Icon = m.icon;
            const colSpan =
              idx === 0 || idx === 5
                ? "md:col-span-8"
                : idx === 1 || idx === 4 || idx === 8
                  ? "md:col-span-4"
                  : "md:col-span-6";
            const elevation = idx % 3 === 0 ? "raised" : "base";
            return (
              <Card key={m.badge} elevation={elevation} className={`${colSpan} p-6 flex flex-col justify-between gap-4`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                    {m.badge}
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">{m.title}</h2>
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{m.desc}</p>
                </div>
              </Card>
            );
          })}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
