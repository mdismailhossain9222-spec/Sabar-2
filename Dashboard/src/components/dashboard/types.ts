export type NavTab = "overview" | "orders" | "products" | "customers" | "settings";

export type OrderItem = {
  productId: string;
  name: string;
  sku: string;
  size: string;
  quantity: number;
  price: number;
  image: string;
  fabric?: string;
};

export type EmirateName =
  | "Dubai"
  | "Abu Dhabi"
  | "Sharjah"
  | "Ras Al Khaimah"
  | "Ajman"
  | "Fujairah";

// Display values shown to business owner (UI)
export type OrderStatus = "Pending" | "Paid" | "Shipped" | "Delivered" | "Cancelled";

// DB raw values (lowercase, underscored)
type DbStatus = "cod_pending" | "pending_payment" | "paid" | "shipped" | "delivered" | "cancelled";

// DB raw → Display
export const DB_TO_DISPLAY: Record<string, OrderStatus> = {
  cod_pending: "Pending",
  pending_payment: "Pending",
  paid: "Paid",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

// Display → DB raw (for filters / mutations)
export const DISPLAY_TO_DB: Record<OrderStatus, DbStatus[]> = {
  Pending: ["cod_pending", "pending_payment"],
  Paid: ["paid"],
  Shipped: ["shipped"],
  Delivered: ["delivered"],
  Cancelled: ["cancelled"],
};

export function mapStatus(raw: string | undefined | null): OrderStatus {
  if (!raw) return "Pending";
  return DB_TO_DISPLAY[String(raw).toLowerCase()] ?? "Pending";
}

export type StockStatus = "In Stock" | "Low Stock" | "Sold Out";

export interface DashboardProduct {
  id: number;
  sku: string;
  name: string;
  collection: string;
  category: string;
  price: number;
  stock: number;
  stockStatus: StockStatus;
  image: string;
  fabric: string;
  sizes: string[];
  description: string;
  featured: boolean;
}

export interface DashboardOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  emirate: EmirateName;
  totalAmount: number;
  status: OrderStatus;
  paymentMethod: string;
  courierService: string;
  notes: string;
  items: OrderItem[];
  orderDate: string;
}

export interface DashboardCustomer {
  id: number;
  name: string;
  email: string;
  phone: string;
  emirate: string;
  address: string;
  vipTier: "VIP" | "Gold Tier" | "Standard";
  totalSpent: number;
  ordersCount: number;
  preferredSize: string;
  notes: string;
}

export interface AtelierSettingsData {
  id?: number;
  maisonName: string;
  creativeDirector: string;
  atelierLocation: string;
  conciergeEmail: string;
  conciergePhone: string;
  currency: string;
  complimentaryChauffeurThreshold: number;
  lowStockThreshold: number;
  vipAutoUpgradeThreshold: number;
  enableWhatsAppConcierge: boolean;
  enableBespokeMeasurements: boolean;
}

export interface RevenuePoint {
  label: string;
  revenue: number;
  orders: number;
  aov: number;
}

export interface EmirateDistributionItem {
  emirate: string;
  orders: number;
  revenue: number;
  share: number;
  color: string;
}