import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  const supabaseUrl = "https://ikakqivnebvhqcxpwoc.supabase.co";
  const supabaseAnonKey = "sb_publishable_f9mI6FgCyJD6z-5r7_2p6w_S84TtSaN";

  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes("placeholder")) {
    return NextResponse.json({ error: "Auth not configured" }, { status: 500 });
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      get(name: string) {
        return request.cookies.get(name)?.value;
      },
      set(name: string, value: string, options: CookieOptions) {
        // Not needed for logout
      },
      remove(name: string, options: CookieOptions) {
        // Not needed for logout
      },
    },
  });

  await supabase.auth.signOut();

  return NextResponse.json({ success: true });
}