/**
 * Dashboard Supabase data layer — BROWSER SIDE ONLY.
 * Reads `orders` and `products` from the shared Supabase database using browser client.
 * NO FALLBACKS - must use live Supabase data.
 */
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import type {
  DashboardCustomer,
  DashboardOrder,
  DashboardProduct,
  EmirateName,
  OrderStatus,
} from "@/components/dashboard/types";

// ──────────────────────────────────────────────────────────────
// DB row shape — matches actual Supabase `orders` table (snake_case)
// ──────────────────────────────────────────────────────────────

interface SupabaseOrderRow {
  id: string;
  status: string;
  payment_method: string | null;
  currency: string | null;
  customer_name: string;
  customer_phone: string | null;
  customer_address: string | null;
  customer_emirate: string | null;
  total_aed: number;
  items_json: Array<{
    product_id: string;
    name: string;
    quantity: number;
    price_aed?: number;
    size?: string;
  }>;
  created_at: string;
  paid_at: string | null;
  idempotency_key: string | null;
}

interface SupabaseProductRow {
  id: string;
  name: string;
  price: number;
  category: string;
  colour: string;
  image: string;
  note: string;
  description: string;
  sizes: string[];
  badge?: string | null;
  microcopy?: string | null;
}

// ──────────────────────────────────────────────────────────────
// Mappers: Supabase snake_case rows → Dashboard camelCase models
// ──────────────────────────────────────────────────────────────

/**
 * Map DB raw status to display OrderStatus.
 * DB stores: cod_pending | pending_payment | paid | shipped | delivered | cancelled
 * UI shows: Pending | Paid | Shipped | Delivered | Cancelled
 */
function mapStatus(raw: string | undefined | null): OrderStatus {
  if (!raw) return "Pending";
  const normalized = String(raw).toLowerCase();
  if (normalized === "cod_pending" || normalized === "pending_payment") return "Pending";
  if (normalized === "paid") return "Paid";
  if (normalized === "shipped") return "Shipped";
  if (normalized === "delivered") return "Delivered";
  if (normalized === "cancelled") return "Cancelled";
  return "Pending";
}

// Product ID → image path mapping (from public/ images)
const PRODUCT_IMAGE_MAP: Record<string, string> = {
  "black-swan": "/The Black Swan.png",
  "eclat": "/The Éclat.png",
  "espresso": "/The Espresso.png",
  "coco": "/The Coco.png",
};

function getProductImage(productId: string): string {
  return PRODUCT_IMAGE_MAP[productId] || "";
}

function mapSupabaseOrder(row: SupabaseOrderRow): DashboardOrder {
  const year = new Date(row.created_at).getFullYear();
  const derivedRef = row.id
    ? `SBS-${year}-${row.id.replace(/-/g, '').slice(0, 5).toUpperCase()}`
    : 'SBS-UNKNOWN';

  // Items: DB stores items_json with price_aed; map to Dashboard OrderItem
  const items = (row.items_json || []).map((item) => ({
    productId: item.product_id, // keep as string
    name: item.name,
    sku: item.product_id,
    size: item.size || "M",
    quantity: item.quantity,
    price: item.price_aed ?? Math.round(row.total_aed / Math.max(1, item.quantity)),
    image: getProductImage(item.product_id),
  }));

  return {
    id: row.id, // keep UUID as string
    orderNumber: derivedRef,
    customerName: row.customer_name || '',
    customerEmail: "", // DB has no email column
    customerPhone: row.customer_phone || '',
    shippingAddress: row.customer_address || '',
    emirate: (row.customer_emirate as EmirateName) || "Dubai",
    totalAmount: row.total_aed,
    status: mapStatus(row.status),
    paymentMethod: row.payment_method || 'mock',
    courierService: "Sabr White-Glove Chauffeur",
    notes: "",
    items,
    orderDate: row.created_at,
  };
}

function mapProduct(row: SupabaseProductRow): DashboardProduct {
  return {
    id: Number(row.id) || 0,
    sku: row.id,
    name: row.name,
    collection: "SS26 — Daisy Dreams",
    category: row.category,
    price: Number(row.price),
    stock: 10,
    stockStatus: "In Stock",
    image: row.image,
    fabric: row.note || "Hand-finished in Dubai",
    sizes: row.sizes || ["S", "M", "L"],
    description: row.description || row.note,
    featured: Boolean(row.badge),
  };
}

// ──────────────────────────────────────────────────────────────
// Fetch all orders (most recent first, limited to 50)
// ──────────────────────────────────────────────────────────────

export async function fetchOrders(): Promise<DashboardOrder[]> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured - cannot fetch orders');
  }

  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client unavailable');

  const { data, error } = await client
    .from("orders")
    .select('id,status,payment_method,currency,customer_name,customer_phone,customer_address,customer_emirate,total_aed,items_json,created_at,paid_at,idempotency_key')
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    console.error("[Supabase] fetchOrders failed:", error.message);
    throw new Error(`Supabase fetchOrders failed: ${error.message}`);
  }

  return (data || []).map(mapSupabaseOrder);
}

// ──────────────────────────────────────────────────────────────
// Fetch all products
// ──────────────────────────────────────────────────────────────

export async function fetchProducts(): Promise<DashboardProduct[]> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured - cannot fetch products');
  }

  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase client unavailable');

  const { data, error } = await client
    .from("products")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    console.error("[Supabase] fetchProducts failed:", error.message);
    throw new Error(`Supabase fetchProducts failed: ${error.message}`);
  }

  return (data || []).map(mapProduct);
}

// ──────────────────────────────────────────────────────────────
// Update order status
// ──────────────────────────────────────────────────────────────

export async function updateOrderStatus(
  id: string, // UUID
  updates: { status?: OrderStatus; notes?: string; courierService?: string }
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Supabase not configured" };
  }

  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "Supabase client unavailable" };

  // Translate display status back to DB raw value
  const statusMap: Record<OrderStatus, string> = {
    Pending: "pending_payment",
    Paid: "paid",
    Shipped: "shipped",
    Delivered: "delivered",
    Cancelled: "cancelled",
  };

  const updateData: Record<string, unknown> = {};
  if (updates.status) {
    updateData.status = statusMap[updates.status] || updates.status.toLowerCase();
  }

  const { error } = await (client as any)
    .from("orders")
    .update(updateData)
    .eq("id", id); // match by id (UUID), not reference

  if (error) {
    console.error("[Supabase] updateOrderStatus failed:", error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

// ──────────────────────────────────────────────────────────────
// Fetch customers (derived from orders — we don't have a customers table)
// ──────────────────────────────────────────────────────────────

export async function fetchCustomers(): Promise<DashboardCustomer[]> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured - cannot fetch customers');
  }

  const orders = await fetchOrders();
  const seen = new Map<string, DashboardCustomer>();

  for (const order of orders) {
    if (!seen.has(order.customerName)) {
      seen.set(order.customerName, {
        id: seen.size,
        name: order.customerName,
        email: order.customerEmail,
        phone: order.customerPhone,
        emirate: order.emirate,
        address: order.shippingAddress,
        vipTier: "Standard",
        totalSpent: order.totalAmount,
        ordersCount: 1,
        preferredSize: "M",
        notes: "",
      });
    } else {
      const existing = seen.get(order.customerName)!;
      existing.totalSpent += order.totalAmount;
      existing.ordersCount += 1;
    }
  }

  return Array.from(seen.values()).sort((a, b) => b.totalSpent - a.totalSpent);
}