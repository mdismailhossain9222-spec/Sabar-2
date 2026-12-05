import { useEffect, Suspense, lazy, useState } from "react";
import { useNavigate } from "react-router-dom";
import Home from "./pages/Home";
import Shipping from "./pages/Shipping";
import { Routes, Route } from "react-router-dom";
import { CartProvider } from "@/contexts/CartContext";
import { useCart } from "@/contexts/CartContext";
import ScrollToTop from "@/components/ScrollToTop";
import LoadingScreen from "@/components/LoadingScreen";

// Lazy load heavy components
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const ReceiptPage = lazy(() => import("./pages/ReceiptPage"));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage"));
const Privacy = lazy(() => import("./pages/Privacy"));
const ReturnPolicy = lazy(() => import("./pages/ReturnPolicy"));
const MockPaymentPage = lazy(() => import("./pages/MockPaymentPage"));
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

// TypeScript fix for VITE_DASHBOARD_URL
declare global {
  interface ImportMetaEnv {
    readonly VITE_DASHBOARD_URL?: string;
  }
}

function CartDrawerWrapper() {
  const { currency, changeQuantity, removeFromCart, isCartOpen, closeCart } = useCart();
  const navigate = useNavigate();

  const proceedToCheckout = () => {
    closeCart();
    navigate("/checkout");
  };

  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#4A0E17]"><div className="flex items-center gap-3 text-[#E87272]"><svg className="animate-spin h-8 w-8" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg><span>Loading cart...</span></div></div>}>
      <LazyCartDrawer
        open={isCartOpen}
        onClose={closeCart}
        currency={currency}
        onQuantityChange={changeQuantity}
        onRemove={removeFromCart}
        onCheckout={proceedToCheckout}
      />
    </Suspense>
  );
}

function AppContent() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#4A0E17]"><div className="flex items-center gap-3 text-[#E87272]"><svg className="animate-spin h-8 w-8" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg><span>Loading...</span></div></div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/admin" element={<AdminRedirect />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="/shipping" element={<Shipping />} />
          <Route path="/collection" element={<Home />} />
          <Route path="/privacy" element={<Suspense fallback={null}><Privacy /></Suspense>} />
          <Route path="/returns" element={<Suspense fallback={null}><ReturnPolicy /></Suspense>} />
          <Route
            path="/checkout"
            element={
              <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#4A0E17]"><div className="flex items-center gap-3 text-[#E87272]"><svg className="animate-spin h-8 w-8" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg><span>Loading checkout...</span></div></div>}>
                <CheckoutPage />
              </Suspense>
            }
          />
          <Route
            path="/payment/mock"
            element={
              <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#4A0E17]"><div className="flex items-center gap-3 text-[#E87272]"><svg className="animate-spin h-8 w-8" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg><span>Loading payment...</span></div></div>}>
                <MockPaymentPage />
              </Suspense>
            }
          />
          <Route
            path="/receipt"
            element={
              <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#4A0E17]"><div className="flex items-center gap-3 text-[#E87272]"><svg className="animate-spin h-8 w-8" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg><span>Loading receipt...</span></div></div>}>
                <ReceiptPage />
              </Suspense>
            }
          />
        </Routes>
        <CartDrawerWrapper />
      </Suspense>
    </>
  );
}

export default function App() {
  const [loadingDone, setLoadingDone] = useState(false);

  return (
    <CartProvider>
      {!loadingDone ? (
        <LoadingScreen onComplete={() => setLoadingDone(true)} />
      ) : (
        <AppContent />
      )}
    </CartProvider>
  );
}
