"use client";

import React, { useState } from "react";
import { ArrowRight, Compass, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/primitives";

const TOUR_STORAGE_KEY = "clearair_tour_completed";

export function GuidedTour() {
  const tTour = useTranslations("tour");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  const steps = [
    { title: tTour("step1Title"), body: tTour("step1Body") },
    { title: tTour("step2Title"), body: tTour("step2Body") },
    { title: tTour("step3Title"), body: tTour("step3Body") },
    { title: tTour("step4Title"), body: tTour("step4Body") },
  ];

  const closeTour = () => {
    setOpen(false);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(TOUR_STORAGE_KEY, "1");
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setStep(0);
          setOpen(true);
        }}
        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
      >
        <Compass className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
        <span className="hidden lg:inline">{tTour("triggerBtn")}</span>
      </button>
    );
  }

  const current = steps[step];
  const isLast = step === steps.length - 1;

  return (
    <>
      <button
        type="button"
        onClick={closeTour}
        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)] px-2.5 text-xs font-medium text-[var(--accent)]"
      >
        <Compass className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden lg:inline">{tTour("triggerBtn")}</span>
      </button>

      <div
        role="dialog"
        aria-modal="true"
        aria-label={tTour("dialogTitle")}
        className="fixed bottom-5 end-5 z-50 w-[min(390px,calc(100vw-2rem))] rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-overlay)] p-5 shadow-[var(--shadow-overlay)] space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="ltr-num text-[11px] font-semibold text-[var(--accent)]">
              {tTour("stepCounter", { current: step + 1, total: steps.length })}
            </div>
            <h3 className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">{current.title}</h3>
          </div>
          <button
            type="button"
            onClick={closeTour}
            aria-label={tCommon("close")}
            className="rounded p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{current.body}</p>

        <div className="flex items-center justify-between pt-1">
          <Button size="sm" variant="ghost" onClick={closeTour}>
            {tTour("skip")}
          </Button>
          <div className="flex gap-2">
            {step > 0 && (
              <Button size="sm" variant="outline" onClick={() => setStep((s) => s - 1)}>
                {tTour("back")}
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => {
                if (isLast) {
                  closeTour();
                } else {
                  setStep((s) => s + 1);
                }
              }}
            >
              <span>{isLast ? tTour("finish") : tTour("next")}</span>
              {!isLast && <ArrowRight className="rtl-flip h-3.5 w-3.5" aria-hidden="true" />}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
