import { NextResponse } from "next/server";
import { fetchOrders, fetchProducts, fetchCustomers, computeRevenueChartData } from "@/lib/supabase-data-server";
import {
  INITIAL_PRODUCTS,
  EMIRATE_DISTRIBUTION_BASE,
} from "@/lib/seed-data";
import { updateOrderStatus } from "@/lib/supabase-data-server";
import { requireSession } from "@/lib/require-session";

export async function GET(request: Request) {
  // Verify session
  const authError = await requireSession();
  if (authError) return authError;

  try {
    const [products, orders, customers] = await Promise.all([
      fetchProducts(),
      fetchOrders(),
      fetchCustomers(),
    ]);

    const revenueChartData = computeRevenueChartData(orders);

    return NextResponse.json({
      products,
      orders,
      customers,
      settings: {
        id: 1,
        maisonName: "Sabr By Simran",
        creativeDirector: "Simran Kaur",
        atelierLocation: "Villa 14, Al Wasl Road, Jumeirah 1, Dubai, UAE",
        conciergeEmail: "sabrbysimran@gmail.com",
        conciergePhone: "+971 4 589 2400",
        currency: "AED",
        complimentaryChauffeurThreshold: 3000,
        lowStockThreshold: 5,
        vipAutoUpgradeThreshold: 15000,
        enableWhatsAppConcierge: true,
        enableBespokeMeasurements: true,
      },
      revenueChartData,
      emirateBase: EMIRATE_DISTRIBUTION_BASE,
    });
  } catch (error) {
    console.error("Error in GET /api/dashboard:", error);
    // Fallback with empty revenue data instead of hardcoded fake data
    const emptyRevenueData = {
      "7D": [{ label: "Mon", revenue: 0, orders: 0, aov: 0 }],
      "30D": [{ label: "W1", revenue: 0, orders: 0, aov: 0 }],
      "90D": [{ label: "Month 1", revenue: 0, orders: 0, aov: 0 }],
      "12M": [{ label: "Jan", revenue: 0, orders: 0, aov: 0 }],
    };
    return NextResponse.json({
      products: INITIAL_PRODUCTS,
      orders: [],
      customers: [],
      settings: {
        id: 1,
        maisonName: "Sabr By Simran",
        creativeDirector: "Simran Kaur",
        atelierLocation: "Villa 14, Al Wasl Road, Jumeirah 1, Dubai, UAE",
        conciergeEmail: "sabrbysimran@gmail.com",
        conciergePhone: "+971 4 589 2400",
        currency: "AED",
        complimentaryChauffeurThreshold: 3000,
        lowStockThreshold: 5,
        vipAutoUpgradeThreshold: 15000,
        enableWhatsAppConcierge: true,
        enableBespokeMeasurements: true,
      },
      revenueChartData: emptyRevenueData,
      emirateBase: EMIRATE_DISTRIBUTION_BASE,
    }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  // Verify session
  const authError = await requireSession();
  if (authError) return authError;

  try {
    const body = await req.json();
    const { id, status, notes, courierService } = body;

    if (!id) {
      return NextResponse.json({ error: "Order ID is required" }, { status: 400 });
    }

    const result = await updateOrderStatus(id, { status, notes, courierService });

    if (!result.ok) {
      return NextResponse.json({ error: result.error || "Failed to update order" }, { status: 500 });
    }

    const updatedOrder = (await fetchOrders()).find((o) => o.id === id);
    return NextResponse.json({ order: updatedOrder });
  } catch (error) {
    console.error("Error in PATCH /api/dashboard:", error);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}