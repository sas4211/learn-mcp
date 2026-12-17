# Step 05: Relational Databases - Notes

## Live Server URL
https://learn-mcp-step-05.sas4211.workers.dev/mcp

## Summary

This step connects the MCP server to **Neon serverless Postgres** for business data, while keeping auth in Cloudflare D1. The sales schema is normalized (1NF → 3NF) with row-level security by `org_id`. Read-only tools expose the schema and answer parameterized business questions.

## Database Schema (Neon)

### Core Tables (normalized)
| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `organizations` | Tenant registry (5 Stockroom customers) | `org_id` (PK), `name`, `tier` (shared/enterprise), `region`, `employees` |
| `categories` | Product categories per org | `category_id` (PK), `org_id`, `name` |
| `products` | Product catalog per org | `product_id` (PK), `org_id`, `name`, `category_id`, `current_price` |
| `customers` | Customers per org | `customer_id` (PK), `org_id`, `name`, `email`, `city` |
| `orders` | Orders per org | `order_id` (PK), `org_id`, `customer_id`, `order_date`, `status` |
| `order_items` | Line items with sale price (copy-on-purpose) | `item_id` (PK), `org_id`, `order_id`, `product_id`, `quantity`, `unit_price` |

### Staging Table (for normalization practice)
| Table | Purpose |
|-------|---------|
| `staging.flat_sales` | Flat spreadsheet import with deliberate anomalies (duplicate rows, multi-product cells, same customer different cities) |

### Row-Level Security
Every business table has `org_id` FK → `organizations(org_id)`. Tools scope queries to the signed-in user's `org_id` from the verified token.

## Sample Data (5 Stockroom Customer Companies)

### Tenant Registry
| org_id | Company | Tier | Region | Employees | Notes |
|--------|---------|------|--------|-----------|-------|
| org_001 | Karachi Foods | shared | Pakistan | 45 | Wholesale food distributor |
| org_002 | Lahore Traders | shared | Pakistan | 28 | Retail chain, 12 locations |
| org_003 | Islamabad Electronics | enterprise | Pakistan | 120 | Dedicated Neon DB, Azure AD SSO |
| org_004 | Multan Textiles | shared | Pakistan | 35 | Fabric wholesaler |
| org_005 | Faisalabad Steel | enterprise | Pakistan | 200 | Dedicated Neon DB, Azure AD SSO |

### Sample Data Per Tenant
- **Karachi Foods (org_001)**: 4 categories, 4 products, 3 customers, 3 orders (Basmati Rice, Cooking Oil, Wheat Flour)
- **Lahore Traders (org_002)**: 3 categories, 3 products, 3 customers, 3 orders (Detergent, Shampoo, Toothpaste)
- **Islamabad Electronics (org_003)**: 3 categories, 3 products, 3 customers, 2 orders (ThinkPad, USB-C Hub)
- **Multan Textiles (org_004)**: 3 categories, 3 products, 3 customers, 1 order (Cotton Poplin)
- **Faisalabad Steel (org_005)**: 3 categories, 3 products, 3 customers, 1 order (I-Beam)

## Tools Implemented

| Tool | Description | Parameters |
|------|-------------|------------|
| `describe_schema` | Describe normalized tables, columns, PKs, FKs | `{}` |
| `answer_business_question` | Answer fixed sales question | `{ question: enum(monthly_revenue, top_products, best_customers, revenue_by_category, orders_by_month, average_order_value, city_sales, repeat_customers, product_revenue, monthly_customers) }` |
| `compare_designs` | Compare flat vs normalized for a question + anomalies | `{ question: enum(monthly_revenue, top_products, best_customers) }` |

## Prompts

| Prompt | Description |
|--------|-------------|
| `explain_schema` | Ask model to explain tables, keys, normal forms, unit_price copy-on-purpose rule |

## Migration Files (db/migrations/)
1. `000_create_organizations.sql` - Tenant registry + 5 Stockroom companies
2. `001_create_staging.sql` - Flat sales table with deliberate anomalies
3. `002_create_customers.sql` - 1NF: customer table
4. `003_create_categories.sql` - 2NF: categories table
5. `004_create_products.sql` - Products table (catalog price)
6. `005_create_orders.sql` - Orders table
6. `006_create_order_items.sql` - Order items (sale price = copy-on-purpose)
7. `007_hardening.sql` - Indexes, scoped uniqueness, CHECK constraints
8. `008_seed_stockroom_data.sql` - **Seed data for all 5 companies** (new)

## Deployment
- Neon branch: `step-05` (created from step-04 branch)
- `NEON_DB_URL` secret set via `cf workers secrets update NEON_DB_URL`
- D1: `learn-mcp-step-05-auth` for auth only
- Worker: `learn-mcp-step-05` deployed to Cloudflare

## Tests
- Typecheck passes
- Tests pass (describe_schema, answer_business_question, compare_designs)

## Key Design Decisions
- **Neon for business data, D1 for auth only** — separation of concerns
- **Normalized schema (1NF→3NF)** — taught through migrations and compare_designs tool
- **Copy-on-purpose** — `order_items.unit_price` records sale price, independent of `products.current_price`
- **org_id on every row** — tenant isolation at the database level
- **Read-only tools** — parameterized SQL, no dynamic queries, safe for model to call