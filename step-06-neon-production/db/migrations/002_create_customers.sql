-- Migration 002: Create customers table (1NF)
-- Move customer details out of the flat table into a dedicated table
-- Each customer gets one row, orders point to it by key

CREATE TABLE IF NOT EXISTS customers (
  customer_id BIGSERIAL PRIMARY KEY,
  org_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  city TEXT,
  created_at TIMESTAMP DEFAULT now(),

  -- Row-level security: every row belongs to a company
  CONSTRAINT fk_org FOREIGN KEY (org_id) REFERENCES organizations(org_id)
);

-- Comment: 1NF compliance - one row per customer, no repeating groups.
-- Previously, customer_name, customer_email, customer_city were repeated
-- on every order line. Now they live in one table.

-- Data migration: populate from staging.flat_sales
INSERT INTO customers (org_id, name, email, city)
SELECT DISTINCT org_id, customer_name, customer_email, customer_city
FROM staging.flat_sales
WHERE org_id IS NOT NULL
  AND customer_name IS NOT NULL;