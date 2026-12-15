-- Migration 005: Create orders table
-- Each order belongs to one company (org_id) and one customer.

CREATE TABLE IF NOT EXISTS orders (
  order_id BIGSERIAL PRIMARY KEY,
  org_id TEXT NOT NULL,
  customer_id BIGINT NOT NULL,
  order_date TIMESTAMP NOT NULL DEFAULT now(),
  status TEXT DEFAULT 'pending',

  -- Foreign keys enforce referential integrity
  CONSTRAINT fk_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
  CONSTRAINT fk_org FOREIGN KEY (org_id) REFERENCES organizations(org_id),

 -- One order per company per the authenticated user's context
  CONSTRAINT uq_org_order UNIQUE (org_id, order_id),

  -- Ensure every order has a valid org and customer
  CONSTRAINT chk_org_id CHECK (org_id IS NOT NULL),
  CONSTRAINT chk_customer_id CHECK (customer_id IS NOT NULL)
);

-- Comment: Orders link customers to products via order_items.
-- org_id ensures data isolation between companies.
-- Status tracks order progress: pending, paid, shipped, delivered, cancelled.

-- Data migration: populate from flat_sales distinct orders
INSERT INTO orders (org_id, customer_id, order_date, status)
SELECT DISTINCT org_id, customer_id, order_date,
  CASE
    WHEN order_date >= CURRENT_DATE - INTERVAL '30 days' THEN 'recent'
    ELSE 'historic'
  END
FROM (
  SELECT org_id, MIN(order_id) AS customer_id, order_date
  FROM staging.flat_sales
  WHERE org_id IS NOT NULL
  GROUP BY org_id, order_date
) sub;