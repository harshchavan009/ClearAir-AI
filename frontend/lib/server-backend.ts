/**
 * Shared server-side origin resolution so local dev, Docker Compose, Vercel,
 * Render, and Netlify resolve the FastAPI backend and public URL cleanly.
 */
export function getBackendInternalUrl(): string {
  const configured = process.env.BACKEND_INTERNAL_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (
    process.env.VERCEL === "1" ||
    process.env.RENDER === "true" ||
    process.env.NETLIFY === "true"
  ) {
    return "https://clearair-ai-1.onrender.com";
  }
  return "http://127.0.0.1:8001";
}

export function getPublicSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  const renderUrl = process.env.RENDER_EXTERNAL_URL?.trim();
  if (renderUrl) return renderUrl.replace(/\/+$/, "");
  if (process.env.VERCEL === "1") return "https://clear-air-ai-pink.vercel.app";
  return "http://localhost:3000";
}
