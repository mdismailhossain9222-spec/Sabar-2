import { useEffect, Suspense, lazy } from "react";
import { useNavigate } from "react-router-dom";
import Home from "./pages/Home";
import ProductDetail from "./pages/ProductDetail";
import { Routes, Route } from "react-router-dom";
import { CartProvider } from "@/contexts/CartContext";
import { useCart } from "@/contexts/CartContext";
import { useState } from "react";

// Lazy load heavy components
const CheckoutPage = lazy(() => import("./pages/CheckoutPage"));
const LazyCartDrawer = lazy(async () => {
  const mod = await import("@/components/CartDrawer");
  return { default: mod.CartDrawer };
});

/**
 * /admin route — redirects to the Admin Dashboard URL.
 * In dev: http://localhost:3000
 * In prod: VITE_DASHBOARD_URL env var (set via Cloudflare Worker env or .env)
 */
function AdminRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    const dashboardUrl =
      (import.meta.env.VITE_DASHBOARD_URL as string) ||
      `${window.location.origin}/admin`;
    window.location.href = dashboardUrl;
  }, [navigate]);

  return null;
}

function CartDrawerWrapper() {
  const { currency, changeQuantity, removeFromCart } = useCart();
  const [cartOpen, setCartOpen] = useState(false);
  const navigate = useNavigate();

  const closeCart = () => setCartOpen(false);
  const proceedToCheckout = () => {
    setCartOpen(false);
    navigate("/checkout");
  };

  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#4A0E17]"><div className="flex items-center gap-3 text-[#E87272]"><svg className="animate-spin h-8 w-8" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg><span>Loading cart...</span></div></div>}>
      <LazyCartDrawer
        open={cartOpen}
        onClose={closeCart}
        currency={currency}
        onQuantityChange={changeQuantity}
        onRemove={removeFromCart}
        onCheckout={proceedToCheckout}
      />
    </Suspense>
  );
}

export default function App() {
  return (
    <CartProvider>
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#4A0E17]"><div className="flex items-center gap-3 text-[#E87272]"><svg className="animate-spin h-8 w-8" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg><span>Loading...</span></div></div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/admin" element={<AdminRedirect />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route
            path="/checkout"
            element={
              <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#4A0E17]"><div className="flex items-center gap-3 text-[#E87272]"><svg className="animate-spin h-8 w-8" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg><span>Loading checkout...</span></div></div>}>
                <CheckoutPage />
              </Suspense>
            }
          />
        </Routes>
        <CartDrawerWrapper />
      </Suspense>
    </CartProvider>
  );
}
