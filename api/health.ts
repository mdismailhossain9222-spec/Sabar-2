import { createClient } from '@supabase/supabase-js';

export default async function handler(_req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');

  const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const TOKEN_SECRET = process.env.TOKEN_SECRET || '';

  let db: any = { ok: false, reason: 'env_missing' };

  if (SUPABASE_URL && SERVICE_KEY) {
    try {
      const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error, count } = await supabase
        .from('orders')
        .select('id', { count: 'exact', head: true });

      db = error
        ? { ok: false, reason: error.message, code: error.code }
        : { ok: true, orders_visible: count };
    } catch (e: any) {
      db = { ok: false, reason: e?.message || String(e) };
    }
  }

  res.status(200).json({
    ok: true,
    node: process.version,
    region: process.env.VERCEL_REGION || null,
    env: {
      SUPABASE_URL: Boolean(SUPABASE_URL),
      SUPABASE_SERVICE_ROLE_KEY: Boolean(SERVICE_KEY),
      TOKEN_SECRET: Boolean(TOKEN_SECRET),
      VITE_DASHBOARD_URL: Boolean(process.env.VITE_DASHBOARD_URL),
    },
    db,
  });
}