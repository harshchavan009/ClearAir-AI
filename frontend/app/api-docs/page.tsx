"use client";

import React, { useEffect, useState } from "react";
import { Play, Server } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";

interface OpenApiSpec {
  openapi: string;
  info: { title: string; version: string; description?: string };
  paths: Record<string, Record<string, { summary?: string; tags?: string[] }>>;
}

export default function ApiDocsPage() {
  const [spec, setSpec] = useState<OpenApiSpec | null>(null);
  const [error, setError] = useState(false);
  const [tryResult, setTryResult] = useState<{ path: string; body: string } | null>(null);
  const [trying, setTrying] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<OpenApiSpec>("/api/openapi.json")
      .then((res) => setSpec(res))
      .catch(() => setError(true));
  }, []);

  const handleTryGet = async (path: string) => {
    setTrying(path);
    try {
      const res = await apiFetch<unknown>(path);
      setTryResult({ path, body: JSON.stringify(res, null, 2).slice(0, 1800) });
    } catch (err) {
      setTryResult({ path, body: err instanceof Error ? err.message : "Request failed" });
    } finally {
      setTrying(null);
    }
  };

  const entries = spec ? Object.entries(spec.paths) : [];

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 py-12 sm:px-6 space-y-6">
        <div className="border-b border-[var(--border)] pb-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--accent)]">
            <Server className="h-3.5 w-3.5" aria-hidden="true" />
            <span>OpenAPI {spec?.openapi || "3.1"} Live Schema</span>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">{spec?.info?.title || "ClearAir AI API Documentation"}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Live schema served from FastAPI with read-only GET verification requests against the active backend.
          </p>
        </div>

        {tryResult && (
          <Card elevation="raised" className="p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono font-semibold text-[var(--accent)]">GET {tryResult.path}</span>
              <button type="button" onClick={() => setTryResult(null)} className="text-[var(--text-secondary)] underline">
                Dismiss
              </button>
            </div>
            <pre className="max-h-72 overflow-auto rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3 font-mono text-[11px]">
              {tryResult.body}
            </pre>
          </Card>
        )}

        {error ? (
          <Card elevation="raised" className="p-6 text-sm text-[var(--alert)]">
            Unable to load live OpenAPI schema from FastAPI backend. Ensure API server is active.
          </Card>
        ) : (
          <div className="space-y-2">
            {entries.map(([path, methods]) =>
              Object.entries(methods).map(([method, op]) => {
                const upper = method.toUpperCase();
                const isSafeGet = upper === "GET" && !path.includes("{") && !path.includes("/export/") && !path.includes("/stream");
                return (
                  <Card key={`${upper}:${path}`} elevation="base" className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                      <Badge variant={upper === "GET" ? "accent" : "outline"}>{upper}</Badge>
                      <span className="font-mono font-semibold text-[var(--text-primary)] break-all">{path}</span>
                      {op.summary && <span className="text-[var(--text-secondary)]">{op.summary}</span>}
                    </div>
                    {isSafeGet && (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={trying === path}
                        onClick={() => handleTryGet(path)}
                      >
                        <Play className="h-3 w-3" aria-hidden="true" />
                        <span>Try it</span>
                      </Button>
                    )}
                  </Card>
                );
              })
            )}
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
