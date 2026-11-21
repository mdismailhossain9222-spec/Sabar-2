import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://ikakqivnebvhqcxpwoc.supabase.co";
const supabaseAnonKey = "sb_publishable_f9mI6FgCyJD6z-5r7_2p6w_S84TtSaN";

let _client: ReturnType<typeof createClient> | null = null;

export function getSupabaseClient(): ReturnType<typeof createClient> | null {
  if (!_client) {
    if (!supabaseUrl || !supabaseAnonKey) return null;
    if (supabaseUrl.includes("placeholder")) return null;
    _client = createClient(supabaseUrl, supabaseAnonKey);
  }
  return _client;
}

export function isSupabaseConfigured(): boolean {
  const client = getSupabaseClient();
  return client !== null;
}