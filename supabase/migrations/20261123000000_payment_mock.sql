BEGIN;

-- 1. Normalize statuses: ensure all status values are lowercase
UPDATE orders SET status = LOWER(status) WHERE status <> LOWER(status);

-- 2. Add paid_at column for tracking payment completion
ALTER TABLE orders ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ;

-- 3. Add idempotency_key column for preventing duplicate orders
ALTER TABLE orders ADD COLUMN IF NOT EXISTS idempotency_key TEXT UNIQUE;

-- 4. Create sequence for human-readable order numbers
CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1;

-- 5. Drop old CHECK constraint if it exists
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;

-- 6. Add new CHECK constraint with expanded status values
ALTER TABLE orders ADD CONSTRAINT orders_status_check
CHECK (status IN ('pending','confirmed','shipped','delivered','cancelled','pending_payment','paid','cod_pending','failed'));

-- 7. Drop old INSERT policy
DROP POLICY IF EXISTS "public-insert-orders" ON orders;

-- 8. Drop old SELECT policy
DROP POLICY IF EXISTS "public-orders-read" ON orders;

-- 9. Create index for status queries
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

-- 10. Create index for created_at descending
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);

COMMIT;