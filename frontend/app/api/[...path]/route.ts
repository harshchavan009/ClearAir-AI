import { NextRequest } from "next/server";
import { getBackendInternalUrl } from "@/lib/server-backend";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function proxyRequest(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const backendBase = getBackendInternalUrl();
  const targetUrl = `${backendBase}/api/${path.join("/")}${req.nextUrl.search}`;

  const headers = new Headers();
  for (const key of ["authorization", "content-type", "cookie", "accept"]) {
    const val = req.headers.get(key);
    if (val) headers.set(key, val);
  }

  const init: RequestInit = {
    method: req.method,
    headers,
    cache: "no-store",
  };
  if (!["GET", "HEAD"].includes(req.method)) {
    init.body = await req.arrayBuffer();
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  init.signal = ctrl.signal;

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, init);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return Response.json(
        { detail: "Backend API service timed out. It may be waking up. Please try again." },
        { status: 504 }
      );
    }
    return Response.json(
      { detail: "Backend API service is temporarily unreachable." },
      { status: 503 }
    );
  } finally {
    clearTimeout(timer);
  }
  const resHeaders = new Headers();
  for (const key of ["content-type", "cache-control", "content-disposition"]) {
    const val = upstream.headers.get(key);
    if (val) resHeaders.set(key, val);
  }
  const setCookie = upstream.headers.get("set-cookie");
  if (setCookie) {
    resHeaders.set("set-cookie", setCookie);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: resHeaders,
  });
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, ctx);
}
export async function POST(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, ctx);
}
export async function PUT(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, ctx);
}
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, ctx);
}
