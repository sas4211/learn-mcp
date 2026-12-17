-- Migration 004: Create products table
-- Product info moves to its own table. Store catalog price here.
-- The sale price (unit_price) on order_items is a "copy on purpose" - it records
-- the price at the time of sale and should not change when catalog price changes.

CREATE TABLE IF NOT EXISTS products (
  product_id BIGSERIAL PRIMARY KEY,
  org_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category_id BIGINT,
  current_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  -- "Copy on purpose": price at time of sale, independent of catalog changes
  -- When catalog price changes, insert new product row with new ID, keep old invoices

  CONSTRAINT fk_category FOREIGN KEY (category_id) REFERENCES categories(category_id),
  CONSTRAINT uq_org_name UNIQUE (org_id, name),

  -- Ensure every product belongs to a company
  CONSTRAINT chk_org_id CHECK (org_id IS NOT NULL)
);

-- Comment: Products are per-company. current_price is the catalog price.
-- unit_price on order_items is a separate fact - the price at time of sale.

-- Data migration: populate from flat_sales distinct products
INSERT INTO products (org_id, name, category_id, current_price)
SELECT DISTINCT org_id, product_name, category_id, unit_price
FROM (
  SELECT org_id, product_name, category,
    (ROW_NUMBER() OVER (PARTITION BY org_id, product_name ORDER BY order_id))::BIGINT AS category_id,
    unit_price
  FROM staging.flat_sales
  WHERE org_id IS NOT NULL
    AND product_name IS NOT NULL
) sub;