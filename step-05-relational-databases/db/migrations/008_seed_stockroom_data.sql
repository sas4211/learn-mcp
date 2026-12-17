-- Migration 008: Seed Stockroom sample data
-- Populates the normalized tables with realistic sample data for the 5 tenant companies
-- Run AFTER 000-007 (tables and constraints must exist first)

-- ============================================================================
-- KARACHI FOODS (org_001) - Wholesale food distributor
-- ============================================================================

-- Categories
INSERT INTO categories (org_id, name, description) VALUES
  ('org_001', 'Rice & Grains', 'Basmati, jasmine, and specialty rice varieties'),
  ('org_001', 'Cooking Oils', 'Vegetable, sunflower, and olive oils'),
  ('org_001', 'Flour & Baking', 'Wheat flour, gram flour, and baking essentials'),
  ('org_001', 'Spices', 'Whole and ground spices for wholesale')
ON CONFLICT (org_id, name) DO NOTHING;

-- Products
INSERT INTO products (org_id, name, category_id, current_price) VALUES
  ('org_001', 'Basmati Rice 25kg', (SELECT category_id FROM categories WHERE org_id = 'org_001' AND name = 'Rice & Grains'), 2500.00),
  ('org_001', 'Cooking Oil 5L', (SELECT category_id FROM categories WHERE org_id = 'org_001' AND name = 'Cooking Oils'), 2500.00),
  ('org_001', 'Wheat Flour 10kg', (SELECT category_id FROM categories WHERE org_id = 'org_001' AND name = 'Flour & Baking'), 1500.00),
  ('org_001', 'Cumin Seeds 1kg', (SELECT category_id FROM categories WHERE org_id = 'org_001' AND name = 'Spices'), 800.00)
ON CONFLICT (org_id, name) DO NOTHING;

-- Customers
INSERT INTO customers (org_id, name, email, city) VALUES
  ('org_001', 'Metro Cash & Carry', 'procurement@metro.pk', 'Karachi'),
  ('org_001', 'Utility Stores Corp', 'buying@utilitystores.pk', 'Islamabad'),
  ('org_001', 'Local Grocers', 'orders@localgrocers.pk', 'Lahore')
ON CONFLICT (org_id, email) DO NOTHING;

-- Orders & Order Items
WITH ord AS (
  INSERT INTO orders (org_id, customer_id, order_date, status)
  SELECT 'org_001', c.customer_id, '2026-11-15', 'delivered'
  FROM customers c WHERE c.org_id = 'org_001' AND c.name = 'Metro Cash & Carry'
  RETURNING order_id
)
INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price)
SELECT 'org_001', o.order_id, p.product_id, 200, 2500.00
FROM ord o, products p WHERE p.org_id = 'org_001' AND p.name = 'Basmati Rice 25kg';

WITH ord AS (
  INSERT INTO orders (org_id, customer_id, order_date, status)
  SELECT 'org_001', c.customer_id, '2026-11-20', 'delivered'
  FROM customers c WHERE c.org_id = 'org_001' AND c.name = 'Utility Stores Corp'
  RETURNING order_id
)
INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price)
SELECT 'org_001', o.order_id, p.product_id, 150, 2500.00
FROM ord o, products p WHERE p.org_id = 'org_001' AND p.name = 'Cooking Oil 5L';

WITH ord AS (
  INSERT INTO orders (org_id, customer_id, order_date, status)
  SELECT 'org_001', c.customer_id, '2026-11-25', 'delivered'
  FROM customers c WHERE c.org_id = 'org_001' AND c.name = 'Local Grocers'
  RETURNING order_id
)
INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price)
SELECT 'org_001', o.order_id, p.product_id, 300, 1500.00
FROM ord o, products p WHERE p.org_id = 'org_001' AND p.name = 'Wheat Flour 10kg';

-- ============================================================================
-- LAHORE TRADERS (org_002) - Retail chain, 12 locations
-- ============================================================================

-- Categories
INSERT INTO categories (org_id, name, description) VALUES
  ('org_002', 'Detergents', 'Laundry and cleaning detergents'),
  ('org_002', 'Personal Care', 'Shampoo, toothpaste, soaps'),
  ('org_002', 'Household', 'General household supplies')
ON CONFLICT (org_id, name) DO NOTHING;

-- Products
INSERT INTO products (org_id, name, category_id, current_price) VALUES
  ('org_002', 'Detergent 1kg', (SELECT category_id FROM categories WHERE org_id = 'org_002' AND name = 'Detergents'), 500.00),
  ('org_002', 'Shampoo 500ml', (SELECT category_id FROM categories WHERE org_id = 'org_002' AND name = 'Personal Care'), 900.00),
  ('org_002', 'Toothpaste 100g', (SELECT category_id FROM categories WHERE org_id = 'org_002' AND name = 'Personal Care'), 400.00)
