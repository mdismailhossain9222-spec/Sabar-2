import { Hono } from "hono";
import { cors } from "hono/cors";
import Stripe from "stripe";
import { sendWhatsAppOrderConfirmation } from "@/lib/whatsapp";
import { signToken, verifyToken } from "@/lib/token";

/**
 * Cloudflare Worker: Stripe Backend + Order API
 *
 * Endpoints:
 * - POST /api/create-checkout-session — Creates a Stripe Checkout Session (legacy, kept for future swap)
 * - POST /api/stripe-webhook — Receives Stripe webhook events (legacy, kept for future swap)
 * - POST /api/create-payment — NEW: Creates order, returns redirect_url to mock payment or receipt
 * - GET  /api/order — NEW: Returns sanitized order for receipt/mock-pay pages
 * - POST /api/pay-mock — NEW: Simulates payment success for mock flow
 *
 * Environment variables (set via wrangler secret put):
 * - STRIPE_SECRET_KEY - Your Stripe secret key
 * - STRIPE_WEBHOOK_SECRET - Webhook signing secret
 * - WHATSAPP_ACCESS_TOKEN - Meta WhatsApp Cloud API token
 * - WHATSAPP_PHONE_NUMBER_ID - Business Account phone number ID
 * - WHATSAPP_TEMPLATE_NAME - Approved template name (optional, default: "order_confirmation")
 * - WHATSAPP_TEMPLATE_LANGUAGE - Language code (optional, default: "en_US")
 * - TOKEN_SECRET - 32+ byte base64url secret for HMAC tokens (NEW, required)
 */

// ──────────────────────────────────────────────────────────────
// Rate limiting — max 5 requests per minute per IP on checkout
// Custom implementation for Cloudflare Workers (no global setInterval)
// ──────────────────────────────────────────────────────────────
interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 5;

function checkRateLimit(key: string): { allowed: boolean; remaining: number; resetTime: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(key);

  if (!entry || now > entry.resetTime) {
    rateLimitStore.set(key, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - 1, resetTime: now + RATE_LIMIT_WINDOW_MS };
  }

  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return { allowed: false, remaining: 0, resetTime: entry.resetTime };
  }

  entry.count++;
  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - entry.count, resetTime: entry.resetTime };
}

function cleanupRateLimitStore() {
  const now = Date.now();
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now > entry.resetTime) {
      rateLimitStore.delete(key);
    }
  }
}

const checkoutRateLimiter = async (c: any, next: any) => {
  cleanupRateLimitStore();
  const ip = c.req.header("CF-Connecting-IP") ?? c.req.header("X-Forwarded-For") ?? "unknown";
  const { allowed, remaining, resetTime } = checkRateLimit(ip);

  c.res.headers.set("X-RateLimit-Limit", String(RATE_LIMIT_MAX_REQUESTS));
  c.res.headers.set("X-RateLimit-Remaining", String(remaining));
  c.res.headers.set("X-RateLimit-Reset", String(Math.ceil(resetTime / 1000)));

  if (!allowed) {
    return c.json({ error: "Too many requests. Please wait before trying again." }, 429);
  }

  await next();
};

// ──────────────────────────────────────────────────────────────
// CORS — allow ONLY the production domain + local dev servers.
// The production origin is read from the environment at runtime so
// it can be changed without a redeploy (set PRODUCTION_ORIGIN).
// ──────────────────────────────────────────────────────────────
const ALLOWED_ORIGINS = [
  "https://sabarbysimran.ae",
  "https://www.sabarbysimran.ae",
  "https://sabar-2.mdismailhossain9222.workers.dev",
  // Local development only
  "http://localhost:5173",
  "http://localhost:4173",
];

const corsMiddleware = cors({
  origin: (origin) => {
    if (!origin) return origin;
    return ALLOWED_ORIGINS.includes(origin) ? origin : false;
  },
  allowHeaders: ["Content-Type", "Stripe-Signature"],
  allowMethods: ["POST", "OPTIONS", "GET"],
  maxAge: 86400,
  credentials: true,
});

// Body size limit middleware (20KB max)
const bodySizeLimit = async (c: any, next: any) => {
  const contentLength = c.req.header('content-length');
  if (contentLength && parseInt(contentLength, 10) > 20 * 1024) {
    return c.json({ error: 'Request body too large' }, 413);
  }
  await next();
};

