import type { MetadataRoute } from "next";
import { getPublicSiteUrl } from "@/lib/server-backend";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getPublicSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/features", "/how-it-works", "/learn", "/about", "/contact", "/privacy", "/terms"],
        disallow: ["/dashboard", "/api"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
