import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { Badge, Card } from "@/components/ui/primitives";
import mediaManifest from "@/lib/media-manifest.json";

const PHOTO_ENTRIES = [
  mediaManifest["delhi-smog-skyline"],
  mediaManifest["delhi-haze-dusk"],
  mediaManifest["metro-transit"],
  mediaManifest["indoor-living"],
  mediaManifest["indoor-bedroom"],
  mediaManifest["rooftop-solar"],
  mediaManifest["tree-lined-street"],
];

export default async function CreditsPage() {
  const tLand = await getTranslations("landing");
  const tCommon = await getTranslations("common");

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-14 sm:px-6 space-y-10">
        <div className="space-y-3 max-w-2xl">
          <div className="type-kicker text-[var(--accent)]">{tLand("transparencyKicker")}</div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{tLand("creditsBtn")}</h1>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{tLand("sourcesLine")}</p>
        </div>

        <section className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 text-xs">
            {PHOTO_ENTRIES.map((item) => (
              <Card key={item.slug} elevation="base" className="p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{item.purpose}</span>
                  <Badge variant="accent">{item.license}</Badge>
                </div>
                <div className="text-[var(--text-secondary)]">
                  {item.creator.split("\n")[0]} · {item.width}x{item.height} AVIF / WebP
                </div>
                <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="inline-block text-[var(--accent)] underline">
                  {tCommon("sourceLink")}
                </a>
              </Card>
            ))}
          </div>
        </section>

        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-sm font-medium hover:bg-[var(--bg-subtle)]"
          >
            {tCommon("backHome")}
          </Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
