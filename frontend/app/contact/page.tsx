import { getTranslations } from "next-intl/server";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { Card } from "@/components/ui/primitives";

export default async function ContactPage() {
  const tLand = await getTranslations("landing");
  const tAuth = await getTranslations("auth");

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-[800px] flex-1 px-4 py-14 sm:px-6 space-y-6">
        <h1 className="text-3xl font-semibold tracking-tight">{tLand("kickerPrimary")}</h1>
        <Card className="p-6 space-y-3 text-sm text-[var(--text-secondary)]">
          <p>{tLand("sourcesLine")}</p>
          <p className="font-mono text-xs text-[var(--text-primary)]">{tAuth("emailLabel")}: support@clearair.local</p>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
