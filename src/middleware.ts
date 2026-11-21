import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PROTECTED_PATHS = ["/"];
const LOGIN_PATH = "/login";

export function middleware(request: NextRequest) {
  const sessionToken = request.cookies.get("session-token")?.value;
  const pathname = request.nextUrl.pathname;

  // Check if path is protected
  const isProtectedPath = PROTECTED_PATHS.some(path =>
    pathname === path || pathname.startsWith(path + "/")
  );
  const isLoginPage = pathname === LOGIN_PATH;

  // If accessing protected path without session, redirect to login
  if (isProtectedPath && !sessionToken) {
    const redirectUrl = new URL(LOGIN_PATH, request.url);
    redirectUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // If accessing login page with valid session, redirect to dashboard
  if (isLoginPage && sessionToken) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|images).*)",
  ],
};
