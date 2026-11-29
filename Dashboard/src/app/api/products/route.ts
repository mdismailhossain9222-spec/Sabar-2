import { NextRequest, NextResponse } from "next/server";
import { fetchProducts } from "@/lib/supabase-data-server";
import { INITIAL_PRODUCTS } from "@/lib/seed-data";
import { requireSession } from "@/lib/require-session";

// In-memory store for product updates (since products are in seed data)
let productUpdates: Record<number, { stock: number; stockStatus: string }> = {};

export async function GET(request: Request) {
  // Verify session
  const authError = await requireSession();
  if (authError) return authError;

  try {
    const products = await fetchProducts();
    // Apply any in-memory updates
    const updatedProducts = products.map(p => {
      const update = productUpdates[p.id];
      if (update) {
        return { ...p, stock: update.stock, stockStatus: update.stockStatus };
      }
      return p;
    });
    return NextResponse.json({ products: updatedProducts });
  } catch (error) {
    console.error("Error in GET /api/products:", error);
    return NextResponse.json({ products: [] }, { status: 500 });
  }
}

export async function POST(req: Request) {
  // Verify session
  const authError = await requireSession();
  if (authError) return authError;

  try {
    const body = await req.json();
    // For now, return mock success since we don't write to products table
    return NextResponse.json({
      product: {
        id: Date.now(),
        sku: body.sku || `SBS-${Date.now()}`,
        name: body.name,
        collection: body.collection || "SS26 — Daisy Dreams",
        category: body.category || "Couture",
        price: Number(body.price || 0),
        stock: Number(body.stock || 10),
        stockStatus: "In Stock",
        image: body.image || "",
        fabric: body.fabric || "Hand-finished in Dubai",
        sizes: Array.isArray(body.sizes) ? body.sizes : ["S", "M", "L"],
        description: body.description || "",
        featured: Boolean(body.featured ?? true),
      },
    });
  } catch (error) {
    console.error("Error in POST /api/products:", error);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  // Verify session
  const authError = await requireSession();
  if (authError) return authError;

  try {
    const body = await req.json();
    const { id, stock, price, name, category, collection, fabric, description } = body;

    if (!id) {
      return NextResponse.json({ error: "Product ID is required" }, { status: 400 });
    }

    const productId = typeof id === "string" ? parseInt(id, 10) : id;
    const newStock = stock !== undefined ? Number(stock) : undefined;

    // Find the original product to preserve all fields
    const originalProduct = INITIAL_PRODUCTS.find(p => p.id === productId);
    if (!originalProduct) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // Apply stock update
    if (newStock !== undefined) {
      const newStatus = newStock <= 0 ? "Sold Out" : newStock <= 5 ? "Low Stock" : "In Stock";
      productUpdates[productId] = { stock: newStock, stockStatus: newStatus };
    }

    // Return the full product with all original fields preserved
    const updatedProduct = {
      ...originalProduct,
      ...(newStock !== undefined ? { stock: newStock } : {}),
      ...(price !== undefined ? { price: Number(price) } : {}),
      ...(name ? { name } : {}),
      ...(category ? { category } : {}),
      ...(collection ? { collection } : {}),
      ...(fabric ? { fabric } : {}),
      ...(description ? { description } : {}),
    };

    return NextResponse.json({ product: updatedProduct });
  } catch (error) {
    console.error("Error in PATCH /api/products:", error);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  // Verify session
  const authError = await requireSession();
  if (authError) return authError;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Product ID is required" }, { status: 400 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error in DELETE /api/products:", error);
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
  }
}