// ──────────────────────────────────────────────────────────────
// Security headers — applied to every response.
// CSP is configured for the single-file SPA (vite-plugin-singlefile
// inlines all scripts/styles), so we allow 'unsafe-inline' for
// script/style while restricting other sources. Fonts are loaded
// from fonts.googleapis.com and fonts.gstatic.com.
// ──────────────────────────────────────────────────────────────
const securityHeaders = {
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://js.stripe.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com https://fonts.googleapis.com",
    "img-src 'self' data: https:",
    "connect-src 'self' https://api.stripe.com https://*.stripe.com https://m.stripe.network https://ikakqivnebvhqcxpwoc.supabase.co https://*.supabase.co",
    "frame-src 'self' https://js.stripe.com https://hooks.stripe.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://checkout.stripe.com",
    "frame-ancestors 'none'",
  ].join("; "),
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Cache-Control": "no-store, max-age=0",
};

// ──────────────────────────────────────────────────────────────
// Product catalog for server-side price validation
// (Must match src/data/shop.ts exactly)
// ──────────────────────────────────────────────────────────────
interface CatalogItem {
  name: string;
  price: number; // whole AED
  sizes: string[];
}

const PRODUCT_CATALOG: Record<string, CatalogItem> = {
  "black-swan": { name: "The Black Swan", price: 1000, sizes: ["S", "M", "L", "XL"] },
  "eclat": { name: "The Éclat", price: 800, sizes: ["S", "M", "L", "XL"] },
  "espresso": { name: "The Espresso", price: 1500, sizes: ["S", "M", "L", "XL"] },
  "coco": { name: "The Coco", price: 1800, sizes: ["S", "M", "L", "XL"] },
};

type Bindings = {
  STRIPE_SECRET_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
  TOKEN_SECRET: string;
  WHATSAPP_ACCESS_TOKEN?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  WHATSAPP_TEMPLATE_NAME?: string;
  WHATSAPP_TEMPLATE_LANGUAGE?: string;
};

// In-memory idempotency store (for local dev; production should use KV or DB column)
// Format: Map<idempotencyKey, { orderId: string; createdAt: number }>
const idempotencyStore = new Map<string, { orderId: string; createdAt: number }>();
const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000; // 24h

function cleanupIdempotencyStore() {
  const now = Date.now();
  for (const [key, entry] of idempotencyStore.entries()) {
    if (now - entry.createdAt > IDEMPOTENCY_TTL_MS) {
      idempotencyStore.delete(key);
    }
  }
}

