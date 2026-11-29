import { createClient } from '@supabase/supabase-js';
import { createHmac, timingSafeEqual } from 'node:crypto';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const TOKEN_SECRET = process.env.TOKEN_SECRET || '';

function verifyToken(orderId: string, token: string): string | null {
  if (!TOKEN_SECRET) return 'TOKEN_SECRET_missing_on_server';
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return 'bad_token_format';
  const [id, exp, sig] = parts;
  if (id !== orderId) return 'token_order_id_mismatch';
  if (Number(exp) < Date.now()) return 'token_expired';

  const expected = createHmac('sha256', TOKEN_SECRET)
    .update(`${id}.${exp}`)
    .digest('base64url');

  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return 'bad_signature';
  return null;
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (!SUPABASE_URL || !SERVICE_KEY) {
      return res.status(500).json({
        ok: false,
        error: 'env_missing',
        detail: 'SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not visible to function',
      });
    }

    const id = String(req.query?.id || '');
    const token = String(req.query?.token || '');
    if (!id || !token) {
      return res.status(400).json({ ok: false, error: 'missing_id_or_token' });
    }

    const tokenErr = verifyToken(id, token);
    if (tokenErr) return res.status(401).json({ ok: false, error: tokenErr });

    const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) {
      return res.status(404).json({ ok: false, error: 'order_not_found', detail: error?.message });
    }

    let items: unknown = (data as any).items_json;
    if (typeof items === 'string') {
      try { items = JSON.parse(items); } catch { items = []; }
    }

    return res.status(200).json({ ok: true, order: { ...data, items } });
  } catch (e: any) {
    return res.status(500).json({ ok: false, error: 'unhandled', detail: e?.message || String(e) });
  }
}