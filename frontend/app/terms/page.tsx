import { getTranslations } from "next-intl/server";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { Card } from "@/components/ui/primitives";

export default async function TermsPage() {
  const tAuth = await getTranslations("auth");
  const tLand = await getTranslations("landing");

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-[800px] flex-1 px-4 py-14 sm:px-6 space-y-6">
        <h1 className="text-3xl font-semibold tracking-tight">{tAuth("termsLink")}</h1>
        <Card className="p-6 space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <p>{tLand("footerDisclaimer")}</p>
          <p>{tLand("faq2A")}</p>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
