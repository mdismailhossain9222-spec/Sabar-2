import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { loginRateLimiter, getClientIP } from "@/lib/rate-limiter";

const ALLOWED_EMAIL = "mdismailhossain9222@gmail.com";
const ALLOWED_PASSWORD = "01933788360";

export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const ip = getClientIP(request);
    const rateLimit = await loginRateLimiter.check(`login:${ip}`);

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        {
          status: 429,
          headers: {
            'Retry-After': String(rateLimit.retryAfter || 900),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': String(Math.ceil(rateLimit.resetTime / 1000))
          }
        }
      );
    }

    const body = await request.json();
    const { email, password } = body;

    // Validate email is allowed
    if (email?.toLowerCase() !== ALLOWED_EMAIL.toLowerCase()) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    // Validate password with constant-time comparison
    const crypto = await import('crypto');
    const passwordBuffer = Buffer.from(password || '');
    const expectedBuffer = Buffer.from(ALLOWED_PASSWORD);

    if (passwordBuffer.length !== expectedBuffer.length ||
        !crypto.timingSafeEqual(passwordBuffer, expectedBuffer)) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    // Create a proper session token (HMAC-signed)
    const crypto2 = await import('crypto');
    const sessionSecret = process.env.DASHBOARD_SESSION_SECRET || "dev-secret-change-in-production";
    const sessionData = {
      email: ALLOWED_EMAIL,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60, // 7 days
    };
    const token = Buffer.from(JSON.stringify(sessionData)).toString('base64');
    const signature = crypto2.createHmac('sha256', sessionSecret).update(token).digest('base64');
    const sessionToken = token + '.' + signature;

    // Set secure HTTP-only cookies
    const response = NextResponse.json({ success: true });

    response.cookies.set("session_token", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: "/",
    });

    response.cookies.set("user_email", email, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
      path: "/",
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}