ON CONFLICT (org_id, name) DO NOTHING;

-- Customers
INSERT INTO customers (org_id, name, email, city) VALUES
  ('org_002', 'Mall Road Store', 'manager@mallroad.pk', 'Lahore'),
  ('org_002', 'DHA Outlet', 'manager@dhaoutlet.pk', 'Lahore'),
  ('org_002', 'Cantt Branch', 'manager@canttbranch.pk', 'Rawalpindi')
ON CONFLICT (org_id, email) DO NOTHING;

-- Orders & Order Items
WITH ord AS (
  INSERT INTO orders (org_id, customer_id, order_date, status)
  SELECT 'org_002', c.customer_id, '2026-11-18', 'delivered'
  FROM customers c WHERE c.org_id = 'org_002' AND c.name = 'Mall Road Store'
  RETURNING order_id
)
INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price)
SELECT 'org_002', o.order_id, p.product_id, 500, 500.00
FROM ord o, products p WHERE p.org_id = 'org_002' AND p.name = 'Detergent 1kg';

WITH ord AS (
  INSERT INTO orders (org_id, customer_id, order_date, status)
  SELECT 'org_002', c.customer_id, '2026-11-22', 'delivered'
  FROM customers c WHERE c.org_id = 'org_002' AND c.name = 'DHA Outlet'
  RETURNING order_id
)
INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price)
SELECT 'org_002', o.order_id, p.product_id, 200, 900.00
FROM ord o, products p WHERE p.org_id = 'org_002' AND p.name = 'Shampoo 500ml';

WITH ord AS (
  INSERT INTO orders (org_id, customer_id, order_date, status)
  SELECT 'org_002', c.customer_id, '2026-11-28', 'delivered'
  FROM customers c WHERE c.org_id = 'org_002' AND c.name = 'Cantt Branch'
  RETURNING order_id
)
INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price)
SELECT 'org_002', o.order_id, p.product_id, 400, 400.00
FROM ord o, products p WHERE p.org_id = 'org_002' AND p.name = 'Toothpaste 100g';

-- ============================================================================
-- ISLAMABAD ELECTRONICS (org_003) - Enterprise tier
-- ============================================================================

-- Categories
INSERT INTO categories (org_id, name, description) VALUES
  ('org_003', 'Laptops', 'Business and consumer laptops'),
  ('org_003', 'Accessories', 'Cables, bags, peripherals'),
  ('org_003', 'Monitors', 'Office and gaming monitors')
ON CONFLICT (org_id, name) DO NOTHING;

-- Products
INSERT INTO products (org_id, name, category_id, current_price) VALUES
  ('org_003', 'ThinkPad X1 Carbon', (SELECT category_id FROM categories WHERE org_id = 'org_003' AND name = 'Laptops'), 250000.00),
  ('org_003', 'USB-C Hub 7-in-1', (SELECT category_id FROM categories WHERE org_id = 'org_003' AND name = 'Accessories'), 8500.00),
  ('org_003', '27" 4K Monitor', (SELECT category_id FROM categories WHERE org_id = 'org_003' AND name = 'Monitors'), 85000.00)
ON CONFLICT (org_id, name) DO NOTHING;

-- Customers
INSERT INTO customers (org_id, name, email, city) VALUES
  ('org_003', 'TechCorp Solutions', 'procurement@techcorp.pk', 'Islamabad'),
  ('org_003', 'Digital Pakistan Ltd', 'it@digitalpak.pk', 'Islamabad'),
  ('org_003', 'GovTech Authority', 'purchasing@govtech.pk', 'Islamabad')
ON CONFLICT (org_id, email) DO NOTHING;

-- Orders
WITH ord AS (
  INSERT INTO orders (org_id, customer_id, order_date, status)
  SELECT 'org_003', c.customer_id, '2026-11-10', 'delivered'
  FROM customers c WHERE c.org_id = 'org_003' AND c.name = 'TechCorp Solutions'
  RETURNING order_id
)
INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price)
SELECT 'org_003', o.order_id, p.product_id, 10, 250000.00
FROM ord o, products p WHERE p.org_id = 'org_003' AND p.name = 'ThinkPad X1 Carbon';

WITH ord AS (
  INSERT INTO orders (org_id, customer_id, order_date, status)
  SELECT 'org_003', c.customer_id, '2026-11-15', 'delivered'
  FROM customers c WHERE c.org_id = 'org_003' AND c.name = 'Digital Pakistan Ltd'
  RETURNING order_id
)
INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price)
SELECT 'org_003', o.order_id, p.product_id, 50, 8500.00
FROM ord o, products p WHERE p.org_id = 'org_003' AND p.name = 'USB-C Hub 7-in-1';

