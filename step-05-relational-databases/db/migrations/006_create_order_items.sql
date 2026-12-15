-- Migration 006: Create order_items table
-- Line items for each order. Stores unit_price at time of sale as a "copy on purpose".

CREATE TABLE IF NOT EXISTS order_items (
  item_id BIGSERIAL PRIMARY KEY,
  org_id TEXT NOT NULL,
  order_id BIGINT NOT NULL,
  product_id BIGINT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC(10,2) NOT NULL,  -- Price at time of sale (copy on purpose)

  -- Foreign keys maintain data integrity
  CONSTRAINT fk_product FOREIGN KEY (product_id) REFERENCES products(product_id),
  CONSTRAINT fk_order FOREIGN KEY (order_id) REFERENCES orders(order_id),
  CONSTRAINT fk_org FOREIGN KEY (org_id) REFERENCES organizations(org_id),

 -- Ensure quantity is positive
  CONSTRAINT chk_quantity_positive CHECK (quantity > 0),

 -- One item per (org_id, order_id, product_id) - no duplicates
  CONSTRAINT uq_org_order_product UNIQUE (org_id, order_id, product_id),

 -- Ensure every item links to valid entities
  CONSTRAINT chk_org_id CHECK (org_id IS NOT NULL),
  CONSTRAINT chk_product_id CHECK (product_id IS NOT NULL),
  CONSTRAINT chk_order_id CHECK (order_id IS NOT NULL)
);

-- Comment: order_items is the detailed breakdown of each order.
-- - org_id: company isolation
-- - unit_price: "copy on purpose" - price at time of sale
--          - Should NOT change when products.current_price changes
--          - A new product row gets a new ID when catalog price changes
-- - quantity: number of units ordered

-- Data migration: populate from staging.flat_sales
INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price)
SELECT org_id, order_id, product_id, quantity, unit_price
FROM (
  SELECT org_id, order_id,
    -- Map product_name to product_id (first match per org)
    (SELECT product_id FROM products p WHERE p.org_id = s.org_id AND p.name = s.product_name LIMIT 1) AS product_id,
    quantity,
    unit_price
  FROM staging.flat_sales s
  WHERE org_id IS NOT NULL
    AND order_id IS NOT NULL
    AND product_name IS NOT NULL
) sub
ON CONFLICT (org_id, order_id, product_id) DO NOTHING;