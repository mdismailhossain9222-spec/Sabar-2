import {
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { FlamingoMark, Wordmark } from "@/components/Brand";
import {
  ArrowUpRight,
  CheckIcon,
  ChevronLeft,
  DaisyIcon,
  LeafIcon,
  LockIcon,
  MailIcon,
  MapPinIcon,
  MinusIcon,
  PlusIcon,
  ShieldIcon,
  SparkleIcon,
  TruckIcon,
} from "@/components/Icons";
import { formatMoney, type CurrencyCode } from "@/data/shop";
import { Reveal } from "@/components/Reveal";
import { useCart } from "@/contexts/CartContext";
import { CustomSelect } from "@/components/Select";
import { placeOrder as placeOrderApi } from "@/lib/orders";
import { PolicyModal } from "@/components/PolicyModal";

const STRIPE_KEY_PRESENT = Boolean(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);

type PaymentMethod = "apple" | "google" | "card" | "cod";
type ToastMessage = { id: number; message: string; action?: "bag" };

type PaymentOption = {
  id: PaymentMethod;
  label: string;
  detail: string;
  icon: React.ReactNode;
};

type CustomerDetails = {
  fullName: string;
  phone: string;
  address: string;
  emirate: string;
};

type CheckoutErrors = Partial<Record<keyof CustomerDetails | "payment", string>>;

const EMIRATES = [
  "Dubai",
  "Abu Dhabi",
  "Sharjah",
  "Ajman",
  "Ras Al Khaimah",
  "Fujairah",
  "Umm Al Quwain",
];

const PAYMENT_OPTIONS: PaymentOption[] = [
  {
    id: "apple",
    label: "Apple Pay",
    detail: "Instant · Face ID",
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 384 512" fill="currentColor" aria-hidden="true">
        <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
      </svg>
    ),
  },
  {
    id: "google",
    label: "Google Pay",
    detail: "Instant · Wallet",
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.4Z" />
        <path fill="#34A853" d="M12 22c2.7 0 4.9-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1a6 6 0 0 1-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z" />
        <path fill="#FBBC05" d="M6.4 14a6 6 0 0 1 0-4V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z" />
        <path fill="#EA4335" d="M12 6a5.4 5.4 0 0 1 3.8 1.5l2.9-2.9A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.9 5.4L6.4 10A6 6 0 0 1 12 6Z" />
      </svg>
    ),
  },
  {
    id: "card",
    label: "Visa / Mastercard",
    detail: "Credit & debit",
    icon: (
      <svg className="h-5 w-8" viewBox="0 0 160 100" fill="none" aria-hidden="true">
        {/* Visa logo */}
        <text x="0" y="65" fontFamily="sans-serif" fontSize="32" fontWeight="bold" fill="#1A1F71" letterSpacing="-1">VISA</text>
        {/* Mastercard logo */}
        <g transform="translate(70, 40)">
          <circle cx="20" cy="20" r="20" fill="#EB001B" />
          <circle cx="40" cy="20" r="20" fill="#F79E1B" />
          <circle cx="20" cy="20" r="20" fill="#F79E1B" style={{ mixBlendMode: "multiply" }} />
          <circle cx="40" cy="20" r="20" fill="#EB001B" style={{ mixBlendMode: "multiply" }} />
        </g>
      </svg>
    ),
  },
  {
    id: "cod",
    label: "Cash on Delivery",
    detail: "Available in UAE",
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="6.5" width="10.5" height="10" rx="1" />
        <path d="M13.5 10h4l3 3v3.5h-7" />
        <circle cx="7" cy="17.8" r="1.8" />
        <circle cx="17" cy="17.8" r="1.8" />
      </svg>
    ),
  },
];

