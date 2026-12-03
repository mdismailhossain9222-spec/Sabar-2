import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || '';
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || '';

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
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Stripe-Signature');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Check webhook secret
  if (!STRIPE_WEBHOOK_SECRET) {
    console.error('[stripe-webhook] STRIPE_WEBHOOK_SECRET not configured');
    return res.status(503).json({ error: 'webhook_not_configured' });
  }

  // Get raw body
  let raw: Buffer;
  const bodyBuffer = (req as any).body;
  if (Buffer.isBuffer(bodyBuffer)) {
    raw = bodyBuffer;
    console.log('[stripe-webhook] RAW-BODY-PATH: req.body (Buffer)');
  } else {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    }
    raw = Buffer.concat(chunks);
    console.log('[stripe-webhook] RAW-BODY-PATH: stream');
  }

  // Verify signature
  const sig = req.headers['stripe-signature'] as string;
  if (!sig) {
    return res.status(400).json({ error: 'invalid_signature' });
  }

  let stripe: Stripe;
  try {
    stripe = new Stripe(STRIPE_SECRET_KEY, { apiVersion: '2024-09-30' });
  } catch (e) {
    console.error('[stripe-webhook] Stripe init error:', e);
    return res.status(503).json({ error: 'stripe_init_failed' });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, sig, STRIPE_WEBHOOK_SECRET);
  } catch (err: any) {
    console.error('[stripe-webhook] Signature verification failed:', err.message);
    return res.status(400).json({ error: 'invalid_signature' });
  }

  console.log('[stripe-webhook] Event received:', event.type, event.id);

  // Check if we already processed this event
  if (!SUPABASE_URL || !SERVICE_KEY) {
    return res.status(500).json({ error: 'supabase_not_configured' });
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Idempotency: check if we've already processed this event
  const { data: existingByEvent } = await supabase
    .from('orders')
    .select('id, status')
    .eq('stripe_event_id', event.id)
    .maybeSingle();

  if (existingByEvent) {
    console.log('[stripe-webhook] Duplicate event, already processed:', event.id);
    return res.status(200).json({ received: true });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const orderId = session.metadata?.order_id;
        const paymentIntentId = session.payment_intent as string;
        const sessionId = session.id;

        if (!orderId) {
          console.error('[stripe-webhook] No order_id in session metadata');
          return res.status(400).json({ error: 'missing_order_id_in_metadata' });
        }

        const { error: updateError } = await supabase
          .from('orders')
          .update({
            status: 'paid',
            paid_at: new Date().toISOString(),
            stripe_payment_intent_id: paymentIntentId,
            stripe_session_id: sessionId,
            stripe_event_id: event.id,
          })
          .eq('id', orderId);

        if (updateError) {
          console.error('[stripe-webhook] Update error:', updateError);
          return res.status(500).json({ error: 'db_update_failed' });
        }
        console.log('[stripe-webhook] Order marked paid:', orderId);
        break;
      }

      case 'checkout.session.expired':
      case 'checkout.session.async_payment_failed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const orderId = session.metadata?.order_id;
        const sessionId = session.id;

        if (!orderId) {
          console.error('[stripe-webhook] No order_id in session metadata');
          return res.status(400).json({ error: 'missing_order_id_in_metadata' });
        }

        // Only cancel if currently pending_payment
        const { data: order } = await supabase
          .from('orders')
          .select('status')
          .eq('id', orderId)
          .single();

        if (order && order.status === 'pending_payment') {
          const { error: updateError } = await supabase
            .from('orders')
            .update({
              status: 'cancelled',
              stripe_session_id: sessionId,
              stripe_event_id: event.id,
            })
            .eq('id', orderId);

          if (updateError) {
            console.error('[stripe-webhook] Update error:', updateError);
            return res.status(500).json({ error: 'db_update_failed' });
          }
          console.log('[stripe-webhook] Order cancelled:', orderId);
        }
        break;
      }

      default:
        console.log('[stripe-webhook] Unknown event type:', event.type);
    }

    return res.status(200).json({ received: true });
  } catch (err: any) {
    console.error('[stripe-webhook] Unexpected error:', err);
    return res.status(500).json({ error: 'unhandled_error' });
  }
}