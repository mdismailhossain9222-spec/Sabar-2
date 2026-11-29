export type CurrencyCode = "AED";

export type Currency = {
  code: CurrencyCode;
  symbol: string;
  rate: number;
  label: string;
};

export const CURRENCIES: Record<CurrencyCode, Currency> = {
  AED: { code: "AED", symbol: "AED", rate: 1, label: "UAE Dirham" },
};

export type Product = {
  id: string;
  name: string;
  price: number;
  category: string;
  colour: string;
  image: string;
  imageAlt: string;
  /** Native pixel width of the source image, used for CLS-free <img> tags. */
  imageWidth: number;
  /** Native pixel height of the source image, used for CLS-free <img> tags. */
  imageHeight: number;
  /** Short product-summary line used on the collection card. */
  note: string;
  /** Minimal editorial caption rendered as a small badge on the collection card. */
  microcopy?: string;
  /** Longer editorial description used in the product detail view. */
  description: string;
  sizes: string[];
  badge?: string;
};

export const PRODUCTS: Product[] = [
  {
    id: "black-swan",
    name: "The Black Swan",
    price: 1000,
    category: "Eveningwear",
    colour: "Noir silk",
    image: "/the-black-swan-1.jpg",
    imageAlt: "The Black Swan â€” sculptural black satin evening dress",
    imageWidth: 1180,
    imageHeight: 1600,
    note: "Bias-cut liquid satin with a hand-draped neckline.",
    description:
      "The coat is crafted from a richly textured tweed fabric, woven with black, white and subtle lilac hues. It features dramatic black feather cuffs that add volume to the movement, complemented by a gold-toned brooch for an elegant, statement finish.",
    sizes: ["S", "M", "L", "XL"],
    badge: "Signature",
    microcopy: "A silhouette of its own",
  },
  {
    id: "eclat",
    name: "The Ãƒâ€°clat",
    price: 800,
    category: "Occasion",
    colour: "Blush satin",
    image: "/the-eclat-1.jpg",
    imageAlt: "The Ãƒâ€°clat â€” blush pink satin column dress with a shoulder bow",
    imageWidth: 1200,
    imageHeight: 1600,
    note: "A soft rose column, finished with a sculptural bow.",
    description:
      "A soft, multicoloured tweed fabric with a delicate woven texture, featuring subtle pastel tones and a refined shimmer. Pearl detailing along the edges adds an elegant, feminine finish.",
    sizes: ["S", "M", "L", "XL"],
    badge: "New in",
    microcopy: "The new feminine",
  },
  {
    id: "espresso",
    name: "The Espresso",
    price: 1500,
    category: "Tailoring",
    colour: "Espresso",
    image: "/the-espresso-4.png",
    imageAlt: "The Espresso â€” chocolate brown tailored blazer and wide-leg trousers",
    imageWidth: 1200,
    imageHeight: 1600,
    note: "Sharp, feminine tailoring in a warm chocolate palette.",
    description:
      "A refined textured tweed fabric with subtle shimmer, finished with voluminous black feather creating a bold yet elegant silhouette. complemented by a gold-toned brooch for an elegant, statement finish.",
    sizes: ["S", "M", "L", "XL"],
    badge: "Limited",
    microcopy: "The details do the talking",
  },
  {
    id: "coco",
    name: "The Coco",
    price: 1800,
    category: "Tweed",
    colour: "CrÃƒÂ¨me bouclÃƒÂ©",
    image: "/the-coco-4.jpg",
    imageAlt: "The Coco Ã¢â‚¬â€ cream bouclÃƒÂ© tweed jacket and skirt set with gold buttons",
    imageWidth: 1200,
    imageHeight: 1600,
    note: "Cream bouclÃƒÂ© and pearl detailing, made to be kept.",
    description:
      "Crafted from a textured tweed fabric, paired with luxurious black feather detailing.",
    sizes: ["S", "M", "L", "XL"],
    microcopy: "An edit worth remembering",
  },
];

export function formatMoney(amountAed: number, currencyCode: CurrencyCode) {
  const currency = CURRENCIES[currencyCode];
  const value = Math.round(amountAed * currency.rate);
  const formatted = new Intl.NumberFormat("en-AE", {
    maximumFractionDigits: 0,
  }).format(value);
  return currency.symbol === "$" || currency.symbol === "Ã‚Â£" || currency.symbol === "Ã¢â€šÂ¬"
    ? `${currency.symbol}${formatted}`
    : `${currency.symbol} ${formatted}`;
}

export type CartLine = {
  productId: string;
  size: string;
  quantity: number;
};

export function cartLineKey(productId: string, size: string) {
  return `${productId}::${size}`;
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Supabase order types & service
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export type OrderStatus = "pending" | "confirmed" | "shipped" | "delivered";

export type SupabaseOrderRow = {
  id: string;
  reference: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  customer_emirate: string;
  payment_method: string;
  currency: string;
  total_aed: number;
  status: OrderStatus;
  items_json: unknown;
  created_at: string;
};

export type PlaceOrderInput = {
  fullName: string;
  phone: string;
  address: string;
  emirate: string;
  paymentMethod: string;
  currency: CurrencyCode;
  totalAed: number;
  items: Array<{ productId: string; name: string; quantity: number; size: string }>;
};

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Dynamic product catalog â€” fetches from Supabase if configured
// Falls back to static PRODUCTS if DB is empty or not set up
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface SupabaseProductRow {
  id: string;
  name: string;
  price: number;
  category: string;
  colour: string;
  image: string;
  "imageAlt": string;
  "imageWidth": number;
  "imageHeight": number;
  note: string;
  microcopy?: string;
  description: string;
  sizes: string[];
  badge?: string;
}

async function fetchProductsFromSupabase(): Promise<Product[]> {
  try {
    const { createClient } = await import('@supabase/supabase-js');
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('placeholder')) {
      return [];
    }

    const client = createClient(supabaseUrl, supabaseAnonKey);
    const { data, error } = await client
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data.map((row: SupabaseProductRow) => ({
      id: row.id,
      name: row.name,
      price: Number(row.price),
      category: row.category,
      colour: row.colour,
      image: row.image,
      imageAlt: row["imageAlt"],
      imageWidth: row["imageWidth"] || 1200,
      imageHeight: row["imageHeight"] || 1600,
      note: row.note,
      microcopy: row.microcopy,
      description: row.description,
      sizes: row.sizes || ['S', 'M', 'L'],
      badge: row.badge,
    }));
  } catch {
    return [];
  }
}

let _cachedProducts: Product[] | null = null;

export async function getProducts(): Promise<Product[]> {
  if (_cachedProducts !== null) return _cachedProducts;
  _cachedProducts = PRODUCTS;
  return _cachedProducts;

  const supabaseProducts = await fetchProductsFromSupabase();
  _cachedProducts = supabaseProducts.length > 0 ? supabaseProducts : PRODUCTS;
  return _cachedProducts;
}
