"use client";

import React from "react";
import { useTranslations } from "next-intl";
import mediaManifest from "@/lib/media-manifest.json";

export type MediaSlug =
  | "delhi-smog-skyline"
  | "delhi-haze-dusk"
  | "metro-transit"
  | "indoor-living"
  | "indoor-bedroom"
  | "rooftop-solar"
  | "tree-lined-street";

export function VerifiedMediaFigure({
  slug,
  caption,
  stockNotice,
  aspectClass = "aspect-[16/10]",
  priority = false,
  className = "",
}: {
  slug: MediaSlug;
  caption?: string;
  stockNotice?: string;
  aspectClass?: string;
  priority?: boolean;
  className?: string;
}) {
  const tCommon = useTranslations("common");
  const entry = mediaManifest[slug];
  const noticeText = stockNotice ?? tCommon("stockPhotoBadge");

  return (
    <figure className={`overflow-hidden rounded-[12px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] ${className}`}>
      <div
        className={`relative w-full overflow-hidden ${aspectClass}`}
        style={{
          backgroundImage: `url("${entry.blurDataURL}")`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <picture>
          <source type="image/avif" srcSet={entry.avif} />
          <source type="image/webp" srcSet={`${entry.webpSm} 640w, ${entry.webp} 1280w`} sizes="(max-width: 768px) 100vw, 50vw" />
          <img
            src={entry.webp}
            alt={entry.alt}
            width={entry.width}
            height={entry.height}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500"
          />
        </picture>
        {noticeText && (
          <div className="pointer-events-none absolute bottom-2.5 start-2.5 rounded-[6px] border border-white/25 bg-black/65 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
            {noticeText}
          </div>
        )}
      </div>
      {(caption || entry.depicts || entry.purpose || entry.creator) && (
        <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
          <span className="font-medium text-[var(--text-primary)]">{caption || entry.depicts || entry.purpose}</span>
          <a
            href={entry.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="underline decoration-dotted hover:text-[var(--text-primary)]"
          >
            {entry.creator.split("\n")[0]} ({entry.license})
          </a>
        </figcaption>
      )}
    </figure>
  );
}
