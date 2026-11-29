-- Add missing columns to orders table
ALTER TABLE orders
ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'AED';

-- Verify the column exists
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'orders' AND table_schema = 'public'
ORDER BY ordinal_position;