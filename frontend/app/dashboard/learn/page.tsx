import { getTranslations } from "next-intl/server";
import { LearningCentreView } from "@/components/environmental/LearningCentreView";

export default async function DashboardLearnPage() {
  const tLearn = await getTranslations("learn");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{tLearn("title")}</h1>
        <p className="text-sm text-[var(--text-secondary)]">{tLearn("subtitle")}</p>
      </div>
      <LearningCentreView />
    </div>
  );
}
