/**
 * Order placement service — now calls Worker API endpoint.
 * NO direct Supabase client usage from the browser.
 * This is a temporary wrapper; Phase 3 will update callers to use the new response shape.
 */

export type OrderResult =
  | { ok: true; reference: string; order_id?: string; token?: string; redirect_url?: string }
  | { ok: false; error: string };

export type PlaceOrderInput = {
  fullName: string;
  phone: string;
  address: string;
  emirate: string;
  paymentMethod: string;
  currency: string;
  totalAed: number;
  items: Array<{ productId: string; name: string; quantity: number; size: string }>;
};

/**
 * Place an order via the Worker API (/api/create-payment).
 * Maps the old PlaceOrderInput to the new API shape.
 */
export async function placeOrder(input: PlaceOrderInput): Promise<OrderResult> {
  // Generate an idempotency key from the order details
  const idempotencyKey = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  // Map paymentMethod to new API method values
  const methodMap: Record<string, "card" | "applepay" | "googlepay" | "cod"> = {
    card: "card",
    apple: "applepay",
    google: "googlepay",
    cod: "cod",
  };
  const method = methodMap[input.paymentMethod] || "card";

  try {
    const response = await fetch("/api/create-payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        method,
        customer: {
          name: input.fullName,
          phone: input.phone,
          address: input.address,
          emirate: input.emirate,
        },
        cart: input.items.map(item => ({
          productId: item.productId,
          name: item.name,
          size: item.size,
          quantity: item.quantity,
          price: item.price,
        })),
        idempotencyKey,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({ error: "Unknown error" }));
      return { ok: false, error: err.error || `Server error: ${response.status}` };
    }

    const data = await response.json();
    return {
      ok: true,
      reference: data.reference || data.order_id,
      order_id: data.order_id,
      token: data.token,
      redirect_url: data.redirect_url || data.url,
    };
  } catch (error) {
    console.error("[Order] API call failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "Network error" };
  }
}

/**
 * Legacy function kept for compatibility — calls the new placeOrder above.
 * @deprecated Use placeOrder() instead
 */
export async function placeOrderViaSupabase(input: PlaceOrderInput): Promise<OrderResult> {
  console.warn("[Order] placeOrderViaSupabase is deprecated, using Worker API");
  return placeOrder(input);
}