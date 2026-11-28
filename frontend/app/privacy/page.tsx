import { getTranslations } from "next-intl/server";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { Card } from "@/components/ui/primitives";

export default async function PrivacyPage() {
  const tAuth = await getTranslations("auth");
  const tLand = await getTranslations("landing");

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-[800px] flex-1 px-4 py-14 sm:px-6 space-y-6">
        <h1 className="text-3xl font-semibold tracking-tight">{tAuth("privacyLink")}</h1>
        <Card className="p-6 space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <p>{tLand("faq4A")}</p>
          <p>{tLand("transparencyBody")}</p>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
