import { NextRequest, NextResponse } from "next/server";

const ALLOWED_EMAIL = "mdismailhossain9222@gmail.com";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email } = body;

    if (email?.toLowerCase() === ALLOWED_EMAIL.toLowerCase()) {
      const response = NextResponse.json({ success: true });
      response.cookies.set("session_token", "admin", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 3600,
      });
      return response;
    }

    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
