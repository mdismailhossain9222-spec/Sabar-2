import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { createHmac } from 'node:crypto';

// ============================================================
// PRODUCTS catalog (inlined for Vercel compatibility)
// ============================================================
const PRODUCTS = [
  {
    id: "black-swan",
    name: "The Black Swan",
    price: 1000,
    category: "Eveningwear",
    colour: "Noir silk",
    image: "/the-black-swan-1.jpg",
    imageAlt: "The Black Swan — sculptural black satin evening dress",
    imageWidth: 1180,
    imageHeight: 1600,
    note: "Bias-cut liquid satin with a hand-draped neckline.",
    description: "The coat is crafted from a richly textured tweed fabric, woven with black, white and subtle lilac hues. It features dramatic black feather cuffs that add volume to the movement, complemented by a gold-toned brooch for an elegant, statement finish.",
    sizes: ["S", "M", "L", "XL"],
    badge: "Signature",
    microcopy: "A silhouette of its own",
  },
  {
    id: "eclat",
    name: "The Éclat",
    price: 800,
    category: "Occasion",
    colour: "Blush satin",
    image: "/the-eclat-1.jpg",
    imageAlt: "The Éclat — blush pink satin column dress with a shoulder bow",
    imageWidth: 1200,
    imageHeight: 1600,
    note: "A soft rose column, finished with a sculptural bow.",
    description: "A soft, multicoloured tweed fabric with a delicate woven texture, featuring subtle pastel tones and a refined shimmer. Pearl detailing along the edges adds an elegant, feminine finish.",
    sizes: ["S", "M", "L", "XL"],
    badge: "New in",
    microcopy: "The new feminine",
  },
  {
    id: "espresso",
    name: "The Espresso",
    price: 1500,
    category: "Tailoring",
    colour: "Espresso",
    image: "/the-espresso-1.jpg",
    imageAlt: "The Espresso — chocolate brown tailored blazer and wide-leg trousers",
    imageWidth: 1200,
    imageHeight: 1600,
    note: "Sharp, feminine tailoring in a warm chocolate palette.",
    description: "A refined textured tweed fabric with subtle shimmer, finished with voluminous black feather creating a bold yet elegant silhouette, complemented by a gold-toned brooch for an elegant, statement finish.",
    sizes: ["S", "M", "L", "XL"],
    badge: "Limited",
    microcopy: "The details do the talking",
  },
  {
    id: "coco",
    name: "The Coco",
    price: 1800,
    category: "Tweed",
    colour: "Crème bouclé",
    image: "/the-coco-1.jpg",
    imageAlt: "The Coco — cream bouclé tweed jacket and skirt set with gold buttons",
    imageWidth: 1200,
    imageHeight: 1600,
    note: "Cream bouclé and pearl detailing, made to be kept.",
    description: "Crafted from a textured tweed fabric, paired with luxurious black feather detailing.",
    sizes: ["S", "M", "L", "XL"],
    badge: "Limited",
    microcopy: "An edit worth remembering",
  },
];

// ============================================================
// Server-side price validation against PRODUCTS catalog
// ============================================================
function validateCartItems(cartItems: Array<{ productId: string; size: string; quantity: number }>): { valid: boolean; subtotalAed: number; error?: string; items: Array<{ productId: string; name: string; quantity: number; size: string; unitPrice: number; lineTotal: number }> } {
  let subtotalAed = 0;
  const validatedItems = [];

  for (const item of cartItems) {
    const product = PRODUCTS.find(p => p.id === item.productId);
    if (!product) {
      return { valid: false, subtotalAed: 0, error: 'Product not found', items: [] };
    }
    if (!product.sizes.includes(item.size)) {
      return { valid: false, subtotalAed: 0, error: 'Invalid size', items: [] };
    }
    if (item.quantity < 1 || item.quantity > 10) {
      return { valid: false, subtotalAed: 0, error: 'Invalid quantity', items: [] };
    }

    const lineTotal = product.price * item.quantity;
    subtotalAed += lineTotal;
    validatedItems.push({
      productId: product.id,
      name: product.name,
      quantity: item.quantity,
      size: item.size,
      unitPrice: product.price,
      lineTotal,
    });
  }

  return { valid: true, subtotalAed, items: validatedItems };
}

