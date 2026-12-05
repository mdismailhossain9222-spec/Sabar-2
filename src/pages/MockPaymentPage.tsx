import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

const SERIF = "'Playfair Display', Georgia, 'Times New Roman', serif";

type OrderItem = {
  product_id?: string;
  name?: string;
  price_aed?: number;
  quantity?: number;
};

type Order = {
  id: string;
  customer_name?: string;
  customer_phone?: string;
  customer_address?: string;
  customer_emirate?: string;
  total_aed?: number;
  currency?: string;
  status?: string;
  payment_method?: string;
  paid_at?: string | null;
  created_at?: string;
  items_json?: OrderItem[];
  items?: OrderItem[];
  reference?: string;
};

function pickItems(order: Order | null): OrderItem[] {
  if (!order) return [];
  const list = Array.isArray(order.items) ? order.items : order.items_json;
  return Array.isArray(list) ? list : [];
}

function formatAed(n: number) {
  return `AED ${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

function formatTimestamp(iso?: string | null) {
  if (!iso) return null;
  try {
    return new Date(iso)
      .toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
      .replace(',', ' ·')
      .toUpperCase();
  } catch {
    return iso;
  }
}

function Ornament({ tone = 'gold' }: { tone?: 'gold' | 'muted' }) {
  const color = tone === 'gold' ? '#c9a96a' : '#d9d2c5';
  return (
    <div className="flex items-center justify-center gap-3">
      <span className="h-px w-10" style={{ background: color, opacity: 0.5 }} />
      <span style={{ color, fontSize: 8, lineHeight: 1 }}>◆</span>
      <span className="h-px w-10" style={{ background: color, opacity: 0.5 }} />
    </div>
  );
}

function StatusPill({ status }: { status?: string }) {
  const raw = (status || 'pending').toLowerCase();
  const isPaid = raw === 'paid';
  const label = raw.replace(/_/g, ' ');
  return (
    <span
      className="inline-flex items-center gap-1.5 border px-2.5 py-[3px] text-[9px] uppercase tracking-[0.24em] no-underline"
      style={
        isPaid
          ? { borderColor: '#c9a96a', background: '#f6eedb', color: '#8a6b30' }
          : { borderColor: '#d9d2c5', background: '#f5f1e8', color: '#8b7f70' }
      }
    >
      <span
        className="h-1 w-1 rounded-full"
        style={{ background: isPaid ? '#c9a96a' : '#b8ad9e' }}
      />
      {label}
    </span>
  );
}

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-[9px] uppercase tracking-[0.28em] text-[#a89b90]">
        {label}
      </span>
      <span className="text-right text-[12px] leading-relaxed text-[#1a1410]">
        {children}
      </span>
    </div>
  );
}

export default function MockPaymentPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const orderId = params.get('order_id') || params.get('id') || '';
  const token = params.get('token') || '';

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!orderId || !token) {
        setError('Missing order_id or token in the URL.');
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(
          `/api/order?id=${encodeURIComponent(orderId)}&token=${encodeURIComponent(token)}`,
        );
        const body: any = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !body?.ok) {
          setError(body?.error || body?.detail || `HTTP ${res.status}`);
          setLoading(false);
          return;
        }
        setOrder(body.order as Order);
        setLoading(false);
      } catch (e: any) {
        if (cancelled) return;
        setError(e?.message || 'Network error');
        setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [orderId, token]);

  const items = useMemo(() => pickItems(order), [order]);
  const total = useMemo(() => {
    if (typeof order?.total_aed === 'number') return order.total_aed;
    return items.reduce(
      (s, i) => s + Number(i.price_aed || 0) * Number(i.quantity || 1),
      0,
    );
  }, [order, items]);

  const reference = useMemo(() => {
    if (order?.reference) return String(order.reference);
    if (!orderId) return '—';
    const year = order?.created_at
      ? new Date(order.created_at).getFullYear()
      : new Date().getFullYear();
    return `SBS-${year}-${orderId.replace(/-/g, '').slice(0, 5).toUpperCase()}`;
  }, [order, orderId]);

  const placedAt = formatTimestamp(order?.created_at);

  async function handlePay() {
    setPayError('');
    setPaying(true);
    try {
      const res = await fetch('/api/pay-mock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: orderId, token }),
      });
      const body: any = await res.json().catch(() => null);
      if (!res.ok || !body?.ok) {
        setPayError(body?.error || body?.detail || `HTTP ${res.status}`);
        setPaying(false);
        return;
      }
      navigate(
        `/receipt?order_id=${encodeURIComponent(orderId)}&token=${encodeURIComponent(token)}`,
      );
    } catch (e: any) {
      setPayError(e?.message || 'Network error');
      setPaying(false);
    }
  }

  const pageShell = 'min-h-screen relative overflow-hidden bg-[#3b0a13] text-white';

  if (loading) {
    return (
      <div className={pageShell}>
        <div className={`${pageShell} flex items-center justify-center p-6`}>
          <div className="text-center space-y-4">
            <Ornament />
            <p className="text-[10px] uppercase tracking-[0.4em] text-white/60">
              Preparing your receipt…
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className={pageShell}>
        <div className={`${pageShell} flex items-center justify-center p-6`}>
          <div className="max-w-md w-full text-center space-y-5">
            <p className="text-[9px] uppercase tracking-[0.4em] text-[#c9a96a]">
              A private moment
            </p>
            <h1
              className="text-3xl leading-tight"
              style={{ fontFamily: SERIF }}
            >
              Order could not be loaded
            </h1>
            <p className="text-[12px] text-white/60 break-words">
              {error || 'Unknown error — order payload was empty.'}
            </p>
            <Link
              to="/"
              className="inline-block border border-white/25 px-8 py-3 text-[9px] uppercase tracking-[0.35em] text-white/80 hover:border-[#c9a96a] hover:text-[#c9a96a] transition-colors"
            >
              Return home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={pageShell}>
      <div className={`${pageShell} py-16 px-4 flex flex-col items-center`}>
        <style>{`
          @keyframes sbReveal {
            from { opacity: 0; transform: translateY(14px); }
            to { opacity: 1; transform: translateY(0); }
          }
          .sb-reveal { animation: sbReveal 700ms cubic-bezier(0.22, 1, 0.36, 1) both; }
          .sb-reveal-delay { animation: sbReveal 700ms cubic-bezier(0.22, 1, 0.36, 1) 120ms both; }
          @media (prefers-reduced-motion: reduce) {
            .sb-reveal, .sb-reveal-delay { animation: none; }
          }
        `}</style>

        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 0%, rgba(201,169,106,0.16), transparent 60%)',
          }}
        />

        <div className="relative w-full max-w-[420px] flex flex-col items-center gap-6">
          <div className="sb-reveal w-full border border-[#1a1410]/10 bg-[#fbf9f4] text-[#1a1410] shadow-[0_40px_120px_-30px_rgba(0,0,0,0.65)]">
            <div className="h-[3px] w-full bg-gradient-to-r from-transparent via-[#c9a96a] to-transparent" />

            <div className="px-8 pt-8 pb-6 text-center">
              <p
                style={{ fontFamily: SERIF }}
                className="text-[26px] leading-none tracking-[0.04em]"
              >
                Sabar
              </p>
              <p className="mt-2 text-[8px] uppercase tracking-[0.5em] text-[#8a6b30]">
                by Simran
              </p>
              <div className="mt-5">
                <Ornament tone="muted" />
              </div>
              <p className="mt-4 text-[9px] uppercase tracking-[0.4em] text-[#a89b90]">
                Secure checkout
              </p>
            </div>

            <div className="px-8 py-5 border-y border-[#e8e2d5] space-y-[6px]">
              <MetaRow label="Reference">
                <span className="font-mono text-[11px] tracking-wide">{reference}</span>
              </MetaRow>
              {placedAt && <MetaRow label="Date">{placedAt}</MetaRow>}
              <MetaRow label="Status">
                <StatusPill status={order.status} />
              </MetaRow>
              <MetaRow label="Method">
                <span className="uppercase tracking-[0.15em] text-[11px]">
                  {order.payment_method || 'Mock'}
                </span>
              </MetaRow>
            </div>

            <div className="px-8 py-5 border-b border-[#e8e2d5]">
              <p className="text-[9px] uppercase tracking-[0.35em] text-[#a89b90] mb-4">
                Items
              </p>
              <div className="space-y-4">
                {items.length === 0 && (
                  <p className="text-[12px] italic text-[#a89b90]">
                    No items on this order.
                  </p>
                )}
                {items.map((it, idx) => {
                  const qty = Number(it.quantity || 1);
                  // Support both price_aed and price field names
                  const price = Number(it.price_aed || it.price || 0);
                  return (
                    <div key={idx} className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p
                          style={{ fontFamily: SERIF }}
                          className="text-[15px] leading-tight truncate"
                        >
                          {it.name}
                        </p>
                        <p className="mt-1 text-[9px] uppercase tracking-[0.25em] text-[#a89b90]">
                          Qty {qty}
                        </p>
                      </div>
                      <p className="shrink-0 font-mono text-[12px]">
                        {formatAed(price * qty)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-8 py-5 border-b border-[#e8e2d5]">
              <div className="space-y-[6px] text-[12px]">
                <div className="flex justify-between">
                  <span className="text-[#a89b90]">Subtotal</span>
                  <span className="font-mono">{formatAed(total)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#a89b90]">Shipping</span>
                  <span className="text-[11px] uppercase tracking-[0.15em]">
                    Complimentary
                  </span>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-[#d9d2c5] flex items-baseline justify-between">
                <span className="text-[9px] uppercase tracking-[0.35em]">Total</span>
                <span
                  style={{ fontFamily: SERIF }}
                  className="text-[22px] leading-none"
                >
                  {formatAed(total)}
                </span>
              </div>
            </div>

            {order.customer_name && (
              <div className="px-8 py-5 border-b border-[#e8e2d5] space-y-[6px]">
                <p className="text-[9px] uppercase tracking-[0.35em] text-[#a89b90] mb-3">
                  Deliver to
                </p>
                <MetaRow label="Name">{order.customer_name}</MetaRow>
                <MetaRow label="Phone">{order.customer_phone || '—'}</MetaRow>
                <MetaRow label="Address">
                  {order.customer_address || '—'}
                  {order.customer_emirate ? `, ${order.customer_emirate}` : ''}
                </MetaRow>
              </div>
            )}

            <div className="px-8 py-6 space-y-4">
              {payError && (
                <p className="text-[11px] text-red-700 break-words">{payError}</p>
              )}
              <button
                onClick={handlePay}
                disabled={paying}
                className="w-full border border-[#1a1410] bg-[#1a1410] py-4 text-[10px] uppercase tracking-[0.35em] text-[#fbf9f4] transition-colors hover:bg-transparent hover:text-[#1a1410] disabled:opacity-40"
              >
                {paying ? 'Processing…' : 'Confirm Payment'}
              </button>
              <p className="text-center text-[8px] uppercase tracking-[0.35em] text-[#a89b90]">
                Mock payment · no real charge
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}