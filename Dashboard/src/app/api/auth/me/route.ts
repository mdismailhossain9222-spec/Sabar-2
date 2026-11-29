import { NextRequest, NextResponse } from "next/server";
import { requireSession, verifySession } from "@/lib/require-session";

export async function GET(request: NextRequest) {
  // Verify session
  const authError = await requireSession(request);
  if (authError) return authError;

  // Get session details
  const sessionToken = request.cookies.get("session_token")?.value;
  const validation = await verifySession(sessionToken);

  return NextResponse.json({
    user: { email: validation.session?.email }
  });
}