// ============================================================
// UUID v4 generator (Edge-compatible)
// ============================================================
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// ============================================================
// Constants from environment (NO import.meta)
// ============================================================
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const TOKEN_SECRET = process.env.TOKEN_SECRET || '';

// ============================================================
// Sign token using node:crypto (MUST match verifier in order.ts / pay-mock.ts)
// ============================================================
function signToken(orderId: string): string {
  if (!TOKEN_SECRET) throw new Error('TOKEN_SECRET not configured');
  const exp = Date.now() + 30 * 60 * 1000; // 30 min
  const sig = createHmac('sha256', TOKEN_SECRET)
    .update(`${orderId}.${exp}`)
    .digest('base64url');
  return `${orderId}.${exp}.${sig}`;
}

// In-memory idempotency store (for serverless, consider Redis/Upstash for production)
const idempotencyStore = new Map<string, { orderId: string; createdAt: number }>();

// Cleanup old idempotency keys periodically (older than 24 hours)
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of idempotencyStore.entries()) {
    if (now - value.createdAt > 24 * 60 * 60 * 1000) {
      idempotencyStore.delete(key);
    }
  }
}, 60 * 60 * 1000); // Clean every hour

// Rate limiter for order route (5 requests per 10 minutes per IP)
const orderRateLimiterStore = new Map<string, { count: number; resetTime: number }>();

function checkOrderRateLimit(ip: string): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const entry = orderRateLimiterStore.get(ip);

  if (!entry || now > entry.resetTime) {
    // New window
    orderRateLimiterStore.set(ip, { count: 1, resetTime: now + 10 * 60 * 1000 });
    return { allowed: true };
  }

  if (entry.count >= 5) {
    return {
      allowed: false,
      retryAfter: Math.ceil((entry.resetTime - Date.now()) / 1000)
    };
  }

  entry.count++;
  return { allowed: true };
}