/** Premium input styling ·” softer glass, more refined */
const CHECKOUT_INPUT_CLASSES = (hasError = false) =>
  `w-full rounded-xl border bg-white/3 px-5 py-4 text-sm text-[#FAF5EF] transition-all duration-300 placeholder:text-[#FAF5EF]/35 focus:outline-none focus:ring-2 focus:ring-[#E87272] focus:border-[#E87272] focus:bg-white/5 ${
    hasError
      ? "border-[#E87272] ring-1 ring-[#E87272]/20 bg-white/6"
      : "border-[#FAF5EF]/15 hover:border-[#FAF5EF]/25 hover:bg-white/5"
  }`;

export default function CheckoutPage() {
  const {
    cartItems,
    currency,
    cartSubtotalAed,
    cartCount,
    clearCart,
    setCurrency,
    changeQuantity,
    removeFromCart,
    hydrated,
    openCart,
  } = useCart();
  const navigate = useNavigate();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>("apple");
  const [navigating, setNavigating] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [customer, setCustomer] = useState<CustomerDetails>({
    fullName: "",
    phone: "",
    address: "",
    emirate: "Dubai",
  });
  const [checkoutErrors, setCheckoutErrors] = useState<CheckoutErrors>({});

  const checkoutSubtotalAed = cartSubtotalAed;
  const checkoutTotalLabel = formatMoney(checkoutSubtotalAed, currency);
  const checkoutPieceCount = cartCount;

  const notify = (message: string, action?: "bag") => {
    setToast({ id: Date.now(), message, action });
  };

  // Handle post-payment redirect: ?status=success&session_id=...
  useEffect(() => {
    if (!hydrated) return;
    const params = new URLSearchParams(window.location.search);
    const status = params.get("status");
    const sessionId = params.get("session_id");
    if (status === "success" && sessionId) {
      fetch(`/api/order-lookup?session_id=${encodeURIComponent(sessionId)}`)
        .then((r) => r.json())
        .then((data) => {
          const target = data.ok && data.order_id && data.token
            ? `/receipt?order_id=${data.order_id}&token=${data.token}`
            : "/";
          window.location.replace(target);
        })
        .catch(() => window.location.replace("/"));
      return;
    }
    if (status === "cancelled") {
      window.location.replace("/checkout");
      return;
    }
    if (navigating) return;
    if (hydrated && cartItems.length === 0) {
      navigate("/");
    }
  }, [hydrated, navigating, cartItems.length, navigate]);

  useEffect(() => {
    if (!toast) return;
    const dismissTimer = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(dismissTimer);
  }, [toast]);


  const updateCustomerField = (field: keyof CustomerDetails, value: string) => {
    setCustomer((previous) => ({ ...previous, [field]: value }));
    setCheckoutErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const choosePaymentMethod = (method: PaymentMethod) => {
    setPaymentMethod(method);
    setCheckoutErrors((previous) => {
      if (!previous.payment) return previous;
      const next = { ...previous };
      delete next.payment;
      return next;
    });
  };

  const submitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: CheckoutErrors = {};

    if (customer.fullName.trim().length < 2) {
      nextErrors.fullName = "Please enter your full name.";
    }
    if (customer.phone.replace(/\D/g, "").length < 7) {
      nextErrors.phone = "Enter a valid phone number, e.g. +971 50 123 4567.";
    }
    if (customer.address.trim().length < 8) {
      nextErrors.address = "Please add a complete delivery address.";
    }
    if (!customer.emirate) {
      nextErrors.emirate = "Please select an emirate.";
    }
    if (!paymentMethod) {
      nextErrors.payment = "Choose a payment method to continue.";
    }

    setCheckoutErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      notify("Please complete the highlighted checkout details.");
      const firstInvalid = (["fullName", "phone", "address", "emirate"] as const).find(
        (field) => nextErrors[field]
      );
      const fieldIds: Record<"fullName" | "phone" | "address" | "emirate", string> = {
        fullName: "checkout-full-name",
        phone: "checkout-phone",
        address: "checkout-address",
        emirate: "checkout-emirate",
      };
      if (firstInvalid) {
        window.setTimeout(() => document.getElementById(fieldIds[firstInvalid])?.focus(), 40);
      }
      return;
    }

    if (!paymentMethod) return;

    // Save order first - placeOrderApi returns redirect_url for Stripe or order details for mock
    const result = await placeOrderApi({
      fullName: customer.fullName.trim(),
      phone: customer.phone.trim(),
      address: customer.address.trim(),
      emirate: customer.emirate,
      paymentMethod: paymentMethod,
      currency,
      totalAed: checkoutSubtotalAed,
      items: cartItems.map((item) => ({
        productId: item.product.id,
        name: item.product.name,
        quantity: item.quantity,
        size: item.size,
        price: item.product.price,
      })),
    });

    if (!result.ok) {
      // Check if Stripe is unconfigured for card/apple/google
      const isStripeUnconfigured = !STRIPE_KEY_PRESENT &&
        (paymentMethod === "card" || paymentMethod === "apple" || paymentMethod === "google") &&
        result.error?.includes("stripe_not_configured");

      // Check if Stripe returned 503 with stripe_not_configured
      const isStripe503 = result.error?.includes("503") && result.error?.includes("stripe_not_configured");

      if (isStripeUnconfigured || isStripe503) {
        // Fall back to mock route for unconfigured Stripe
        const mockResult = await placeOrderApi({
          fullName: customer.fullName.trim(),
          phone: customer.phone.trim(),
          address: customer.address.trim(),
          emirate: customer.emirate,
          paymentMethod: paymentMethod,
          currency,
          totalAed: checkoutSubtotalAed,
          items: cartItems.map((item) => ({
            productId: item.product.id,
            name: item.product.name,
            quantity: item.quantity,
            size: item.size,
            price: item.product.price,
          })),
        });

        if (!mockResult.ok) {
          notify(mockResult.error || "Could not place your order. Please try again.");
          return;
        }

        // Navigate to mock payment with order_id and token
        if (mockResult.order_id && mockResult.token) {
          setNavigating(true);
          window.location.replace(`/payment/mock?order_id=${mockResult.order_id}&token=${mockResult.token}`);
          return;
        }
      }

      // For COD or other errors, show error (but never "Unknown error")
      notify(result.error || "Could not place your order. Please try again.");
      return;
    }

    // COD: navigate directly to receipt
    if (paymentMethod === "cod") {
      if (result.order_id && result.token) {
        setNavigating(true);
        clearCart();
        window.location.replace(`/receipt?order_id=${result.order_id}&token=${result.token}`);
        return;
      }
      if (result.redirect_url) {
        setNavigating(true);
        clearCart();
        window.location.replace(result.redirect_url);
        return;
      }
    }

    // Card/Apple/Google with Stripe configured: use redirect_url (Stripe)
    if (STRIPE_KEY_PRESENT && result.redirect_url) {
      setNavigating(true);
      clearCart();
      window.location.replace(result.redirect_url);
      return;
    }

    // Card/Apple/Google without Stripe configured: fall back to mock
    if (!STRIPE_KEY_PRESENT && (paymentMethod === "card" || paymentMethod === "apple" || paymentMethod === "google")) {
      if (result.order_id && result.token) {
        setNavigating(true);
        clearCart();
        window.location.replace(`/payment/mock?order_id=${result.order_id}&token=${result.token}`);
        return;
      }
    }

    // Fallback
    notify("Could not place your order. Please try again.");
    return;
  };

  const resetCheckout = () => {
    setCustomer({ fullName: "", phone: "", address: "", emirate: "Dubai" });
    setCheckoutErrors({});
    setPaymentMethod("apple");
  };

  const handleCurrency = (code: CurrencyCode) => {
    setCurrency(code);
    notify(`Prices now shown in ${code}.`);
  };

  const selectedPaymentOpt = PAYMENT_OPTIONS.find((option) => option.id === paymentMethod);

  return (
    <div id="checkout-page" className="relative min-h-screen overflow-x-hidden bg-[#4A0E17] text-[#FAF5EF]">
      <a
        href="#main-content"
        className="sr-only z-[130] rounded-full bg-[#FAF5EF] px-5 py-3 text-xs font-bold text-[#FAF5EF] focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <Navbar cartCount={cartCount} onOpenCart={openCart} />

      <main id="main-content">
        {/* CHECKOUT */}
        <section
          id="checkout"
          aria-labelledby="checkout-heading"
          className="relative pt-[100px] pb-16 sm:pt-[120px] sm:pb-20"
        >
          <div className="relative mx-auto max-w-[1240px] px-5 sm:px-8 lg:px-10">
            <Reveal variant="fade" className="mb-8">
              <a
                href="/"
                aria-label="Back to shopping"
                className="link-underline eyebrow flex items-center gap-2 text-[9px] text-[#FAF5EF]/55 transition-colors duration-300 hover:text-[#FAF5EF]"
                onClick={(e) => {
                  e.preventDefault();
                  navigate("/", { state: { scrollTo: "collection" } });
                }}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Back to Shopping
              </a>
            </Reveal>

            <Reveal variant="scale" threshold={0.08}>
              <div className="liquid-glass-light relative overflow-hidden rounded-[2rem] p-4 sm:p-8 lg:p-10">
                <header className="relative mb-7 flex flex-col gap-5 border-b border-[#4A0E17]/15 pb-6 lg:flex-row lg:items-end lg:justify-between">
                  <div className="max-w-xl">
                    <h1
                      id="checkout-heading"
                      className="editorial-heading mt-3 text-[clamp(2.5rem,5vw,4rem)] leading-[0.92] tracking-tighter text-[#FAF5EF] font-serif"
                    >
                      Secure Checkout
                    </h1>
                  </div>
                </header>

                  <form
                    onSubmit={submitOrder}
                    noValidate
                    aria-label="Secure checkout"
                    className="relative grid grid-cols-1 gap-8 lg:grid-cols-2"
                  >
                    {/* LEFT ·” CUSTOMER & PAYMENT */}
                    <div className="flex flex-col gap-8">
                      <fieldset>
                        <legend className="mb-6 flex w-full items-center gap-3 border-b border-[#4A0E17]/15 pb-3">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#4A0E17]/20 bg-[#FAF5EF]/10 text-[9px] font-bold text-[#FAF5EF]">
                            01
                          </span>
                          <span>
                            <span className="block font-serif text-2xl italic leading-none text-[#FAF5EF]">
                              Customer Details
                            </span>
                            <span className="mt-1.5 block text-[8px] font-bold uppercase tracking-[0.16em] text-[#FAF5EF]/45">
                              Where should we deliver your pieces?
                            </span>
                          </span>
                        </legend>

                        <div className="space-y-5">
                          <div>
                            <label
                              htmlFor="checkout-full-name"
                              className="mb-2 flex items-center justify-between gap-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[#FAF5EF]/65"
                            >
                              Full Name <span className="text-[#FAF5EF]/40">Required</span>
                            </label>
                            <input
                              id="checkout-full-name"
                              name="fullName"
                              type="text"
                              autoComplete="name"
                              placeholder="e.g. Layla Al Mansouri"
                              value={customer.fullName}
                              onChange={(event) => updateCustomerField("fullName", event.target.value)}
                              required
                              aria-required="true"
                              aria-invalid={Boolean(checkoutErrors.fullName)}
                              aria-describedby={checkoutErrors.fullName ? "checkout-full-name-error" : undefined}
                              className={`${CHECKOUT_INPUT_CLASSES(Boolean(checkoutErrors.fullName))} scroll-mt-28`}
                            />
                            {checkoutErrors.fullName && (
                              <p
                                id="checkout-full-name-error"
                                role="alert"
                                className="mt-2 text-[10px] font-semibold text-[#E58A8A]"
                              >
                                {checkoutErrors.fullName}
                              </p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="checkout-phone"
                              className="mb-2 flex items-center justify-between gap-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[#FAF5EF]/65"
                            >
                              Phone Number <span className="text-[#FAF5EF]/40">Required</span>
                            </label>
                            <input
                              id="checkout-phone"
                              name="phone"
                              type="tel"
                              inputMode="tel"
                              autoComplete="tel"
                              placeholder="+971 50 123 4567"
                              value={customer.phone}
                              onChange={(event) => updateCustomerField("phone", event.target.value)}
                              required
                              aria-required="true"
                              aria-invalid={Boolean(checkoutErrors.phone)}
                              aria-describedby={checkoutErrors.phone ? "checkout-phone-error" : undefined}
                              className={`${CHECKOUT_INPUT_CLASSES(Boolean(checkoutErrors.phone))} scroll-mt-28`}
                            />
                            {checkoutErrors.phone && (
                              <p
                                id="checkout-phone-error"
                                role="alert"
                                className="mt-2 text-[10px] font-semibold text-[#E58A8A]"
                              >
                                {checkoutErrors.phone}
                              </p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="checkout-address"
                              className="mb-2 flex items-center justify-between gap-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[#FAF5EF]/65"
                            >
                              Delivery Address <span className="text-[#FAF5EF]/40">Required</span>
                            </label>
                            <input
                              id="checkout-address"
                              name="address"
                              type="text"
                              autoComplete="street-address"
                              placeholder="Villa / apartment, street, emirate"
                              value={customer.address}
                              onChange={(event) => updateCustomerField("address", event.target.value)}
                              required
                              aria-required="true"
                              aria-invalid={Boolean(checkoutErrors.address)}
                              aria-describedby={checkoutErrors.address ? "checkout-address-error" : undefined}
                              className={`${CHECKOUT_INPUT_CLASSES(Boolean(checkoutErrors.address))} scroll-mt-28`}
                            />
                            {checkoutErrors.address && (
                              <p
                                id="checkout-address-error"
                                role="alert"
                                className="mt-2 text-[10px] font-semibold text-[#E58A8A]"
                              >
                                {checkoutErrors.address}
                              </p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="checkout-emirate"
                              className="mb-2 flex items-center justify-between gap-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[#FAF5EF]/65"
                            >
                              Emirate <span className="text-[#FAF5EF]/40">Required</span>
                            </label>
                            <CustomSelect
                              id="checkout-emirate"
                              value={customer.emirate}
                              onValueChange={(value) => updateCustomerField("emirate", value)}
                              options={EMIRATES.map((emirate) => ({ value: emirate, label: emirate }))}
                              placeholder="Select emirate"
                              ariaLabel="Select emirate"
                              required
                              ariaInvalid={Boolean(checkoutErrors.emirate)}
                              ariaDescribedBy={checkoutErrors.emirate ? "checkout-emirate-error" : undefined}
                              className="scroll-mt-28"
                              disabled={false}
                            />
                            {checkoutErrors.emirate && (
                              <p
                                id="checkout-emirate-error"
                                role="alert"
                                className="mt-2 text-[10px] font-semibold text-[#E58A8A]"
                              >
                                {checkoutErrors.emirate}
                              </p>
                            )}
                          </div>
                        </div>

                        <p className="mt-3 flex items-start gap-1.5 text-[9px] leading-relaxed text-[#FAF5EF]/45">
                          <ShieldIcon className="mt-px h-3 w-3 shrink-0" />
                          Your details are used only to deliver this order. No marketing, ever.
                        </p>
                      </fieldset>

                      <fieldset aria-describedby="payment-help">
                        <legend className="mb-5 flex w-full items-center gap-3 border-b border-[#4A0E17]/15 pb-3">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#4A0E17]/20 bg-[#FAF5EF]/10 text-[9px] font-bold text-[#FAF5EF]">
                            02
                          </span>
                          <span className="block font-serif text-2xl italic leading-none text-[#FAF5EF]">
                            Payment Method
                          </span>
                        </legend>

                        <div
                          role="radiogroup"
                          aria-label="Payment method"
                          aria-describedby="payment-help"
                          className="grid grid-cols-2 gap-3"
                        >
                          {PAYMENT_OPTIONS.map((option) => {
                            const isActive = paymentMethod === option.id;
                            return (
                              <button
                                key={option.id}
                                type="button"
                                role="radio"
                                aria-checked={isActive}
                                aria-label={`Select ${option.label} for checkout`}
                                onClick={() => choosePaymentMethod(option.id)}
                                className={`relative flex w-full cursor-pointer items-center gap-3 rounded-xl p-4 text-left transition-all duration-400 ease-out ${
                                  isActive
                                    ? "border-2 border-[#E87272] bg-gradient-to-br from-[#FAF5EF]/8 to-[#E87272]/8 shadow-[0_0_20px_rgba(232,114,114,0.25),_inset_0_1px_0_rgba(255,255,255,0.05)]"
                                    : "border border-[#4A0E17]/20 bg-white/3 hover:border-[#E87272]/50 hover:bg-white/5 hover:shadow-[0_4px_16px_-4px_rgba(232,114,114,0.15)]"
                                }`}
                              >
                                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-all duration-300 ${
                                  isActive
                                    ? "border-[#E87272] bg-gradient-to-br from-[#E87272] to-[#c85454] text-[#FAF5EF] shadow-[0_2px_8px_-2px_rgba(232,114,114,0.4)]"
                                    : "border-[#4A0E17]/15 bg-white/3 text-[#FAF5EF]/80 hover:border-[#E87272]/40 hover:bg-white/5"
                                }`}>
                                  {option.icon}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[12px] font-bold leading-tight text-[#FAF5EF] sm:text-[13px]">
                                    {option.label}
                                  </span>
                                  <span className="mt-1 block text-[7px] font-semibold uppercase leading-tight tracking-[0.1em] text-[#FAF5EF]/45">
                                    {option.detail}
                                  </span>
                                </span>
                                <span
                                  aria-hidden="true"
                                  className={`absolute right-3 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full border transition-all duration-300 ${
                                    isActive
                                      ? "border-[#E87272] bg-[#E87272] text-[#FAF5EF] opacity-100 shadow-[0_0_0_2px_rgba(232,114,114,0.3)]"
                                      : "border-[#4A0E17]/15 bg-transparent text-transparent opacity-60"
                                  }`}
                                >
                                  <CheckIcon className="h-3 w-3" />
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <p
                          id="payment-help"
                          aria-live="polite"
                          className="mt-3 flex min-h-5 items-center gap-1.5 text-[9px] leading-relaxed text-[#FAF5EF]/50"
                        >
                          {selectedPaymentOpt
                            ? `${selectedPaymentOpt.label} selected ·” you'll confirm securely when you place your order.`
                            : "Choose a payment method to continue."}
                        </p>
                        {checkoutErrors.payment && (
                          <p role="alert" className="mt-1 text-[10px] font-semibold text-[#E58A8A]">
                            {checkoutErrors.payment}
                          </p>
                        )}
                      </fieldset>
                    </div>

                    {/* RIGHT ·” ORDER SUMMARY */}
                    <div className="relative">
                      <div
                        aria-hidden="true"
                        className="animate-float pointer-events-none absolute -inset-2 rounded-[1.7rem] border border-white/40 bg-[#FAF5EF]/10 shadow-[0_22px_55px_-30px_rgba(74,59,66,0.5)] will-change-transform motion-reduce:animate-none sm:-inset-3"
                      />
                      <aside
                        aria-labelledby="order-summary-heading"
                        className="relative overflow-hidden rounded-2xl border border-[#4A0E17]/20 bg-black/20 backdrop-blur-sm p-6 shadow-[0_20px_50px_-25px_rgba(74,59,66,0.45)]"
                      >
                        <div className="relative flex items-start justify-between gap-3">
                          <div>
                            <h3
                              id="order-summary-heading"
                              className="mt-1.5 font-serif text-[1.65rem] italic leading-none text-[#FAF5EF]"
                            >
                              Order Summary
                            </h3>
                          </div>
                        </div>

                        <ul className="relative mt-6 max-h-[17rem] space-y-4 overflow-y-auto pr-1 no-scrollbar">
                          {cartItems.map(({ product, quantity, size, lineKey }) => (
                            <li
                              key={lineKey}
                              className="flex items-center gap-4 rounded-xl border border-[#4A0E17]/20 bg-white/5 p-3 transition-all duration-300 hover:bg-white/8"
                            >
                              <div className="relative h-[72px] w-[58px] shrink-0 overflow-hidden rounded-lg border border-[#4A0E17]/30 bg-[#FAF5EF]">
                                <img
                                  src={product.image}
                                  alt={product.imageAlt}
                                  loading="eager"
                                  fetchPriority="high"
                                  decoding="async"
                                  width={product.imageWidth}
                                  height={product.imageHeight}
                                  className="h-full w-full object-cover transition-transform duration-500 ease-out hover:scale-105"
                                />
                                <span className="absolute bottom-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#4A0E17] px-1 text-[7px] font-bold text-[#9EB79B]">
                                  {quantity}
                                </span>
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="truncate font-serif text-[15px] italic leading-tight text-[#FAF5EF]">
                                      {product.name}
                                    </p>
                                    <p className="mt-1 truncate text-[7px] font-semibold uppercase tracking-[0.1em] text-[#FAF5EF]/45">
                                      {product.category} · {product.colour} · Size {size}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <p className="shrink-0 text-[11px] font-bold text-[#FAF5EF] tabular-nums">
                                      {formatMoney(product.price * quantity, currency)}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => removeFromCart(lineKey)}
                                      aria-label={`Remove ${product.name}, size ${size}`}
                                      className="flex h-7 w-7 items-center justify-center rounded-full text-[#FAF5EF]/40 transition hover:bg-white/10 hover:text-[#E87272] hover:scale-110"
                                    >
                                      <svg
                                        className="h-4 w-4"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                      >
                                        <line x1="18" y1="6" x2="6" y2="18" />
                                        <line x1="6" y1="6" x2="18" y2="18" />
                                      </svg>
                                    </button>
                                  </div>
                                </div>
                                <div className="mt-2 flex items-center gap-2">
                                  <div className="flex items-center rounded-full border border-[#4A0E17]/15 bg-white/5">
                                    <button
                                      type="button"
                                      onClick={() => changeQuantity(lineKey, -1)}
                                      disabled={quantity <= 1}
                                      aria-label={`Decrease quantity of ${product.name}, size ${size}`}
                                      className="flex h-7 w-7 items-center justify-center rounded-full text-[#FAF5EF]/60 transition hover:bg-white/10 hover:text-[#FAF5EF] disabled:cursor-not-allowed disabled:opacity-30"
                                    >
                                      <MinusIcon className="h-2.5 w-2.5" />
                                    </button>
                                    <span className="min-w-5 text-center text-[10px] font-bold tabular-nums text-[#FAF5EF]">
                                      {quantity}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => changeQuantity(lineKey, 1)}
                                      aria-label={`Increase quantity of ${product.name}, size ${size}`}
                                      className="flex h-7 w-7 items-center justify-center rounded-full text-[#FAF5EF]/60 transition hover:bg-white/10 hover:text-[#FAF5EF]"
                                    >
                                      <PlusIcon className="h-2.5 w-2.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </li>
                          ))}
                        </ul>

                        <div className="relative mt-6 p-5 rounded-xl border border-[#9EB79B]/30 bg-gradient-to-br from-[#9EB79B]/8 to-transparent">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="flex items-center gap-3 px-5 py-4">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#9EB79B]/15 text-[#9EB79B]">
                                <TruckIcon className="h-4.5 w-4.5" />
                              </span>
                              <div>
                                <p className="text-[10px] font-bold text-[#FAF5EF]">Complimentary Shipping</p>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="relative mt-6 space-y-4 border-t border-[#4A0E17]/15 pt-4 text-[11px] text-[#FAF5EF]/70">
                          <div className="flex items-center justify-between gap-3 py-2">
                            <span>Subtotal</span>
                            <span className="font-bold text-[#FAF5EF] tabular-nums">
                              {formatMoney(checkoutSubtotalAed, currency)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3 py-2">
                            <span>Shipping</span>
                            <span className="flex items-center gap-1 font-semibold text-[#FAF5EF] whitespace-nowrap">
                              <DaisyIcon className="h-3 w-3 shrink-0" /> Complimentary
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3 py-2">
                            <span>Taxes</span>
                            <span className="font-semibold text-[#FAF5EF]">Included</span>
                          </div>
                        </div>

                        <div className="relative mt-5 flex items-end justify-between gap-3 border-t border-[#4A0E17]/20 pt-4">
                          <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#FAF5EF]/55">
                            Total
                          </span>
                          <div className="text-right">
                            <p
                              className="font-serif text-[2rem] font-semibold leading-none text-[#FAF5EF] tabular-nums"
                              aria-live="polite"
                            >
                              {checkoutTotalLabel}
                            </p>
                            <p className="mt-1 text-[7px] font-semibold uppercase tracking-[0.12em] text-[#FAF5EF]/40">
                              VAT INCL
                            </p>
                          </div>
                        </div>

                        {/* Place Order Button ·” perfectly centered, elegant glow */}
                        <div className="mt-4 mb-4">
                          <button
                            type="submit"
                            aria-label={`Place order for ${checkoutTotalLabel}`}
                            className="group relative flex h-14 items-center justify-center gap-2 rounded-full bg-white px-6 py-4 text-sm font-bold tracking-wide text-black shadow-[0_4px_16px_-4px_rgba(255,255,255,0.35),_inset_0_1px_0_rgba(255,255,255,0.15)] transition-all duration-300 hover:scale-[1.01] hover:shadow-[0_8px_24px_-6px_rgba(255,255,255,0.5),_inset_0_1px_0_rgba(255,255,255,0.2)] w-full"
                          >
                            Place Order
                            <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                          </button>
                        </div>
                      </aside>
                    </div>
                  </form>

                <div className="relative mt-8 flex flex-col gap-4 border-t border-[#4A0E17]/15 pt-6 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                    {[
                      { icon: TruckIcon, label: "Complimentary delivery" },
                      { icon: ShieldIcon, label: "14-day considered returns" },
                      { icon: LockIcon, label: "Private & protected" },
                    ].map(({ icon: TrustIcon, label }) => (
                      <span key={label} className="flex items-center gap-2 text-[8px] font-bold uppercase tracking-[0.12em] text-[#FAF5EF]/50">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#9EB79B]/40 text-[#FAF5EF]">
                          <TrustIcon className="h-3.5 w-3.5" />
                        </span>
                        {label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

        <Footer currency="AED" />


































































































      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] left-1/2 z-[80] flex w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 items-center gap-3 rounded-[1.35rem] border border-[#4A0E17]/20 bg-[#4A0E17]/95 px-4 py-3 shadow-[0_18px_50px_-18px_rgba(74,59,66,0.5)] backdrop-blur-xl sm:bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:left-auto sm:right-24 sm:w-auto sm:translate-x-0"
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
                navigate("/checkout");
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
            aria-label="Dismiss notification"
            className="shrink-0 text-[#FAF5EF]/35 transition hover:text-[#FAF5EF]/75"
          >
            <CheckIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