// ──────────────────────────────────────────────────────────────
// Main Hono app
// ──────────────────────────────────────────────────────────────
const app = new Hono<{ Bindings: Bindings }>()

  // Apply security headers to EVERY response (including assets)
  .use("*", async (c, next) => {
    await next();
    for (const [key, value] of Object.entries(securityHeaders)) {
      c.res.headers.set(key, value);
    }
  })

  // Apply CORS to all API routes
  .use("/api/*", corsMiddleware)

  // ──────────────────────────────────────────────────────────────
  // POST /api/create-payment — Main order creation endpoint
  // ──────────────────────────────────────────────────────────────
  .post("/api/create-payment", checkoutRateLimiter, bodySizeLimit, async (c) => {
    try {
      const body = await c.req.json();

      // 1. Validate input shape
      const { method, customer, cart, idempotencyKey } = body;

      if (!method || !["card", "applepay", "googlepay", "cod"].includes(method)) {
        return c.json({ error: "Invalid payment method. Must be: card, applepay, googlepay, or cod" }, 400);
      }

      if (!customer || typeof customer !== "object") {
        return c.json({ error: "Missing customer object" }, 400);
      }
      const { name, phone, address, emirate } = customer;

      // Validate customer details
      if (!name?.trim() || name.trim().length > 80) {
        return c.json({ error: "Invalid request" }, 400);
      }
      if (!phone?.trim() || !/^(\+971|0)(5[0-9])[0-9]{7}$/.test(phone.trim().replace(/\s+/g, ''))) {
        return c.json({ error: "Invalid request" }, 400);
      }
      if (!address?.trim() || address.trim().length > 300) {
        return c.json({ error: "Invalid request" }, 400);
      }
      const validEmirates = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ras Al Khaimah', 'Ajman', 'Fujairah', 'Umm Al Quwain'];
      if (!emirate?.trim() || !validEmirates.includes(emirate.trim())) {
        return c.json({ error: "Invalid request" }, 400);
      }

      if (!cart || !Array.isArray(cart) || cart.length === 0) {
        return c.json({ error: "Invalid request" }, 400);
      }

      // 2. Look up each product in catalog, validate
      const serverItems: Array<{
        productId: string;
        name: string;
        size: string;
        qty: number;
        unitPrice: number; // whole AED
        lineTotal: number; // whole AED
      }> = [];

      for (const item of cart) {
        // Support both 'qty' and 'quantity' for compatibility
        const productId = item.productId;
        const size = item.size;
        const qty = item.qty ?? item.quantity;
        if (!productId || !size || !qty || qty < 1 || qty > 10 || !Number.isInteger(qty)) {
          return c.json({ error: "Invalid request" }, 400);
        }

        const catalogItem = PRODUCT_CATALOG[productId];
        if (!catalogItem) {
          return c.json({ error: "Invalid request" }, 400);
        }
        // name is validated by catalog lookup; client doesn't need to send it
        if (!catalogItem.sizes.includes(size)) {
          return c.json({ error: "Invalid request" }, 400);
        }

        const unitPrice = catalogItem.price;
        const lineTotal = unitPrice * qty;
        serverItems.push({ productId, name: catalogItem.name, size, qty, unitPrice, lineTotal });
      }

      // 3. Server-side compute subtotal (ignore any client-supplied amounts)
      const serverSubtotalAed = serverItems.reduce((sum, item) => sum + item.lineTotal, 0);

      // 4. Idempotency check
      if (idempotencyKey) {
        cleanupIdempotencyStore();
        const existing = idempotencyStore.get(idempotencyKey);
        if (existing) {
          // Return the same order response
          const { orderId } = existing;
          const token = await signToken(orderId, 48 * 60 * 60 * 1000, c.env.TOKEN_SECRET);
          const redirectUrl = method === "cod"
            ? `/receipt?order_id=${orderId}&token=${encodeURIComponent(token)}`
            : `/payment/mock?order_id=${orderId}&token=${encodeURIComponent(token)}`;
          return c.json({ order_id: orderId, reference: "", token, redirect_url: redirectUrl, note: "idempotent_replay" });
        }
      }

      // 5. Generate human-readable order number: SBS-YYYY-NNNNN
      // Use the sequence we created in migration
      const seqResult = await c.env.DB?.prepare?.("SELECT nextval('order_number_seq') as seq")?.first?.<{ seq: number }>();
      // Note: In production, we'd use a D1 binding or Supabase RPC.
      // For now, generate locally with a fallback.
      let orderNumber: string;
      if (seqResult?.seq !== undefined) {
        const year = new Date().getFullYear();
        orderNumber = `SBS-${year}-${String(seqResult.seq).padStart(5, "0")}`;
      } else {
        // Fallback: use timestamp-based with random suffix (collision risk low for dev)
        const year = new Date().getFullYear();
        const randomPart = Math.floor(Math.random() * 90000) + 10000; // 5 digits
        orderNumber = `SBS-${year}-${randomPart}`;
      }

      // 6. Insert order into Supabase
      // We need the Supabase client. Since we can't use the anon key (RLS blocks inserts),
      // we'll use the service role key via a direct fetch to Supabase REST API.
      // In production, use a proper Supabase client with service role.
      const supabaseUrl = "https://ikakqviwnebvhqcxpwoc.supabase.co";
      const serviceRoleKey = c.env.SUPABASE_SERVICE_ROLE_KEY;
      const anonKey = c.env.VITE_SUPABASE_ANON_KEY;
      // Use service role key if available and not a placeholder, otherwise fall back to anon key
      const apiKey = (serviceRoleKey && !serviceRoleKey.includes("...")) ? serviceRoleKey : anonKey;
      if (!apiKey) {
        console.error("[Order] No valid Supabase API key available");
        return c.json({ error: "Supabase not configured" }, 500);
      }
      if (!serviceRoleKey || serviceRoleKey.includes("...")) {
        console.warn("[Order] SUPABASE_SERVICE_ROLE_KEY not set or placeholder; using anon key (will fail if RLS blocks inserts)");
      }

      const insertPayload = {
        id: orderNumber,
        customer_name: name.trim(),
        customer_phone: phone.trim(),
        customer_address: address.trim(),
        customer_emirate: emirate.trim(),
        payment_method: method,
        currency: "AED",
        total_aed: serverSubtotalAed,
        status: method === "cod" ? "cod_pending" : "pending_payment",
        items_json: serverItems.map(item => ({
          product_id: item.productId,
          name: item.name,
          size: item.size,
          quantity: item.qty,
        })),
      };

      const insertResponse = await fetch(`${supabaseUrl}/rest/v1/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
          "apikey": apiKey,
          "Prefer": "return=representation",
        },
        body: JSON.stringify(insertPayload),
      });

      if (!insertResponse.ok) {
        const errText = await insertResponse.text();
        console.error("[Order] Supabase insert failed:", insertResponse.status, errText);
        return c.json({ error: "Failed to create order", details: errText }, 500);
      }

      const [createdOrder] = await insertResponse.json<{ id: string }[]>();
      const orderId = createdOrder.id;

      // 7. Store idempotency key
      if (idempotencyKey) {
        idempotencyStore.set(idempotencyKey, { orderId, createdAt: Date.now() });
      }

      // 8. Sign token
      const token = await signToken(orderId, 48 * 60 * 60 * 1000, c.env.TOKEN_SECRET);

      // 9. Return response with redirect URL
      const redirectUrl = method === "cod"
        ? `/receipt?order_id=${orderId}&token=${encodeURIComponent(token)}`
        : `/payment/mock?order_id=${orderId}&token=${encodeURIComponent(token)}`;

      return c.json({
        order_id: orderId,
        reference: orderNumber,
        token,
        redirect_url: redirectUrl,
      });
    } catch (error) {
      console.error("[create-payment] Unexpected error:", error);
      return c.json({ error: "Internal server error" }, 500);
    }
  })

  // ──────────────────────────────────────────────────────────────
  // GET /api/order — Returns sanitized order for receipt/mock-pay
  // ──────────────────────────────────────────────────────────────
  .get("/api/order", async (c) => {
    try {
      const orderId = c.req.query("order_id");
      const token = c.req.query("token");

      if (!orderId || !token) {
        return c.json({ error: "Missing order_id or token" }, 400);
      }

      // Verify token
      const verification = await verifyToken(token, c.env.TOKEN_SECRET);
      if (!verification.ok) {
        return c.json({ error: "invalid_token", reason: verification.reason }, 401);
      }
      if (verification.orderId !== orderId) {
        return c.json({ error: "invalid_token", reason: "order_id_mismatch" }, 401);
      }

      // Fetch order from Supabase
      const supabaseUrl = "https://ikakqviwnebvhqcxpwoc.supabase.co";
      const anonKey = c.env.VITE_SUPABASE_ANON_KEY;
      const serviceRoleKey = c.env.SUPABASE_SERVICE_ROLE_KEY;
      const apiKey = (serviceRoleKey && !serviceRoleKey.includes("...")) ? serviceRoleKey : anonKey;

      const response = await fetch(`${supabaseUrl}/rest/v1/orders?id=eq.${orderId}&select=*`, {
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "apikey": apiKey,
        },
      });

      if (!response.ok) {
        return c.json({ error: "Failed to fetch order" }, 500);
      }

      const orders = await response.json<any[]>();
      if (!orders.length) {
        return c.json({ error: "order_not_found" }, 404);
      }

      const order = orders[0];

      // Sanitize: exclude internal fields
      const sanitized = {
        id: order.id,
        reference: order.reference,
        customer_name: order.customer_name,
        phone: order.phone,
        address: order.address,
        emirate: order.customer_emirate,
        payment_method: order.payment_method,
        currency: order.currency,
        total_aed: Number(order.total),
        status: order.status,
        items: order.items || [],
        created_at: order.created_at,
        paid_at: order.paid_at,
      };

      return c.json(sanitized);
    } catch (error) {
      console.error("[/api/order] Error:", error);
      return c.json({ error: "Internal server error" }, 500);
    }
  })

  // ──────────────────────────────────────────────────────────────
  // POST /api/pay-mock — Simulates payment success for mock flow
  // ──────────────────────────────────────────────────────────────
  .post("/api/pay-mock", async (c) => {
    try {
      const body = await c.req.json();
      const { order_id, token } = body;

      if (!order_id || !token) {
        return c.json({ error: "Missing order_id or token" }, 400);
      }

      // Verify token
      const verification = await verifyToken(token, c.env.TOKEN_SECRET);
      if (!verification.ok) {
        return c.json({ error: "invalid_token", reason: verification.reason }, 401);
      }
      if (verification.orderId !== order_id) {
        return c.json({ error: "invalid_token", reason: "order_id_mismatch" }, 401);
      }

      // Fetch current order
      const supabaseUrl = "https://ikakqviwnebvhqcxpwoc.supabase.co";
      const anonKey = c.env.VITE_SUPABASE_ANON_KEY;
      const serviceRoleKey = c.env.SUPABASE_SERVICE_ROLE_KEY;
      const apiKey = (serviceRoleKey && !serviceRoleKey.includes("...")) ? serviceRoleKey : anonKey;

      const fetchResponse = await fetch(`${supabaseUrl}/rest/v1/orders?id=eq.${order_id}&select=*`, {
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "apikey": apiKey,
        },
      });

      if (!fetchResponse.ok) {
        return c.json({ error: "Failed to fetch order" }, 500);
      }

      const orders = await fetchResponse.json<any[]>();
      if (!orders.length) {
        return c.json({ error: "order_not_found" }, 404);
      }

      const order = orders[0];

      // Check status
      if (order.status === "paid") {
        return c.json({ ok: true, reference: order.reference, note: "already_paid" });
      }
      if (order.status !== "pending_payment") {
        return c.json({ error: `Cannot pay order with status: ${order.status}` }, 400);
      }

      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, 1200));

      // Update order to paid
      const updateResponse = await fetch(`${supabaseUrl}/rest/v1/orders?id=eq.${order_id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
          "apikey": apiKey,
          "Prefer": "return=representation",
        },
        body: JSON.stringify({
          status: "paid",
        }),
      });

      if (!updateResponse.ok) {
        const errText = await updateResponse.text();
        console.error("[pay-mock] Update failed:", errText);
        return c.json({ error: "Failed to update order" }, 500);
      }

      // Trigger WhatsApp confirmation (same helper webhook uses)
      try {
        const items = order.items || [];
        const totalAed = Number(order.total);

        const whatsappPayload = {
          reference: order.reference,
          customer_name: order.customer_name,
          customer_phone: order.phone,
          customer_address: order.address,
          customer_emirate: order.customer_emirate,
          payment_method: order.payment_method,
          currency: order.currency,
          total_aed: totalAed,
          items: items.map((item: any) => ({
            product_id: item.product_id,
            name: item.name,
            quantity: item.quantity,
            size: item.size,
            price: item.unit_price,
          })),
        };

        await sendWhatsAppOrderConfirmation(c.env as any, whatsappPayload);
        console.info("[WhatsApp] Mock payment confirmation sent for:", whatsappPayload.reference);
      } catch (whatsappError) {
        console.error("[WhatsApp] Failed to send mock confirmation:", whatsappError);
        // Don't fail the payment if WhatsApp fails
      }

      return c.json({ ok: true, reference: order.reference });
    } catch (error) {
      console.error("[pay-mock] Unexpected error:", error);
      return c.json({ error: "Internal server error" }, 500);
    }
  })

  // ──────────────────────────────────────────────────────────────
  // LEGACY: POST /api/create-checkout-session
  // TODO next sprint: real Stripe. Swap /api/create-payment to create a Stripe
  // Session instead of returning redirect_url=mock. /payment/mock becomes unused.
  // Everything else [order row, token, receipt, webhook DB update] stays.
  // ──────────────────────────────────────────────────────────────
  .post("/api/create-checkout-session", checkoutRateLimiter, async (c) => {
    try {
      const secretKey = c.env.STRIPE_SECRET_KEY;
      if (!secretKey || secretKey === "sk_test_your_key_here") {
        console.error("[Stripe] STRIPE_SECRET_KEY not configured");
        return c.json({ error: "Payment system not configured" }, 500);
      }

      const stripe = new Stripe(secretKey, {
        apiVersion: "2024-06-20",
      });

      const body = await c.req.json();
      const {
        items,
        successUrl,
        cancelUrl,
        customerEmail,
        metadata = {},
      } = body;

      if (!items || !Array.isArray(items) || items.length === 0) {
        return c.json({ error: "No items provided" }, 400);
      }

      if (!successUrl || !cancelUrl) {
        return c.json({ error: "Missing successUrl or cancelUrl" }, 400);
      }

      // Server-side validation: verify each item against catalog
      for (const item of items) {
        const catalogItem = PRODUCT_CATALOG[item.productId];
        if (!catalogItem) {
          console.error("[Stripe] Invalid productId:", item.productId);
          return c.json({ error: `Invalid product: ${item.productId}` }, 400);
        }
        if (catalogItem.name !== item.name) {
          console.error("[Stripe] Product name mismatch:", { expected: catalogItem.name, received: item.name });
          return c.json({ error: "Product name mismatch" }, 400);
        }
        const expectedAmount = Math.round(catalogItem.price * 100); // Convert AED to fils
        if (item.amount !== expectedAmount) {
          console.error("[Stripe] Price manipulation detected:", { expected: expectedAmount, received: item.amount, productId: item.productId });
          return c.json({ error: "Invalid price for product" }, 400);
        }
        if (!item.quantity || item.quantity < 1 || item.quantity > 99) {
          console.error("[Stripe] Invalid quantity:", item.quantity);
          return c.json({ error: "Invalid quantity" }, 400);
        }
      }

      const lineItems = items.map((item) => ({
        price_data: {
          currency: (item.currency || "aed").toLowerCase(),
          product_data: {
            name: item.name,
          },
          unit_amount: item.amount,
        },
        quantity: item.quantity,
      }));

      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        payment_method_types: ["card"],
        line_items: lineItems,
        success_url: successUrl,
        cancel_url: cancelUrl,
        customer_email: customerEmail,
        metadata,
        billing_address_collection: "required",
        allow_promotion_codes: true,
        phone_number_collection: {
          enabled: true,
        },
      });

      return c.json({
        sessionId: session.id,
        sessionUrl: session.url,
      });
    } catch (error) {
      console.error("[Stripe] Error creating checkout session:", error);
      const message = error instanceof Error ? error.message : "Internal server error";
      return c.json({ error: message }, 500);
    }
  })

  // ──────────────────────────────────────────────────────────────
  // LEGACY: POST /api/stripe-webhook
  // TODO next sprint: real Stripe. When webhook receives checkout.session.completed,
  // update the order row (match by reference in metadata) to status='paid', paid_at=NOW(),
  // and trigger WhatsApp. The order row is already created by /api/create-payment.
  // ──────────────────────────────────────────────────────────────
  .post("/api/stripe-webhook", async (c) => {
    try {
      const secretKey = c.env.STRIPE_WEBHOOK_SECRET;
      if (!secretKey || secretKey === "whsec_your_key_here") {
        console.error("[Stripe Webhook] STRIPE_WEBHOOK_SECRET not configured");
        return c.json({ error: "Webhook not configured" }, 500);
      }

      const signature = c.req.header("stripe-signature");
      if (!signature) {
        console.warn("[Stripe Webhook] Missing stripe-signature header");
        return c.json({ error: "Missing stripe-signature header" }, 400);
      }

      const rawBody = await c.req.text();
      if (!rawBody) {
        console.warn("[Stripe Webhook] Empty request body");
        return c.json({ error: "Empty request body" }, 400);
      }

      const stripe = new Stripe(c.env.STRIPE_SECRET_KEY!, {
        apiVersion: "2024-06-20",
      });

      let event: Stripe.Event;
      try {
        event = stripe.webhooks.constructEvent(rawBody, signature, secretKey);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Signature verification failed";
        console.error("[Stripe Webhook] Signature verification failed:", message);
        return c.json({ error: `Webhook signature verification failed: ${message}` }, 400);
      }

      try {
        switch (event.type) {
          case "checkout.session.completed": {
            const session = event.data.object as Stripe.Checkout.Session;
            console.info("[Stripe Webhook] checkout.session.completed", {
              sessionId: session.id,
              customerEmail: session.customer_details?.email,
              amountTotal: session.amount_total,
              currency: session.currency,
              metadata: session.metadata,
              paymentStatus: session.payment_status,
            });

            if (session.metadata && session.payment_status === "paid") {
              try {
                const meta = session.metadata;
                const items = meta.lineItems ? JSON.parse(meta.lineItems) : [];
                const totalAed = session.amount_total ? Math.round(session.amount_total / 100) : 0;

                const whatsappPayload = {
                  reference: meta.orderReference || `SBR-${session.id.slice(-6)}`,
                  customer_name: meta.customerName || "Valued Client",
                  customer_phone: meta.customerPhone || meta.customer_details?.phone || "",
                  customer_address: meta.customerAddress || "",
                  customer_emirate: meta.customerEmirate || "Dubai",
                  payment_method: meta.paymentMethod || "Card",
                  currency: meta.currency?.toUpperCase() || "AED",
                  total_aed: totalAed,
                  items: items.map((item: { name: string; quantity: number; size: string }) => ({
                    product_id: item.name,
                    name: item.name,
                    quantity: item.quantity,
                    size: item.size,
                    price: item.price || 0,
                  })),
                };

                await sendWhatsAppOrderConfirmation(c.env, whatsappPayload);
                console.info("[WhatsApp] Order confirmation sent for:", whatsappPayload.reference);
              } catch (whatsappError) {
                console.error("[WhatsApp] Failed to send confirmation:", whatsappError);
              }
            }

            // TODO next sprint: fulfill the order - update order row to paid, etc.
            break;
          }

          case "checkout.session.expired": {
            const session = event.data.object as Stripe.Checkout.Session;
            console.info("[Stripe Webhook] checkout.session.expired", {
              sessionId: session.id,
              metadata: session.metadata,
            });
            break;
          }

          case "payment_intent.succeeded": {
            const paymentIntent = event.data.object as Stripe.PaymentIntent;
            console.info("[Stripe Webhook] payment_intent.succeeded", {
              paymentIntentId: paymentIntent.id,
              amount: paymentIntent.amount,
              currency: paymentIntent.currency,
              metadata: paymentIntent.metadata,
            });
            break;
          }

          case "payment_intent.payment_failed": {
            const paymentIntent = event.data.object as Stripe.PaymentIntent;
            console.error("[Stripe Webhook] payment_intent.payment_failed", {
              paymentIntentId: paymentIntent.id,
              error: paymentIntent.last_payment_error?.message,
              metadata: paymentIntent.metadata,
            });
            break;
          }

          default: {
            console.info("[Stripe Webhook] Unhandled event type", { eventType: event.type });
          }
        }

        return c.json({ received: true });
      } catch (error) {
        console.error("[Stripe Webhook] Error handling event:", error);
        return c.json({ error: "Webhook handler failed" }, 500);
      }
    } catch (error) {
      console.error("[Stripe Webhook] Unexpected error:", error);
      return c.json({ error: "Internal server error" }, 500);
    }
  })

  // ──────────────────────────────────────────────────────────────
  // Admin Dashboard Redirect — redirect /admin to Vercel Dashboard
  // ──────────────────────────────────────────────────────────────
  .all("/admin*", async (c) => {
    const dashboardUrl = c.env.VITE_DASHBOARD_URL || "https://sabar-by-simran.vercel.app";
    const targetUrl = `${dashboardUrl}${c.req.path.replace(/^\/admin/, "") || "/"}${c.req.query ? "?" + new URLSearchParams(c.req.query).toString() : ""}`;
    return c.redirect(targetUrl, 302);
  })

  // ──────────────────────────────────────────────────────────────
  // SPA Fallback — serve index.html for all non-API routes
  // This enables client-side React Router on Cloudflare Workers assets
  // ──────────────────────────────────────────────────────────────
  .all("*", async (c) => {
    // Skip API routes - let them be handled by the API handlers above
    if (c.req.path.startsWith("/api/")) {
      return c.notFound();
    }

    // For static assets (JS, CSS, images, fonts), let Cloudflare Assets handle them
    const isStaticAsset = /\.(js|css|png|jpg|jpeg|gif|svg|woff|woff2|ttf|eot|ico|webp|avif|mp4|webm|json|txt|xml|pdf|map)$/i.test(c.req.path);

    if (isStaticAsset) {
      try {
        const assetRequest = new Request(c.req.url, c.req);
        const assetResponse = await c.env.ASSETS?.fetch?.(assetRequest) ?? null;
        if (assetResponse && assetResponse.status === 200) {
          return assetResponse;
        }
      } catch (e) {
        console.warn("[Worker] Static asset fetch failed:", e);
      }
      return c.notFound();
    }

    // For all other routes (SPA routes like /checkout, /product/*, /payment/mock, /receipt, etc.),
    // serve index.html. The client-side React Router will handle the actual route.
    try {
      const indexUrl = new URL("/", c.req.url);
      const indexRequest = new Request(indexUrl, c.req);
      const indexResponse = await c.env.ASSETS?.fetch?.(indexRequest) ?? null;
      if (indexResponse && indexResponse.status === 200) {
        return indexResponse;
      }
    } catch (e) {
      console.warn("[Worker] Index fetch failed:", e);
    }
    return c.html(`<html><body><a href="/">Home</a></body></html>`);
  });

export default app;