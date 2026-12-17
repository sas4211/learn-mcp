-- Migration 010: Row-Level Security policies for all business tables (step-06)
-- Every business table gets FORCED RLS with USING/WITH CHECK on app.tenant_id
-- The connector role (and owner) must set app.tenant_id per transaction via forTenant()

-- Enable and FORCE RLS on all business tables
-- FORCE makes policies apply even to the table owner (migrations/seed must also set app.tenant_id)

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations FORCE ROW LEVEL SECURITY;

ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories FORCE ROW LEVEL SECURITY;

ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE products FORCE ROW LEVEL SECURITY;

ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers FORCE ROW LEVEL SECURITY;

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders FORCE ROW LEVEL SECURITY;

ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items FORCE ROW LEVEL SECURITY;

-- Note: staging.flat_sales is for normalization practice only, no RLS needed

-- Policy for organizations (tenant registry)
-- Users can only see their own organization row
-- Policy applies to ALL roles (not just connector_step06) because FORCE RLS applies to table owner too
CREATE POLICY organizations_tenant_isolation ON organizations
  FOR ALL
  USING (org_id = current_setting('app.tenant_id', true))
  WITH CHECK (org_id = current_setting('app.tenant_id', true));

-- Policy for categories
CREATE POLICY categories_tenant_isolation ON categories
  FOR ALL
  USING (org_id = current_setting('app.tenant_id', true))
  WITH CHECK (org_id = current_setting('app.tenant_id', true));

-- Policy for products
CREATE POLICY products_tenant_isolation ON products
  FOR ALL
  USING (org_id = current_setting('app.tenant_id', true))
  WITH CHECK (org_id = current_setting('app.tenant_id', true));

-- Policy for customers
CREATE POLICY customers_tenant_isolation ON customers
  FOR ALL
  USING (org_id = current_setting('app.tenant_id', true))
  WITH CHECK (org_id = current_setting('app.tenant_id', true));

-- Policy for orders
CREATE POLICY orders_tenant_isolation ON orders
  FOR ALL
  USING (org_id = current_setting('app.tenant_id', true))
  WITH CHECK (org_id = current_setting('app.tenant_id', true));

-- Policy for order_items
CREATE POLICY order_items_tenant_isolation ON order_items
  FOR ALL
  USING (org_id = current_setting('app.tenant_id', true))
  WITH CHECK (org_id = current_setting('app.tenant_id', true));

-- Close gaps from lesson 19.10:
-- 1. Revoke TRUNCATE from both roles (RLS doesn't apply to TRUNCATE)
REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM connector_step06;
REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM neondb_owner;

-- 2. Ensure no SECURITY DEFINER functions are accessible to connector
-- (Migrations should create functions as SECURITY INVOKER if needed, or not grant EXECUTE to connector)

-- 3. Views: if any views are created later, they must be SECURITY INVOKER
-- ALTER VIEW view_name SET (security_invoker = true);

-- 4. Identical "not found" errors enforced in tool code (not SQL)
-- 5. Rows kept out of logs/errors enforced in tool code
-- 6. Hyperdrive query caching disabled (done in Hyperdrive config)