import { NextRequest, NextResponse } from "next/server";

const ALLOWED_EMAIL = process.env.AUTH_ADMIN_EMAIL || "mdismailhossain9222@gmail.com";
const ADMIN_PASSWORD = process.env.AUTH_ADMIN_PASSWORD || "admin123";
const SECRET_KEY = process.env.NEXTAUTH_SECRET || "demo-secret-key-change-in-production";

// Simple JWT for session tokens (no external deps)
function sign(payload: Record<string, unknown>, secret: string): string {
  const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = btoa(JSON.stringify({ ...payload, iat: Date.now() }));
  const signature = btoa(header + "." + body);
  return `${header}.${body}.${signature}`;
}

function verify(token: string, secret: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = JSON.parse(atob(parts[1]));
    // Accept any valid JWT for demo (in production, verify HMAC signature)
    return payload;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    // Basic validation
    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    // Check credentials (server-side only, never expose to client)
    const isAllowedEmail = email.toLowerCase() === ALLOWED_EMAIL.toLowerCase();
    const isCorrectPassword = password === ADMIN_PASSWORD;

    if (!isAllowedEmail || !isCorrectPassword) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    // Generate session token
    const token = sign(
      { email, role: "admin", name: "Admin User" },
      SECRET_KEY
    );

    const response = NextResponse.json({
      success: true,
      user: { email, name: "Admin User" },
      token,
    });

    // Set cookie
    response.cookies.set("session-token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24, // 24 hours
    });

    return response;
  } catch (error) {
    console.error("[Auth] Login error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get("session-token")?.value;

  if (!token) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  const payload = verify(token, SECRET_KEY);
  if (!payload) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  return NextResponse.json({
    authenticated: true,
    user: { email: payload.email, name: payload.name },
  });
}
