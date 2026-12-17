-- Migration 000: Create organizations table (tenant registry)
-- Each row is a tenant company (Stockroom's customers).
-- Every business table has org_id FK to this table.

CREATE TABLE IF NOT EXISTS organizations (
  org_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('shared', 'enterprise')),
  region TEXT NOT NULL,
  employees INTEGER NOT NULL DEFAULT 0,
  neon_database_id TEXT, -- For enterprise: dedicated Neon database ID
  sso_issuer TEXT,       -- For enterprise: OIDC/SAML issuer URL
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

-- Comment: Tenant registry. Every company that uses Stockroom gets a row here.
-- - org_id: Stable identifier used as FK in all business tables
-- - tier: 'shared' (row-level security) or 'enterprise' (dedicated Neon DB)
-- - neon_database_id: For enterprise tier, the dedicated Neon database
-- - sso_issuer: For enterprise tier, the IdP issuer for SSO

-- Seed Stockroom's 5 customer companies
INSERT INTO organizations (org_id, name, tier, region, employees, neon_database_id, sso_issuer) VALUES
  ('org_001', 'Karachi Foods', 'shared', 'Pakistan', 45, NULL, NULL),
  ('org_002', 'Lahore Traders', 'shared', 'Pakistan', 28, NULL, NULL),
  ('org_003', 'Islamabad Electronics', 'enterprise', 'Pakistan', 120, 'neon-db-isb-electronics', 'https://login.microsoftonline.com/isb-electronics.com/v2.0'),
  ('org_004', 'Multan Textiles', 'shared', 'Pakistan', 35, NULL, NULL),
  ('org_005', 'Faisalabad Steel', 'enterprise', 'Pakistan', 200, 'neon-db-fsd-steel', 'https://login.microsoftonline.com/fsd-steel.com/v2.0')
ON CONFLICT (org_id) DO NOTHING;

-- Index for tenant lookups
CREATE INDEX IF NOT EXISTS idx_organizations_tier ON organizations(tier);