import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const ALLOWED_ORIGINS = [
  "https://sabr-by-simran.pages.dev",
  "https://sabar-dashboard.vercel.app",
];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS
  const rawOrigin = req.headers.origin as string ?? "";
  const allowedOrigin = ALLOWED_ORIGINS.includes(rawOrigin) ? rawOrigin : "";
  if (allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const sessionId = String(req.query?.session_id || '');

    if (!sessionId) {
      return res.status(400).json({ ok: false, error: 'missing_session_id' });
    }

    if (!SUPABASE_URL || !SERVICE_KEY) {
      return res.status(503).json({ ok: false, error: 'env_missing' });
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Find order by stripe_session_id
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('stripe_session_id', sessionId)
      .maybeSingle();

    if (error && error.code !== 'PGRST116') {
      return res.status(500).json({ ok: false, error: 'db_error', detail: error.message });
    }

    if (!data) {
      return res.status(404).json({ ok: false, error: 'order_not_found' });
    }

    let items: unknown = (data as any).items_json;
    if (typeof items === 'string') {
      try { items = JSON.parse(items); } catch { items = []; }
    }

    return res.status(200).json({
      ok: true,
      order: {
        ...data,
        items
      }
    });
  } catch (e: any) {
    return res.status(500).json({ ok: false, error: 'unhandled', detail: e?.message || String(e) });
  }
}