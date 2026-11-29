import type { MetadataRoute } from "next";
import { getPublicSiteUrl } from "@/lib/server-backend";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getPublicSiteUrl();
  const routes = ["", "/features", "/how-it-works", "/learn", "/about", "/contact", "/login", "/register", "/privacy", "/terms"];
  return routes.map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: new Date("2026-11-28"),
    changeFrequency: route === "" ? "daily" : "weekly",
    priority: route === "" ? 1.0 : 0.7,
  }));
}