-- ============================================================================
-- MULTAN TEXTILES (org_004) - Fabric wholesaler
-- ============================================================================

-- Categories
INSERT INTO categories (org_id, name, description) VALUES
  ('org_004', 'Cotton Fabric', 'Cotton and cotton-blend fabrics by the meter'),
  ('org_004', 'Synthetic Fabric', 'Polyester, nylon, and blended synthetics'),
  ('org_004', 'Notions', 'Thread, buttons, zippers, elastic')
ON CONFLICT (org_id, name) DO NOTHING;

-- Products
INSERT INTO products (org_id, name, category_id, current_price) VALUES
  ('org_004', 'Cotton Poplin 1m', (SELECT category_id FROM categories WHERE org_id = 'org_004' AND name = 'Cotton Fabric'), 850.00),
  ('org_004', 'Polyester Blend 1m', (SELECT category_id FROM categories WHERE org_id = 'org_004' AND name = 'Synthetic Fabric'), 450.00),
  ('org_004', 'Thread Cone 5000m', (SELECT category_id FROM categories WHERE org_id = 'org_004' AND name = 'Notions'), 350.00)
ON CONFLICT (org_id, name) DO NOTHING;

-- Customers
INSERT INTO customers (org_id, name, email, city) VALUES
  ('org_004', 'Fashion House Multan', 'orders@fashionhouse.pk', 'Multan'),
  ('org_004', 'Garment Exporters', 'buying@garmentexp.pk', 'Faisalabad'),
  ('org_004', 'Uniform Suppliers', 'procurement@uniformsup.pk', 'Lahore')
ON CONFLICT (org_id, email) DO NOTHING;

-- Orders
WITH ord AS (
  INSERT INTO orders (org_id, customer_id, order_date, status)
  SELECT 'org_004', c.customer_id, '2026-11-05', 'delivered'
  FROM customers c WHERE c.org_id = 'org_004' AND c.name = 'Fashion House Multan'
  RETURNING order_id
)
INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price)
SELECT 'org_004', o.order_id, p.product_id, 500, 850.00
FROM ord o, products p WHERE p.org_id = 'org_004' AND p.name = 'Cotton Poplin 1m';

-- ============================================================================
-- FAISALABAD STEEL (org_005) - Enterprise tier
-- ============================================================================

-- Categories
INSERT INTO categories (org_id, name, description) VALUES
  ('org_005', 'Structural Steel', 'I-beams, channels, angles'),
  ('org_005', 'Sheet Metal', 'Galvanized, stainless, cold-rolled sheets'),
  ('org_005', 'Fasteners', 'Bolts, nuts, washers, anchors')
ON CONFLICT (org_id, name) DO NOTHING;

-- Products
INSERT INTO products (org_id, name, category_id, current_price) VALUES
  ('org_005', 'I-Beam 200mm', (SELECT category_id FROM categories WHERE org_id = 'org_005' AND name = 'Structural Steel'), 185000.00),
  ('org_005', 'Galvanized Sheet 2mm', (SELECT category_id FROM categories WHERE org_id = 'org_005' AND name = 'Sheet Metal'), 45000.00),
  ('org_005', 'M16 Bolt Pack 100pc', (SELECT category_id FROM categories WHERE org_id = 'org_005' AND name = 'Fasteners'), 8500.00)
ON CONFLICT (org_id, name) DO NOTHING;

-- Customers
INSERT INTO customers (org_id, name, email, city) VALUES
  ('org_005', 'Construction Co. Faisalabad', 'projects@constructfsd.pk', 'Faisalabad'),
  ('org_005', 'Industrial Builders Ltd', 'procurement@indbuild.pk', 'Lahore'),
  ('org_005', 'Infrastructure Authority', 'purchasing@infra.pk', 'Islamabad')
ON CONFLICT (org_id, email) DO NOTHING;

-- Orders
WITH ord AS (
  INSERT INTO orders (org_id, customer_id, order_date, status)
  SELECT 'org_005', c.customer_id, '2026-11-12', 'delivered'
  FROM customers c WHERE c.org_id = 'org_005' AND c.name = 'Construction Co. Faisalabad'
  RETURNING order_id
)
INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price)
SELECT 'org_005', o.order_id, p.product_id, 20, 185000.00
FROM ord o, products p WHERE p.org_id = 'org_005' AND p.name = 'I-Beam 200mm';

-- ============================================================================
-- Comments: This seed data matches the Stockroom sample companies from step-01
-- Each company's data is isolated by org_id (tenant isolation)
-- Enterprise companies (org_003, org_005) would use dedicated Neon databases in production