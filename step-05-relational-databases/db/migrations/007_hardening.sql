-- Migration 007: Add constraints and indexes
-- Add remaining constraints and performance indexes

-- 1. Create indexes for performance on foreign keys and org_id
CREATE INDEX IF NOT EXISTS idx_orders_org ON orders(org_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_order_items_org ON order_items(org_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product ON order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_customers_org ON customers(org_id);
CREATE INDEX IF NOT EXISTS idx_products_org ON products(org_id);
CREATE INDEX IF NOT EXISTS idx_categories_org ON categories(org_id);

-- 2. Ensure each customer email is unique within their organization
-- (Global uniqueness was in 002, but scoped to org is more flexible)
ALTER TABLE customers DROP CONSTRAINT IF EXISTS customers_email_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_org_email ON customers(org_id, email);

-- 3. Add CHECK constraints for emails
ALTER TABLE customers ADD CONSTRAINT chk_email_format CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$');

-- 4. Set column defaults where missing
ALTER TABLE products ALTER COLUMN current_price SET DEFAULT 0;
ALTER TABLE order_items ALTER COLUMN quantity SET DEFAULT 1;

-- Comment: Final schema hardening.
-- - Indexes speed up joins and filtering by org_id.
-- - Scoped uniqueness allows same email across different companies (different accounts).
-- - CHECK constraints prevent malformed data from reaching tools.