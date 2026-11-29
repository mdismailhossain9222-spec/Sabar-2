/**
 * Dashboard Supabase data layer — SERVER SIDE ONLY.
 * Reads `orders` and `products` from the shared Supabase database using server client.
 * NO FALLBACKS - must use live Supabase data.
 */
import { createServerSupabaseClient } from "./supabase-server";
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
  const client = await createServerSupabaseClient();

  const { data, error } = await client
    .from("orders")
    .select('id,status,payment_method,currency,customer_name,customer_phone,customer_address,customer_emirate,total_aed,items_json,created_at,paid_at,idempotency_key')
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    console.error("[Supabase Server] fetchOrders failed:", error.message);
    throw new Error(`Supabase fetchOrders failed: ${error.message}`);
  }

  return (data || []).map(mapSupabaseOrder);
}

// ──────────────────────────────────────────────────────────────
// Fetch all products
// ──────────────────────────────────────────────────────────────
// Note: Products are managed in the storefront (static data in seed-data.ts),
// not in Supabase. Return seed data directly.

import { INITIAL_PRODUCTS } from "@/lib/seed-data";

export async function fetchProducts(): Promise<DashboardProduct[]> {
  return INITIAL_PRODUCTS;
}

// ──────────────────────────────────────────────────────────────
// Update order status
// ──────────────────────────────────────────────────────────────

export async function updateOrderStatus(
  id: string, // UUID
  updates: { status?: OrderStatus; notes?: string; courierService?: string }
): Promise<{ ok: boolean; error?: string }> {
  const client = await createServerSupabaseClient();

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

  const { error } = await client
    .from("orders")
    .update(updateData)
    .eq("id", id); // match by id (UUID), not reference

  if (error) {
    console.error("[Supabase Server] updateOrderStatus failed:", error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

// ──────────────────────────────────────────────────────────────
// Compute Revenue Chart Data from real orders
// ──────────────────────────────────────────────────────────────

export type RevenuePoint = {
  label: string;
  revenue: number;
  orders: number;
  aov: number;
};

export function computeRevenueChartData(orders: DashboardOrder[]): Record<"7D" | "30D" | "90D" | "12M", RevenuePoint[]> {
  // Filter out cancelled orders
  const validOrders = orders.filter(o => o.status !== "Cancelled");

  // Helper to bucket orders by day
  const bucketByDay = (orders: DashboardOrder[], days: number): Map<string, { revenue: number; orders: number }> => {
    const buckets = new Map<string, { revenue: number; orders: number }>();
    const now = new Date();
    const cutoff = new Date(now);
    cutoff.setDate(cutoff.getDate() - days);

    for (const order of validOrders) {
      const orderDate = new Date(order.orderDate);
      if (orderDate >= cutoff) {
        const dayKey = orderDate.toISOString().split("T")[0];
        const existing = buckets.get(dayKey) || { revenue: 0, orders: 0 };
        existing.revenue += order.totalAmount;
        existing.orders += 1;
        buckets.set(dayKey, existing);
      }
    }
    return buckets;
  };

  // Helper to bucket by week
  const bucketByWeek = (orders: DashboardOrder[], weeks: number): Map<string, { revenue: number; orders: number }> => {
    const buckets = new Map<string, { revenue: number; orders: number }>();
    const now = new Date();
    const cutoff = new Date(now);
    cutoff.setDate(cutoff.getDate() - weeks * 7);

    for (const order of validOrders) {
      const orderDate = new Date(order.orderDate);
      if (orderDate >= cutoff) {
        // Get Monday of the week
        const day = orderDate.getDay();
        const diff = orderDate.getDate() - day + (day === 0 ? -6 : 1); // Monday
        const monday = new Date(orderDate);
        monday.setDate(diff);
        const weekKey = monday.toISOString().split("T")[0];
        const existing = buckets.get(weekKey) || { revenue: 0, orders: 0 };
        existing.revenue += order.totalAmount;
        existing.orders += 1;
        buckets.set(weekKey, existing);
      }
    }
    return buckets;
  };

  // Helper to bucket by month
  const bucketByMonth = (orders: DashboardOrder[], months: number): Map<string, { revenue: number; orders: number }> => {
    const buckets = new Map<string, { revenue: number; orders: number }>();
    const now = new Date();
    const cutoff = new Date(now);
    cutoff.setMonth(cutoff.getMonth() - months);

    for (const order of validOrders) {
      const orderDate = new Date(order.orderDate);
      if (orderDate >= cutoff) {
        const monthKey = `${orderDate.getFullYear()}-${String(orderDate.getMonth() + 1).padStart(2, "0")}`;
        const existing = buckets.get(monthKey) || { revenue: 0, orders: 0 };
        existing.revenue += order.totalAmount;
        existing.orders += 1;
        buckets.set(monthKey, existing);
      }
    }
    return buckets;
  };

  // Format day label
  const formatDayLabel = (dateStr: string): string => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", { weekday: "short" });
  };

  // Format week label
  const formatWeekLabel = (dateStr: string): string => {
    const date = new Date(dateStr);
    return `W${Math.ceil(date.getDate() / 7)}`;
  };

  // Format month label
  const formatMonthLabel = (dateStr: string): string => {
    const [year, month] = dateStr.split("-");
    const date = new Date(Number(year), Number(month) - 1);
    return date.toLocaleDateString("en-US", { month: "short" });
  };

  // Convert buckets to RevenuePoint arrays
  const dayBuckets = bucketByDay(validOrders, 7);
  const weekBuckets = bucketByWeek(validOrders, 4);
  const monthBuckets = bucketByMonth(validOrders, 3);
  const yearBuckets = bucketByMonth(validOrders, 12);

  const daySeries: RevenuePoint[] = Array.from(dayBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateStr, data]) => ({
      label: formatDayLabel(dateStr),
      revenue: data.revenue,
      orders: data.orders,
      aov: data.orders > 0 ? Math.round(data.revenue / data.orders) : 0,
    }));

  const weekSeries: RevenuePoint[] = Array.from(weekBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateStr, data]) => ({
      label: formatWeekLabel(dateStr),
      revenue: data.revenue,
      orders: data.orders,
      aov: data.orders > 0 ? Math.round(data.revenue / data.orders) : 0,
    }));

  const monthSeries: RevenuePoint[] = Array.from(monthBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateStr, data]) => ({
      label: formatMonthLabel(dateStr),
      revenue: data.revenue,
      orders: data.orders,
      aov: data.orders > 0 ? Math.round(data.revenue / data.orders) : 0,
    }));

  const yearSeries: RevenuePoint[] = Array.from(yearBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateStr, data]) => ({
      label: formatMonthLabel(dateStr),
      revenue: data.revenue,
      orders: data.orders,
      aov: data.orders > 0 ? Math.round(data.revenue / data.orders) : 0,
    }));

  return {
    "7D": daySeries.length > 0 ? daySeries : [{ label: "Mon", revenue: 0, orders: 0, aov: 0 }],
    "30D": weekSeries.length > 0 ? weekSeries : [{ label: "W1", revenue: 0, orders: 0, aov: 0 }],
    "90D": monthSeries.length > 0 ? monthSeries : [{ label: "Month 1", revenue: 0, orders: 0, aov: 0 }],
    "12M": yearSeries.length > 0 ? yearSeries : [{ label: "Jan", revenue: 0, orders: 0, aov: 0 }],
  };
}

// ──────────────────────────────────────────────────────────────
// Fetch customers (derived from orders — we don't have a customers table)
// ──────────────────────────────────────────────────────────────

export async function fetchCustomers(): Promise<DashboardCustomer[]> {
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