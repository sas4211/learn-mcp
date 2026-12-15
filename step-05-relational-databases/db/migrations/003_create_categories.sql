-- Migration 003: Create categories table (2NF)
-- Move product categories out of the product description
-- In 2NF, every non-key column must depend on the whole key.
-- With a composite key (order_id, product_id), product_name depends only on product,
-- not on the order. So categories get their own table.

CREATE TABLE IF NOT EXISTS categories (
  category_id BIGSERIAL PRIMARY KEY,
  org_id TEXT NOT NULL,
  name TEXT UNIQUE NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT now(),

  CONSTRAINT fk_org FOREIGN KEY (org_id) REFERENCES organizations(org_id),

  -- Ensure each company has unique category names
  CONSTRAINT uq_org_name UNIQUE (org_id, name)
);

-- Comment: 2NF compliance - product_name depends on product alone, not part of a composite key.
-- Categories are shared per organization, one row each.

-- Data migration: populate from flat_sales distinct categories
INSERT INTO categories (org_id, name, description)
SELECT DISTINCT org_id, category, NULL
FROM staging.flat_sales
WHERE org_id IS NOT NULL
  AND category IS NOT NULL;