/**
 * Supabase client — uses Vite environment variables.
 * Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env or via Cloudflare Pages/Workers env.
 */

import { createClient } from '@supabase/supabase-js';

/** Returns true when both credentials are configured. */
export function isSupabaseConfigured(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  return Boolean(url && key && !url.includes("placeholder") && !key.includes("placeholder"));
}

/** Lazy singleton — constructed only when first used. */
let _client: ReturnType<typeof createClient> | null = null;

export function getSupabaseClient() {
  if (!_client) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env');
    }
    _client = createClient(
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_ANON_KEY
    );
  }
  return _client;
}