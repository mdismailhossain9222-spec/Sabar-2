-- Migration 20261122120000_payment_mock: enables Worker-mediated order creation.
-- Reverts: N/A (additive only, no data loss).

-- 1. Add paid_at column to orders
ALTER TABLE orders
ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ;

-- 2. Create sequence for human-readable order numbers (SBS-YYYY-NNNNN)
CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1;

-- 3. Extend status CHECK constraint to include new mock-payment statuses
--    Drop the old constraint first (if it exists), then add the new one.
--    We use a DO block to handle the "constraint may not exist" case safely.
DO $$
DECLARE
  old_constraint_name text := 'orders_status_check';
BEGIN
  -- Try to drop the old constraint; ignore if it doesn't exist
  BEGIN
    EXECUTE format('ALTER TABLE orders DROP CONSTRAINT IF EXISTS %I', old_constraint_name);
  EXCEPTION WHEN undefined_object THEN
    -- Already gone
    NULL;
  END;

  -- Add the new constraint with all valid statuses
  EXECUTE $sql$
    ALTER TABLE orders ADD CONSTRAINT orders_status_check
    CHECK (status IN (
      'pending_payment',
      'paid',
      'cod_pending',
      'failed',
      'cancelled',
      'pending',
      'confirmed',
      'shipped',
      'delivered'
    ))
  $sql$;
END $$;

-- 4. Indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
-- reference already has UNIQUE constraint (index) from original schema

-- 5. Remove the public INSERT policy on orders.
--    After this migration, all order creation MUST go through the Worker API
--    (which uses the service role or authenticated user, NOT the anon role).
DROP POLICY IF EXISTS "public-insert-orders" ON orders;

-- 6. Ensure authenticated users (service role / dashboard) still have full access
--    The "admin-full-orders" policy from the original migration already covers this.
--    No action needed if it exists; this is a safety net:
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'orders' AND policyname = 'admin-full-orders'
  ) THEN
    CREATE POLICY "admin-full-orders" ON orders
    FOR ALL USING (auth.role() = 'authenticated');
  END IF;
END $$;