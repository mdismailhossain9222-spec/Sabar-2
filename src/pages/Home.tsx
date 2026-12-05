import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  memo,
} from "react";
import { PolicyModal } from "@/components/PolicyModal";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { Reveal } from "@/components/Reveal";
import { SplitText } from "@/components/SplitText";
import { FlamingoMark, Wordmark } from "@/components/Brand";
import {
  ArrowUpRight,
  CloseIcon,
  DaisyIcon,
  LeafIcon,
  MailIcon,
  MapPinIcon,
  SearchIcon,
  SparkleIcon,
  TruckIcon,
  WhatsAppLogo,
} from "@/components/Icons";
import { useCart } from "@/contexts/CartContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  PRODUCTS,
  formatMoney,
  type CurrencyCode,
  type Product,
} from "@/data/shop";
type ToastMessage = { id: number; message: string; action?: "bag" };
const NAV_LINKS = [
  { label: "HOME", href: "/" },
  { label: "THE PREMIERE", href: "#collection" },
];
const PRESS = ["Harper's Bazaar", "MOJEH", "Emirates Woman"];
// Memoized Product Card for performance optimization
interface ProductCardProps {
  product: Product;
  productIndex: number;
  currency: CurrencyCode;
  onOpenProduct: (product: Product) => void;
}
const ProductCard = memo(function ProductCard({
  product,
  productIndex,
  currency,
  onOpenProduct,
}: ProductCardProps) {
  return (
    <Reveal key={product.id} delay={productIndex * 90} className="h-full">
      <article
        className="group flex h-full flex-col rounded-2xl overflow-hidden transition-transform duration-300 hover:-translate-y-3 hover:scale-[1.02] hover:shadow-[0_20px_40px_rgba(232,114,114,0.2)]"
        onMouseEnter={() => {
          // Preload the product's PDP main image on hover
          const link = document.createElement("link");
          link.rel = "preload";
          link.as = "image";
          link.href = product.image;
          document.head.appendChild(link);
        }}
        onClick={() => onOpenProduct(product)}
      >
        <div className="relative aspect-[3/4] overflow-hidden rounded-t-2xl">
          {/* Red background wrapper for first image (except Eclat) */}
          {product.id !== 'eclat' && (
            <div aria-hidden="true" className="absolute inset-0 bg-[#E87272] z-0" />
          )}
          <img
            src={product.image}
            alt={product.imageAlt}
            loading={productIndex < 4 ? "eager" : "lazy"}
            fetchPriority={productIndex < 4 ? "high" : "auto"}
            decoding="async"
            width={product.imageWidth}
            height={product.imageHeight}
            className="h-full w-full object-cover group-hover:scale-[1.055] relative z-10"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-t from-darkText/35 via-transparent to-transparent opacity-70 transition-opacity duration-500 group-hover:opacity-100"
          />
        </div>
        <div className="flex flex-1 flex-col px-2 pb-1 pt-4">
          <SplitText
            as="h3"
            text={product.name}
            delay={220}
            stagger={45}
            className="mt-2 font-serif text-[1.35rem] italic leading-tight text-[#FAF5EF] sm:text-[1.45rem]"
          />
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <p
              key={`${product.id}-${currency}`}
              className="animate-fade-in text-[12px] font-bold tracking-[0.02em] text-[#FAF5EF]/80"
            >
              AED {formatMoney(product.price, "AED").replace("AED ", "")}
            </p>
          </div>
          <div className="mt-auto pt-6">
            <button
              type="button"
              className="group inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 min-h-[56px] text-sm font-bold tracking-wide text-black shadow-[0_0_20px_rgba(255,255,255,0.6)] transition-all duration-300 hover:scale-105 hover:shadow-[0_0_35px_rgba(255,255,255,0.9)] w-full"
            >
              Order Now
              <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    </Reveal>
  );
});
export default function Home() {
  const {
    cartSubtotalAed,
    currency,
    cartCount,
    openCart,
    closeCart,
    isCartOpen,
  } = useCart();
  const [preloaderVisible, setPreloaderVisible] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [returnPolicyOpen, setReturnPolicyOpen] = useState(false);
  const [shippingPolicyOpen, setShippingPolicyOpen] = useState(false);
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const navReady = !preloaderVisible;
  const openReturnPolicy = useCallback(() => setReturnPolicyOpen(true), []);
  const openShippingPolicy = useCallback(() => setShippingPolicyOpen(true), []);
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 24);
      if (window.scrollY > 12) setPreloaderVisible(false);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    const introTimer = window.setTimeout(() => setPreloaderVisible(false), 700);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.clearTimeout(introTimer);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const dismissTimer = window.setTimeout(() => setToast(null), 2500);
    return () => window.clearTimeout(dismissTimer);
  }, [toast]);
  useEffect(() => {
    if (!isCartOpen && !menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isCartOpen, menuOpen]);
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeCart();
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeCart]);
  // Preload first 4 product images for faster collection rendering
  useEffect(() => {
    PRODUCTS.slice(0, 4).forEach((product) => {
      const link = document.createElement("link");
      link.rel = "preload";
      link.as = "image";
      link.href = product.image;
      document.head.appendChild(link);
      return () => {
        // Cleanup on unmount
        const existingLink = document.querySelector(`link[href="${product.image}"]`);
        if (existingLink) existingLink.remove();
      };
    });
  }, []);
  // Hero video autoplay hardening (single video)
  useEffect(() => {
    const v = heroVideoRef.current;
    if (!v) return;
    const enforceAttrs = (v: HTMLVideoElement) => {
      if (!v) return;
      v.setAttribute("muted", "");
      v.muted = true;
      v.setAttribute("playsinline", "");
      v.setAttribute("webkit-playsinline", "true");
      v.setAttribute("autoplay", "");
      v.setAttribute("preload", "auto");
      v.removeAttribute("controls");
    };
    const tryPlay = () => {
      if (v?.paused) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
    };
    // Enforce attributes immediately (JSX alone is not enough on iOS)
    enforceAttrs(v);
    // initial play
    tryPlay();
    // wire native events
    const bind = (v: HTMLVideoElement) => {
      if (!v) return;
      v.addEventListener("loadeddata", tryPlay);
      v.addEventListener("canplay", tryPlay);
      v.addEventListener("canplaythrough", tryPlay);
    };
    bind(v);
    // iOS fallback: once page is visible again, try play
    const onVis = () => { if (!document.hidden) tryPlay(); };
    document.addEventListener("visibilitychange", onVis);
    // Fallback: any first user gesture anywhere
    const onFirstGesture = () => { tryPlay(); };
    document.addEventListener("touchstart", onFirstGesture, { once: true, passive: true });
    document.addEventListener("click", onFirstGesture, { once: true });
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      document.removeEventListener("touchstart", onFirstGesture);
      document.removeEventListener("click", onFirstGesture);
      v.removeEventListener("loadeddata", tryPlay);
      v.removeEventListener("canplay", tryPlay);
      v.removeEventListener("canplaythrough", tryPlay);
    };
  }, []);
  const filteredProducts = useMemo(
    () =>
      PRODUCTS.filter((product) => {
        const matchesCategory =
          activeCategory === "All" || product.category === activeCategory;
        if (!matchesCategory) return false;
        return true;
      }),
    [activeCategory]
  );
  const hasActiveFilters = activeCategory !== "All";
  const navigate = useNavigate();
  const openProduct = (product: Product) => {
    navigate(`/product/${product.id}`);
  };
  // Scroll to collection when returning from product detail OR when navigate with scrollToCollection state
  const location = useLocation();
  useEffect(() => {
    if (typeof window !== "undefined") {
      const state = (window.history.state as { scrollToCollection?: boolean; scrollTo?: "collection" | "contact" } | null);
      const targetId = state?.scrollToCollection ? "collection" : state?.scrollTo;
      if (targetId) {
        const element = document.getElementById(targetId);
        if (element) {
          element.scrollIntoView({ behavior: "smooth" });
        }
        // Clear the state so it doesn't trigger again
        window.history.replaceState({ ...state, scrollToCollection: false, scrollTo: undefined }, "");
      }
    }
  }, [location]);
  return (
    <div id="home" className="relative min-h-screen overflow-x-hidden bg-[#4A0E17] text-[#FAF5EF]">
      <Link
        to="/"
        className="sr-only z-[130] rounded-full bg-[#FAF5EF] px-5 py-3 text-xs font-bold text-[#FAF5EF] focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </Link>
      {/* PRELOADER "" LoadingScreen at App level handles this, this is a fallback */}
      <div
        role="status"
        aria-live="polite"
        aria-hidden={!preloaderVisible}
        aria-label="Welcome to Sabr by Simran"
        className={`fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden bg-[#4A0E17] transition-opacity duration-500 ease-out ${
          preloaderVisible ? "opacity-100" : "pointer-events-none invisible opacity-0"
        }`}
      >
        <div className="relative z-10 flex flex-col items-center text-center">
          {/* Logo handled by LoadingScreen */}
          <span className="mt-8 flex h-1.5 w-32 overflow-hidden rounded-full bg-[#4A0E17]/15">
            <span className="block h-full w-1/2 animate-pulse rounded-full bg-[#4A0E17]" />
          </span>
          <p className="mt-4 text-[9px] font-semibold uppercase tracking-[0.3em] text-[#FAF5EF]/50">
            A new era of elegance
          </p>
        </div>
        <p className="absolute bottom-7 left-0 right-0 text-center text-[8px] font-semibold uppercase tracking-[0.34em] text-[#FAF5EF]/45">
          Dubai · United Arab Emirates
        </p>
      </div>
      {/* FLOATING NAVBAR "" use shared component */}
      <Navbar cartCount={cartCount} onOpenCart={openCart} />
      <main id="main-content">
        {/* HERO "" full-bleed landscape campaign film with single video */}
        <section
          aria-labelledby="hero-heading"
          className="relative min-h-screen overflow-hidden bg-[#4A0E17]"
        >
          {/* KEEP the existing nav exactly as-is, absolute/fixed at top */}
          <div className="absolute inset-0">
            {/* SINGLE VIDEO ELEMENT "" loops forever, matches F2 spec exactly */}
            <video
              ref={heroVideoRef}
              src="/videos/3-browser.mp4"
              poster="/videos/3-poster.jpg"
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              disablePictureInPicture
              disableRemotePlayback
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
          </div>
          <div className="relative z-10 flex min-h-screen flex-col items-center justify-start sm:justify-center px-6 pb-20 pt-28 text-center">
            <div className="w-full max-w-2xl space-y-8 sm:space-y-10">
              <Reveal delay={100} variant="fade" start={navReady} className="mt-2 sm:mt-4">
                <h1
                  id="hero-heading"
                  aria-label="Built with Sabr, the premiere"
                  className="editorial-heading flex flex-col items-center justify-center text-center gap-y-5 text-[#FAF5EF] drop-shadow-[0_4px_26px_rgba(74,14,23,0.15)]"
                >
                  <span aria-hidden="true" className="whitespace-nowrap">
                    <SplitText text="Built with" delay={160} stagger={90} className="text-[clamp(1.2rem,3vw,2.5rem)] italic font-serif text-[#FAF5EF]" />
                  </span>
                  <span aria-hidden="true" className="whitespace-nowrap">
                    <SplitText
                      text="Sabr"
                      accent=""
                      accentClassName="text-[#FAF5EF]"
                      delay={280}
                      stagger={90}
                      className="text-[clamp(4rem,12vw,10rem)] font-serif tracking-tight"
                    />
                  </span>
                </h1>
              </Reveal>
              <Reveal delay={380} variant="fade" start={navReady}>
                <div className="mt-6 sm:mt-8 flex flex-col items-center justify-center gap-4 sm:gap-6">
                  <button
                    type="button"
                    onClick={() => {
                      window.history.pushState({ scrollToCollection: true }, "", "/");
                      window.dispatchEvent(new PopStateEvent("popstate"));
                    }}
                    aria-label="Explore the Sabr by Simran Premiere collection"
                    className="liquid-btn-wrapper group inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 text-[9px] font-bold uppercase tracking-[0.18em] text-[#FAF5EF] transition-transform duration-300 hover:scale-105 active:scale-95 sm:w-auto"
                  >
                    <span className="link-underline">The Premiere</span>
                    <span
                      aria-hidden="true"
                      className="transition-transform duration-300 group-hover:translate-x-1"
                    >
                      &#8594;
                    </span>
                  </button>
                </div>
              </Reveal>
            </div>
          </div>
          {/* KEEP all absolutely-positioned side labels exactly as-is:
              "SABR BY SIMRAN" (left), "DUBAI - UAE" (right), and the bottom footer strip. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-5 top-20 z-20 flex items-center justify-between gap-4 border-t border-[#4A0E17]/20 pt-3 sm:inset-x-8 sm:top-24 lg:inset-x-12"
          >
            <p className="text-[7px] font-bold uppercase tracking-[0.3em] text-[#FAF5EF]/75 sm:text-[8px]">
              Dubai · UAE
            </p>
          </div>
          <Link
            to="/collection"
            aria-label="Scroll down to discover the collection"
            className="group absolute bottom-10 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-3 text-[7px] font-bold uppercase tracking-[0.26em] text-[#FAF5EF]/65 transition-colors duration-300 hover:text-[#FAF5EF] sm:bottom-12 sm:text-[8px]"
          >
            SCROLL TO DISCOVER
            <span className="flex h-10 w-px justify-center overflow-hidden bg-[#FAF5EF]/10">
              <span className="block h-1/2 w-full animate-float bg-[#FAF5EF]/10" />
            </span>
          </Link>
        </section>
        {/* THE COLLECTION */}
        <section
          id="collection"
          aria-labelledby="collection-heading"
          className="relative scroll-mt-[140px] overflow-hidden bg-[#4A0E17] py-20 sm:py-24 lg:py-28"
        >
          <div className="relative mx-auto max-w-[1340px] px-5 sm:px-8 lg:px-10">
            <Reveal variant="fade" className="flex flex-col items-center text-center" threshold={0.25}>
              <SplitText
                as="h2"
                id="collection-heading"
                text="The Premiere"
                delay={80}
                stagger={110}
                className="editorial-heading mt-5 text-[clamp(3rem,6.4vw,5.5rem)] leading-[0.95] text-[#FAF5EF]"
              />
            </Reveal>
            <Reveal delay={140} variant="fade" className="mt-10">
              <div className="flex items-center justify-between gap-3 px-3 sm:px-2">
                <p
                  className="text-[8px] font-bold uppercase tracking-[0.15em] text-[#FAF5EF]/50"
                  aria-live="polite"
                >
                  {filteredProducts.length}{" "}
                  {filteredProducts.length === 1 ? "piece" : "pieces"}
                  {hasActiveFilters ? " found" : " available"}
                </p>
                <span className="hidden h-7 w-px bg-[#4A0E17]/15 sm:block" aria-hidden="true" />
              </div>
            </Reveal>
            {filteredProducts?.length > 0 ? (
              <div className="mt-10 grid grid-cols-1 gap-6 sm:mt-12 sm:grid-cols-2 sm:gap-8 xl:grid-cols-4">
                {filteredProducts.map((product) => {
                  const productIndex = filteredProducts.indexOf(product);
                  return (
                    <ProductCard
                      key={product.id}
                      product={product}
                      productIndex={productIndex}
                      currency={currency}
                      onOpenProduct={openProduct}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="animate-fade-up liquid-glass-light mt-10 rounded-[1.8rem] px-6 py-12 text-center sm:px-10">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#4A0E17]/30 bg-[#FAF5EF]/10 text-[#FAF5EF]">
                  <SearchIcon className="h-6 w-6" />
                </span>
                <p className="eyebrow mt-4 text-[#FAF5EF]/45">No pieces found</p>
                <h3 className="editorial-heading mt-2 text-[2rem] leading-tight text-[#FAF5EF]">
                  Try a different search.
                </h3>
                <p className="mx-auto mt-2 max-w-sm text-[11px] leading-[1.75] text-[#FAF5EF]/55">
                  We couldn"t find a match for "{searchQuery || activeCategory}". Explore the full
                  edit, or search by a fabric or silhouette.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setActiveCategory("All");
                  }}
                  className="liquid-btn-wrapper mt-5 px-6 py-3.5 transition-transform duration-300 hover:scale-105 hover:bg-[#F09DBB] hover:text-[#FAF5EF] active:scale-95"
                  aria-label="Show all pieces in the collection"
                >
                  View all pieces
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <Reveal
              delay={120}
              variant="fade"
              className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-[#4A0E17]/15 pt-6 sm:flex-row"
            >
              <a
                href="mailto:sabrbysimran@gmail.com?subject=Private%20appointment"
                aria-label="Request a private appointment with the Sabar atelier"
                className="group inline-flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.18em] text-[#FAF5EF]/70 hover:text-[#FAF5EF]"
              >
                <span className="link-underline">Request a private appointment</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-colors duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
            </Reveal>
          </div>
        </section>
      </main>

      {/* Shared footer */}
      <div id="contact">
        <Footer currency={currency} onOpenReturnPolicy={openReturnPolicy} onOpenShippingPolicy={openShippingPolicy} />
      </div>
      {/* FLOATING WHATSAPP CONCIERGE */}
      {navReady && (
        <a
          href="https://wa.me/971555204436"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="WhatsApp +971 55 520 4436"
          title="WhatsApp +971 55 520 4436"
          className="group fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2"
        >
          <span className="pointer-events-none absolute right-full mr-3 flex translate-x-2 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#4A0E17]/30 bg-[#FAF5EF]/10 px-3.5 py-2 text-[9px] font-bold uppercase tracking-[0.13em] text-[#FAF5EF] opacity-0 shadow-liquid backdrop-blur-xl transition-colors duration-300 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
            <span className="h-1.5 w-1.5 rounded-full bg-[#25D366]" aria-hidden="true" />
            Chat with us
          </span>
          <span className="relative flex h-14 w-14 animate-bounce items-center justify-center rounded-full bg-[#25D366]/85 text-[#FAF5EF] shadow-[0_14px_38px_-10px_rgba(37,211,102,0.8)] backdrop-blur-xl transition-colors duration-300 [animation-duration:3s] group-hover:scale-105 group-hover:animate-none group-hover:bg-[#25D366] group-focus-visible:scale-105 group-focus-visible:animate-none group-active:scale-95 motion-reduce:animate-none">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 animate-ping rounded-full bg-[#25D366]/35 [animation-duration:3s] group-hover:animate-none motion-reduce:animate-none"
            />
            <WhatsAppLogo className="relative h-7 w-7" />
          </span>
        </a>
      )}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-[5.75rem] left-1/2 z-[80] flex w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 items-center gap-3 rounded-[1.35rem] border border-[#4A0E17]/20 bg-[#4A0E17]/95 px-4 py-3 shadow-[0_18px_50px_-18px_rgba(74,59,66,0.5)] backdrop-blur-xl sm:bottom-6 sm:left-auto sm:right-24 sm:w-auto sm:translate-x-0"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#9EB79B]/70 text-[#FAF5EF]">
            <SparkleIcon className="h-4 w-4" />
          </span>
          <p className="min-w-0 flex-1 text-[10px] font-medium leading-snug text-[#FAF5EF]/75">
            {toast.message}
          </p>
          {toast.action === "bag" && (
            <button
              type="button"
              onClick={() => {
                setToast(null);
                openCart();
              }}
              aria-label="View your shopping bag"
              className="shrink-0 text-[8px] font-bold uppercase tracking-[0.14em] text-[#FAF5EF] transition hover:text-[#FAF5EF]/60"
            >
              View edit
            </button>
          )}
          <button

            type="button"
            onClick={() => setToast(null)}
            className="shrink-0 text-[#FAF5EF]/35 transition hover:text-[#FAF5EF]/75"
          >
            <CloseIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <span className="sr-only" aria-live="polite">
        {cartCount > 0
          ? `${cartCount} item${cartCount === 1 ? "" : "s"} in your edit, subtotal ${formatMoney(
              cartSubtotalAed,
              currency
            )}.`
          : "Your shopping bag is empty."}
      </span>
      <PolicyModal
        isOpen={returnPolicyOpen}
        onClose={() => setReturnPolicyOpen(false)}
        title="Return & Exchange Policy"
      >
        <p>Return & Exchange Policy placeholder text. Our pieces are made in small batches and we want you to love your purchase. If you need to return or exchange, please contact us within 14 days of delivery.</p>
        <p>Items must be unworn, unwashed, and with all original tags attached. Custom or made-to-order items are final sale.</p>
      </PolicyModal>
      <PolicyModal
        isOpen={shippingPolicyOpen}
        onClose={() => setShippingPolicyOpen(false)}
        title="Shipping Policy"
      >
        <p>Shipping Policy placeholder text. We offer complimentary delivery across the UAE within 3-5 business days.</p>
        <p>Orders placed before 2 PM are dispatched same day. For international shipping, please contact our atelier.</p>
      </PolicyModal>
    </div>
  );
}
