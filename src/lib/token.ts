/**
 * HMAC-SHA256 token utilities for order access control.
 * Workers-compatible: uses Web Crypto API (crypto.subtle), NOT node:crypto.
 * Token format: <orderId>.<expMillis>.<base64url(HMAC_SHA256(orderId + "." + expMillis, TOKEN_SECRET))>
 *
 * Supports both:
 * - Client (Vite): import.meta.env.VITE_TOKEN_SECRET
 * - Server (Vercel API routes, Cloudflare Workers): process.env.TOKEN_SECRET
 */

const DEFAULT_TTL_MS = 48 * 60 * 60 * 1000; // 48 hours
const ALGORITHM = "HMAC";
const HASH = "SHA-256";

/** Get token secret from environment (works in both client and server) */
function getTokenSecret(): string | undefined {
  // Client-side (Vite)
  if (typeof import.meta !== "undefined" && import.meta.env?.VITE_TOKEN_SECRET) {
    return import.meta.env.VITE_TOKEN_SECRET;
  }
  // Server-side (Node.js / Vercel / Workers)
  if (typeof process !== "undefined" && process.env?.TOKEN_SECRET) {
    return process.env.TOKEN_SECRET;
  }
  // Cloudflare Workers / globalThis fallback
  return (globalThis as any).TOKEN_SECRET;
}

/** Convert Uint8Array to base64url (no padding, URL-safe) */
function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

/** Convert base64url to Uint8Array */
function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice(0, (4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Timing-safe comparison of two strings */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

/** Derive a CryptoKey from the raw secret string */
async function getHmacKey(secret: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  return crypto.subtle.importKey(
    "raw",
    keyData,
    { name: ALGORITHM, hash: HASH },
    false,
    ["sign", "verify"]
  );
}

/**
 * Sign a token for the given order ID.
 * @param orderId - The UUID of the order (from orders.id)
 * @param ttlMs - Time-to-live in milliseconds (default 48h)
 * @returns Token string: <orderId>.<expMillis>.<signature>
 */
export async function signToken(
  orderId: string,
  ttlMs: number = DEFAULT_TTL_MS,
  secret?: string
): Promise<string> {
  const tokenSecret = secret ?? getTokenSecret();
  if (!tokenSecret) {
    throw new Error("TOKEN_SECRET not configured (set VITE_TOKEN_SECRET or TOKEN_SECRET)");
  }

  const expMillis = Date.now() + ttlMs;
  const payload = `${orderId}.${expMillis}`;

  const key = await getHmacKey(tokenSecret);
  const encoder = new TextEncoder();
  const signatureBytes = new Uint8Array(
    await crypto.subtle.sign(ALGORITHM, key, encoder.encode(payload))
  );
  const signature = toBase64Url(signatureBytes);

  return `${payload}.${signature}`;
}

/**
 * Verify a token and return the order ID if valid.
 * @param token - Token string from URL param
 * @returns { ok: true, orderId } or { ok: false, reason }
 */
export async function verifyToken(
  token: string,
  secret?: string
): Promise<{ ok: true; orderId: string } | { ok: false; reason: string }> {
  const tokenSecret = secret ?? getTokenSecret();
  if (!tokenSecret) {
    return { ok: false, reason: "TOKEN_SECRET not configured" };
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    return { ok: false, reason: "invalid_format" };
  }

  const [orderId, expMillisStr, signature] = parts;
  const expMillis = Number(expMillisStr);

  if (!orderId || Number.isNaN(expMillis) || !signature) {
    return { ok: false, reason: "invalid_format" };
  }

  // Check expiry
  if (Date.now() > expMillis) {
    return { ok: false, reason: "expired" };
  }

  // Recompute expected signature
  const payload = `${orderId}.${expMillis}`;
  const key = await getHmacKey(tokenSecret);
  const encoder = new TextEncoder();
  const expectedBytes = new Uint8Array(
    await crypto.subtle.sign(ALGORITHM, key, encoder.encode(payload))
  );
  const expectedSignature = toBase64Url(expectedBytes);

  // Timing-safe compare
  if (!timingSafeEqual(signature, expectedSignature)) {
    return { ok: false, reason: "invalid_signature" };
  }

  return { ok: true, orderId };
}

/** Helper for testing: generate a test TOKEN_SECRET */
export function generateTestSecret(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}