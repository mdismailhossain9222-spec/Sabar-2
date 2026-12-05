import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Dev-only in-memory mock for /api/* endpoints
const mockOrders = new Map();

function mockApiPlugin() {
  return {
    name: "mock-api",
    configureServer(server) {
      // Load server-side env (not VITE_ prefixed, never exposed to client)
      const env = loadEnv("development", process.cwd(), "");
      const SUPABASE_URL = env.SUPABASE_URL;
      const SUPABASE_SERVICE_ROLE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;
      const SUPABASE_CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);

      if (!SUPABASE_CONFIGURED) {
        console.log("[MOCK] supabase not configured - order kept in memory only");
      }

      server.middlewares.use("/api/create-payment", async (req, res, next) => {
        if (req.method !== "POST") return next();
        let body = "";
        req.on("data", chunk => body += chunk);
        req.on("end", async () => {
          try {
            const data = JSON.parse(body);
            const method = data.method || data.payment_method;
            const orderId = crypto.randomUUID();
            const token = `mock-${orderId}-${Date.now()}`;

            // Transform cart items to the format expected by ReceiptPage/MockPaymentPage
            const items = (data.cart || data.items || []).map((item) => ({
              product_id: item.productId,
              name: item.name,
              size: item.size,
              quantity: item.quantity,
              price_aed: item.price,
              price: item.price,
            }));

            // Ensure items have name, price_aed, and price fields for frontend
            const itemsWithDetails = items.map((item) => ({
              product_id: item.product_id,
              name: item.name,
              size: item.size,
              quantity: item.quantity,
              price_aed: item.price_aed,
              price: item.price,
            }));

            const orderRecord = {
              id: orderId,
              customer_name: data.customer?.name,
              customer_phone: data.customer?.phone,
              customer_address: data.customer?.address,
              customer_emirate: data.customer?.emirate,
              total_aed: itemsWithDetails.reduce((sum, item) => sum + (item.price_aed || 0) * (item.quantity || 1), 0) || 0,
              currency: "AED",
              payment_method: method,
              status: method === "cod" ? "cod_pending" : "pending_payment",
              items_json: itemsWithDetails,
              items: itemsWithDetails,
              stripe_session_id: null,
            };

            mockOrders.set(orderId, orderRecord);

            // Supabase insert (JOB 2)
            if (SUPABASE_CONFIGURED) {
              try {
                const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/orders`, {
                  method: "POST",
                  headers: {
                    apikey: SUPABASE_SERVICE_ROLE_KEY,
                    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
                    "Content-Type": "application/json",
                    Prefer: "return=representation",
                  },
                  body: JSON.stringify({
                    id: orderId,
                    customer_name: data.customer?.name,
                    customer_phone: data.customer?.phone,
                    customer_address: data.customer?.address,
                    customer_emirate: data.customer?.emirate,
                    total_aed: itemsWithDetails.reduce((sum, item) => sum + (item.price_aed || 0) * (item.quantity || 1), 0) || 0,
                    currency: "AED",
                    payment_method: method,
                    status: method === "cod" ? "cod_pending" : "pending_payment",
                    items_json: itemsWithDetails,
                  }),
                });

                if (insertRes.ok) {
                  const inserted = await insertRes.json();
                  console.log("[MOCK] Supabase insert OK:", inserted[0]?.id);
                } else {
                  const detail = await insertRes.text();
                  console.error("[MOCK] Supabase insert failed:", insertRes.status, detail);
                }
              } catch (e) {
                console.error("[MOCK] Supabase insert exception:", e);
              }
            } else {
              console.log("[MOCK] supabase not configured - order kept in memory only");
            }

            if (method === "cod") {
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({
                ok: true,
                order_id: orderId,
                token,
                url: `/receipt?order_id=${orderId}&token=${token}`,
              }));
            } else {
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({
                ok: true,
                order_id: orderId,
                token,
                redirect_url: `/payment/mock?order_id=${orderId}&token=${token}`,
              }));
            }
            console.log("[MOCK] create-payment:", method, orderId);
          } catch (e) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: "Invalid request" }));
          }
        });
      });

      server.middlewares.use("/api/pay-mock", async (req, res, next) => {
        if (req.method !== "POST") return next();
        let body = "";
        req.on("data", chunk => body += chunk);
        req.on("end", async () => {
          try {
            const data = JSON.parse(body);
            const orderId = data.id || data.order_id;
            const token = data.token;

            if (!orderId || !token) {
              res.statusCode = 400;
              return res.end(JSON.stringify({ ok: false, error: "Missing order_id or token" }));
            }

            const order = mockOrders.get(orderId);
            if (!order) {
              res.statusCode = 404;
              return res.end(JSON.stringify({ ok: false, error: "Order not found" }));
            }

            // Update status to paid (matching the real function's value)
            const updatedOrder = {
              ...order,
              status: "paid",
              paid_at: new Date().toISOString(),
            };
            mockOrders.set(orderId, updatedOrder);

            // Supabase update (JOB 2)
            if (SUPABASE_CONFIGURED) {
              try {
                const updateRes = await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${orderId}`, {
                  method: "PATCH",
                  headers: {
                    apikey: SUPABASE_SERVICE_ROLE_KEY,
                    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
                    "Content-Type": "application/json",
                    Prefer: "return=representation",
                  },
                  body: JSON.stringify({
                    status: "paid",
                    paid_at: new Date().toISOString(),
                  }),
                });

                if (updateRes.ok) {
                  const updated = await updateRes.json();
                  console.log("[MOCK] Supabase update OK:", updated[0]?.id);
                } else {
                  const detail = await updateRes.text();
                  console.error("[MOCK] Supabase update failed:", updateRes.status, detail);
                }
              } catch (e) {
                console.error("[MOCK] Supabase update exception:", e);
              }
            }

            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ ok: true, status: "paid" }));
            console.log("[MOCK] pay-mock:", orderId, "-> paid");
          } catch (e) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: "Invalid request" }));
          }
        });
      });

      server.middlewares.use("/api/order", async (req, res, next) => {
        if (req.method !== "GET") return next();
        try {
          const url = new URL(req.url, `http://${req.headers.host}`);
          const orderId = url.searchParams.get("order_id") || url.searchParams.get("id");
          const token = url.searchParams.get("token");

          if (!orderId || !token) {
            res.statusCode = 400;
            return res.end(JSON.stringify({ ok: false, error: "Missing order_id or token" }));
          }

          const order = mockOrders.get(orderId);
          if (!order) {
            res.statusCode = 404;
            return res.end(JSON.stringify({ ok: false, error: "Order not found" }));
          }

          // Ensure items have name and price for the frontend
          const orderWithItems = {
            ...order,
            items: order.items || order.items_json || [],
            // Compute subtotal and total from items if missing
            subtotal: order.total_aed || 0,
            total: order.total_aed || 0,
          };
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ ok: true, order: orderWithItems }));
        } catch (e) {
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false, error: "Invalid request" }));
        }
      });

      server.middlewares.use("/api/order-lookup", async (req, res, next) => {
        if (req.method !== "GET") return next();
        try {
          const url = new URL(req.url, `http://${req.headers.host}`);
          const sessionId = url.searchParams.get("session_id");

          // Find order by stripe_session_id
          let foundOrder = null;
          for (const [id, order] of mockOrders.entries()) {
            if (order.stripe_session_id === sessionId) {
              foundOrder = { ...order, id };
              break;
            }
          }

          res.setHeader("Content-Type", "application/json");
          if (foundOrder) {
            res.end(JSON.stringify({ ok: true, order_id: foundOrder.id, token: `mock-${foundOrder.id}-${Date.now()}` }));
          } else {
            res.end(JSON.stringify({ ok: false, error: "Session not found" }));
          }
        } catch (e) {
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false, error: "Invalid request" }));
        }
      });

      console.log("[MOCK] API endpoints registered: /api/create-payment, /api/pay-mock, /api/order, /api/order-lookup");
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), mockApiPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      "/admin": {
        target: "http://localhost:3000",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/admin/, ""),
      },
    },
  },
});