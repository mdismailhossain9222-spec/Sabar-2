/**
 * Session verification using node:crypto (Node.js runtime only)
 * Call this at the top of every dashboard route handler and every /api/* handler
 */

import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isEmailAllowed } from "@/lib/auth/config";

export interface SessionData {
  email: string;
  iat: number;
  exp: number;
}

export interface SessionResult {
  valid: boolean;
  session?: SessionData;
  error?: string;
}

/**
 * Verify session token using HMAC-SHA256 with node:crypto
 * Only works in Node.js runtime (not Edge)
 */
export async function verifySession(token: string | undefined): Promise<SessionResult> {
  if (!token) {
    return { valid: false, error: "No session token" };
  }

  try {
    const parts = token.split('.');
    if (parts.length !== 2) {
      return { valid: false, error: "Invalid token format" };
    }

    const [payload, signature] = parts;
    const sessionSecret = process.env.DASHBOARD_SESSION_SECRET || "dev-secret-change-in-production";

    // Use node:crypto for HMAC verification (Node.js runtime)
    const crypto = await import('crypto');
    const expectedSignature = crypto.createHmac('sha256', sessionSecret).update(payload).digest('base64');

    if (signature !== expectedSignature) {
      return { valid: false, error: "Invalid signature" };
    }

    // Check expiration
    const sessionData: SessionData = JSON.parse(Buffer.from(payload, 'base64').toString());
    const now = Math.floor(Date.now() / 1000);

    if (sessionData.exp && sessionData.exp < now) {
      return { valid: false, error: "Session expired" };
    }

    // Check if email is allowed
    if (!isEmailAllowed(sessionData.email)) {
      return { valid: false, error: "Unauthorized email" };
    }

    return { valid: true, session: sessionData };
  } catch {
    return { valid: false, error: "Verification failed" };
  }
}

/**
 * Require valid session - returns NextResponse with 401 if invalid, null if valid
 * Use in API route handlers (Node.js runtime)
 */
export async function requireSession(request?: NextRequest): Promise<NextResponse | null> {
  let token: string | undefined;
  let email: string | undefined;

  if (request) {
    // Called from middleware or with request object
    token = request.cookies.get("session_token")?.value;
    email = request.cookies.get("user_email")?.value;
  } else {
    // Called from route handler - use cookies()
    const cookieStore = await cookies();
    token = cookieStore.get("session_token")?.value;
    email = cookieStore.get("user_email")?.value;
  }

  const result = await verifySession(token);

  if (!result.valid) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  // Verify email matches
  if (email && result.session && email.toLowerCase() !== result.session.email.toLowerCase()) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  return null;
}

/**
 * Require valid session for page routes - redirects to login if invalid
 * Use in page route handlers (Node.js runtime)
 */
export async function requirePageSession(): Promise<NextResponse | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;
  const email = cookieStore.get("user_email")?.value;

  const result = await verifySession(token);

  if (!result.valid) {
    const redirectUrl = new URL("/login", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
    redirectUrl.searchParams.set("redirect", "/");
    return NextResponse.redirect(redirectUrl);
  }

  // Verify email matches
  if (email && result.session && email.toLowerCase() !== result.session.email.toLowerCase()) {
    const redirectUrl = new URL("/login", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
    redirectUrl.searchParams.set("redirect", "/");
    return NextResponse.redirect(redirectUrl);
  }

  return null;
}