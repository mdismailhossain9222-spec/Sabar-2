import { createClient } from '@supabase/supabase-js';
import { createHmac, timingSafeEqual } from 'node:crypto';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const TOKEN_SECRET = process.env.TOKEN_SECRET || '';

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'POST') {
      return res.status(405).json({ ok: false, error: 'method_not_allowed' });
    }
    if (!SUPABASE_URL || !SERVICE_KEY || !TOKEN_SECRET) {
      return res.status(500).json({ ok: false, error: 'env_missing' });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const id = String(body.id || '');
    const token = String(body.token || '');
    if (!id || !token) return res.status(400).json({ ok: false, error: 'missing_id_or_token' });

    const [tid, exp, sig] = token.split('.');
    if (tid !== id || Number(exp) < Date.now()) {
      return res.status(401).json({ ok: false, error: 'invalid_or_expired_token' });
    }

    const expected = createHmac('sha256', TOKEN_SECRET)
      .update(`${tid}.${exp}`)
      .digest('base64url');

    const a = Buffer.from(sig || '');
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return res.status(401).json({ ok: false, error: 'bad_signature' });
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await supabase
      .from('orders')
      .update({ status: 'paid', paid_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      return res.status(500).json({ ok: false, error: 'db_update_failed', detail: error.message });
    }

    let items: unknown = (data as any).items_json;
    if (typeof items === 'string') { try { items = JSON.parse(items); } catch { items = []; } }

    return res.status(200).json({ ok: true, order: { ...data, items } });
  } catch (e: any) {
    return res.status(500).json({ ok: false, error: 'unhandled', detail: e?.message || String(e) });
  }
}