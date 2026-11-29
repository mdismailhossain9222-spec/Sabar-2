import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PROTECTED_PATHS = ["/", "/api/"];
const LOGIN_PATH = "/login";

export async function middleware(request: NextRequest) {
  const sessionToken = request.cookies.get("session_token")?.value;
  const userEmail = request.cookies.get("user_email")?.value;
  const pathname = request.nextUrl.pathname;

  // Check if path is protected
  const isProtectedPath = PROTECTED_PATHS.some(path =>
    pathname === path || pathname.startsWith(path + "/")
  );
  const isLoginPage = pathname === LOGIN_PATH;
  const isApiRoute = pathname.startsWith("/api/");

  // If accessing protected path without session cookie
  if (isProtectedPath && (!sessionToken || !userEmail)) {
    if (isApiRoute) {
      // API routes return 401 JSON
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    } else {
      // Page routes redirect to login
      const redirectUrl = new URL(LOGIN_PATH, request.url);
      redirectUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(redirectUrl);
    }
  }

  // If accessing login page with session cookie, redirect to dashboard
  if (isLoginPage && sessionToken && userEmail) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // Add security headers to all responses
  const response = NextResponse.next();

  // Security headers
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.headers.set('X-XSS-Protection', '1; mode=block');

  // CSP in report-only mode (won't break the approved design)
  response.headers.set('Content-Security-Policy-Report-Only', [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://*.supabase.co https://*.vercel.app",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'"
  ].join('; '));

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images).*)",
  ],
};