// ============================================================
// Vercel Serverless Function Handler
// ============================================================
export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS - restrict to storefront origin in production
  const allowedOrigin = process.env.NODE_ENV === 'production'
    ? 'https://sabar-by-simran.vercel.app'
    : '*';
  res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  // Body size limit (20KB max)
  const contentLength = parseInt(req.headers.get('content-length') || '0', 10);
  if (contentLength > 20 * 1024) {
    return res.status(413).json({ ok: false, error: 'Request body too large' });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    // Rate limiting by IP
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
               req.headers.get('x-real-ip') ||
               'unknown';

    const rateLimit = checkOrderRateLimit(ip);
    if (!rateLimit.allowed) {
      return res.status(429).json({
        ok: false,
        error: 'Too many requests. Please try again later.',
        retryAfter: rateLimit.retryAfter
      });
    }

    let body: any;
    try {
      body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    } catch {
      return res.status(400).json({ ok: false, error: 'Invalid JSON body' });
    }

    const { method, customer, cart, idempotencyKey } = req.body;

    // Validate required fields
    if (!method || !customer || !cart || !idempotencyKey) {
      return res.status(400).json({ ok: false, error: 'Invalid request format' });
    }

    // Validate payment method
    const allowedMethods = ['card', 'applepay', 'googlepay', 'cod'];
    if (!allowedMethods.includes(method)) {
      return res.status(400).json({ ok: false, error: 'Invalid request' });
    }

    // Validate customer
    if (!customer.name || !customer.phone || !customer.address || !customer.emirate) {
      return res.status(400).json({ ok: false, error: 'Invalid request' });
    }

    // Validate customer details
    if (customer.name.length > 80) {
      return res.status(400).json({ ok: false, error: 'Invalid request' });
    }
    if (!/^(\+971|0)(5[0-9])[0-9]{7}$/.test(customer.phone.replace(/\s+/g, ''))) {
      return res.status(400).json({ ok: false, error: 'Invalid request' });
    }
    if (customer.address.length > 300) {
      return res.status(400).json({ ok: false, error: 'Invalid request' });
    }
    const validEmirates = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ras Al Khaimah', 'Ajman', 'Fujairah', 'Umm Al Quwain'];
    if (!['Dubai', 'Abu Dhabi', 'Sharjah', 'Ras Al Khaimah', 'Ajman', 'Fujairah', 'Umm Al Quwain'].includes(customer.emirate)) {
      return res.status(400).json({ ok: false, error: 'Invalid request' });
    }

    // Validate cart
    if (!Array.isArray(cart) || cart.length === 0) {
      return res.status(400).json({ ok: false, error: 'Invalid request' });
    }

    // Server-side price validation
    const validation = validateCartItems(cart);
    if (!validation.valid) {
      return res.status(400).json({ ok: false, error: 'Invalid request' });
    }

    // Check env at runtime (inside handler)
    if (!SUPABASE_URL || !SERVICE_KEY) {
      return res.status(500).json({
        ok: false,
        error: 'Service temporarily unavailable',
      });
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Idempotency check
    const existingEntry = idempotencyStore.get(idempotencyKey);
    if (existingEntry) {
      // Return existing order with new token
      const token = signToken(existingEntry.orderId);
      const redirectUrl = method === 'cod'
        ? `/receipt?order_id=${existingEntry.orderId}&token=${encodeURIComponent(token)}`
        : `/payment/mock?order_id=${existingEntry.orderId}&token=${encodeURIComponent(token)}`;

      return res.status(200).json({
        ok: true,
        order_id: existingEntry.orderId,
        reference: existingEntry.orderId,
        token,
        redirect_url: redirectUrl,
        note: 'existing_order',
      });
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Check for existing order in database (fallback)
    const { data: existingOrder, error: existingError } = await supabase
      .from('orders')
      .select('id')
      .eq('idempotency_key', idempotencyKey)
      .maybeSingle();

    if (existingError && existingError.code !== 'PGRST116') {
      return res.status(500).json({ ok: false, error: 'Service temporarily unavailable' });
    }

    if (existingOrder) {
      // Store in memory for future idempotency checks
      idempotencyStore.set(idempotencyKey, { orderId: existingOrder.id, createdAt: Date.now() });

      // Return existing order with new token
      const token = signToken(existingOrder.id);
      const redirectUrl = method === 'cod'
        ? `/receipt?order_id=${existingOrder.id}&token=${encodeURIComponent(token)}`
        : `/payment/mock?order_id=${existingOrder.id}&token=${encodeURIComponent(token)}`;

      return res.status(200).json({
        ok: true,
        order_id: existingOrder.id,
        reference: existingOrder.id,
        token,
        redirect_url: redirectUrl,
        note: 'existing_order',
      });
    }

    const supabaseClient = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Generate reference: SBS-YYYY-NNNNN
    const year = new Date().getFullYear();
    const seqNum = Math.floor(Math.random() * 90000) + 10000;
    const reference = `SBS-${year}-${String(seqNum).padStart(5, '0')}`;

    // Use correct status values per Supabase schema
    const status = method === 'cod' ? 'cod_pending' : 'pending_payment';

    // Generate UUID for the order ID
    const orderId = generateUUID();

    // Transform items to match database schema (items_json column)
    // items_json must be array of { product_id, name, price_aed, quantity }
    const dbItems = validation.items.map(item => ({
      product_id: item.productId,
      name: item.name,
      price_aed: item.unitPrice,
      quantity: item.quantity,
    }));

    // Insert order with EXPLICIT ID using CORRECT column names
    const { data: order, error: insertError } = await supabase
      .from('orders')
      .insert({
        id: orderId,
        customer_name: customer.name,
        customer_phone: customer.phone,
        customer_address: customer.address,
        customer_emirate: customer.emirate,
        total_aed: validation.subtotalAed,
        items_json: dbItems,
        status,
        payment_method: method,
        idempotency_key: idempotencyKey,
      })
      .select('id')
      .single();

    if (insertError) {
      return res.status(500).json({ ok: false, error: 'Service temporarily unavailable' });
    }

    // Store idempotency key
    idempotencyStore.set(idempotencyKey, { orderId: order.id, createdAt: Date.now() });

    // Sign token with REAL order UUID/ID
    const token = signToken(order.id);

    // Determine redirect URL
    const redirectUrl = method === 'cod'
      ? `/receipt?order_id=${order.id}&token=${encodeURIComponent(token)}`
      : `/payment/mock?order_id=${order.id}&token=${encodeURIComponent(token)}`;

    return res.status(201).json({
      ok: true,
      order_id: order.id,
      reference: order.id,
      token,
      redirect_url: redirectUrl,
    });

  } catch (e: any) {
    return res.status(500).json({ ok: false, error: 'Service temporarily unavailable' });
  }
}