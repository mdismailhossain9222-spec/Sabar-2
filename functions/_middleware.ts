import { type PagesFunction } from "@cloudflare/workers-types";

interface Env {
  RATE_LIMIT_KV: KVNamespace;
}

const SENSITIVE_PATHS = [
  "/.env",
  "/.env.",
  "/package.json",
  "/package-lock.json",
  "/.git/",
  "/functions/",
  "/vite.config.ts",
  "/vite.config.js",
  "/tsconfig",
  "/wrangler.toml",
  "/src/",
  "/*.map",
];

const CSP_HOSTS = [
  "https://fonts.googleapis.com",
  "https://fonts.gstatic.com",
  "https://api.stripe.com",
];

function isSensitivePath(pathname: string): boolean {
  return SENSITIVE_PATHS.some((p) => {
    if (p.endsWith("/")) return pathname.startsWith(p);
    if (p.endsWith("*")) return pathname.startsWith(p.slice(0, -1));
    return pathname === p;
  });
}

function isApiPath(pathname: string): boolean {
  return pathname.startsWith("/api/");
}

function getClientKey(request: Request): string {
  const cfIp = request.headers.get("CF-Connecting-IP");
  return cfIp || "unknown";
}

async function checkRateLimit(env: Env, key: string): Promise<{ allowed: boolean; remaining: number; reset: number }> {
  const namespace = env.RATE_LIMIT_KV;
  const now = Date.now();
  const windowMs = 60_000;
  const limit = 10;

  const stored = await namespace.get(key, { type: "json" }) as { count: number; windowStart: number } | null;

  if (!stored || now - stored.windowStart >= windowMs) {
    await namespace.put(key, JSON.stringify({ count: 1, windowStart: now }), { expirationTtl: 60 });
    return { allowed: true, remaining: limit - 1, reset: now + windowMs };
  }

  if (stored.count >= limit) {
    return { allowed: false, remaining: 0, reset: stored.windowStart + windowMs };
  }

  stored.count += 1;
  await namespace.put(key, JSON.stringify(stored), { expirationTtl: 60 });
  return { allowed: true, remaining: limit - stored.count, reset: stored.windowStart + windowMs };
}

function securityHeaders(request: Request): Headers {
  const headers = new Headers();
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
  headers.set("Cross-Origin-Opener-Policy", "same-origin");

  const url = new URL(request.url);
  if (url.protocol === "https:") {
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  const cspParts = [
    "default-src 'self'",
    "img-src 'self' data: blob:",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "script-src 'self' https://js.stripe.com",
    "connect-src 'self' https://api.stripe.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "frame-src https://js.stripe.com https://hooks.stripe.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ];
  headers.set("Content-Security-Policy", cspParts.join("; "));

  return headers;
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, next, env } = context;
  const url = new URL(request.url);
  const pathname = url.pathname;

  // Block sensitive paths
  if (isSensitivePath(pathname)) {
    const headers = securityHeaders(request);
    return new Response(null, { status: 404, headers });
  }

  // Rate limit API routes
  if (isApiPath(pathname)) {
    const clientKey = `ratelimit:${getClientKey(request)}`;
    const limitResult = await checkRateLimit(env, clientKey);

    const headers = securityHeaders(request);
    headers.set("Retry-After", Math.ceil((limitResult.reset - Date.now()) / 1000).toString());

    if (!limitResult.allowed) {
      return new Response(JSON.stringify({ error: "rate_limited" }), {
        status: 429,
        headers,
      });
    }
  }

  // Continue to next handler
  const response = await next();

  // Add security headers to ALL responses
  const responseHeaders = securityHeaders(request);
  responseHeaders.forEach((value, key) => {
    response.headers.set(key, value);
  });

  return response;
};