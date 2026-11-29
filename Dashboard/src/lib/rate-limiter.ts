// Rate limiter helper - in-memory sliding window
// Can be swapped for Upstash/Redis later

interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
  keyPrefix: string;
}

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const stores = new Map<string, Map<string, RateLimitEntry>>();

export function createRateLimiter(config: RateLimitConfig) {
  const store = new Map<string, RateLimitEntry>();
  stores.set(config.keyPrefix, store);

  return {
    async check(key: string): Promise<{ allowed: boolean; remaining: number; resetTime: number; retryAfter?: number }> {
      const now = Date.now();
      const entry = store.get(key);

      if (!entry || now > entry.resetTime) {
        // New window
        store.set(key, { count: 1, resetTime: now + config.windowMs });
        return { allowed: true, remaining: config.maxRequests - 1, resetTime: now + config.windowMs };
      }

      if (entry.count >= config.maxRequests) {
        return {
          allowed: false,
          remaining: 0,
          resetTime: entry.resetTime,
          retryAfter: Math.ceil((entry.resetTime - Date.now()) / 1000)
        };
      }

      entry.count++;
      return { allowed: true, remaining: config.maxRequests - entry.count, resetTime: entry.resetTime };
    },

    async reset(key: string): Promise<void> {
      store.delete(key);
    }
  };
}

// Pre-configured limiters
export const orderRateLimiter = createRateLimiter({
  maxRequests: 5,
  windowMs: 10 * 60 * 1000, // 10 minutes
  keyPrefix: 'order'
});

export const apiRateLimiter = createRateLimiter({
  maxRequests: 30,
  windowMs: 60 * 1000, // 1 minute
  keyPrefix: 'api'
});

export const loginRateLimiter = createRateLimiter({
  maxRequests: 5,
  windowMs: 15 * 60 * 1000, // 15 minutes
  keyPrefix: 'login'
});

export function getClientIP(req: Request): string {
  // Vercel sets this header
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}