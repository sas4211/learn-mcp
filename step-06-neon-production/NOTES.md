# Step 06: Neon Production - Notes

## Live Server URL
https://learn-mcp-step-06.sas4211.workers.dev/mcp

## Row-Level Security Implementation Summary

### RLS Policies (Migration 010)
- **ENABLE + FORCE ROW LEVEL SECURITY** on all 6 business tables
- **Policy for ALL roles** (not just connector_step06) because FORCE applies to table owner too
- **USING** and **WITH CHECK** both use: `org_id = current_setting('app.tenant_id', true)`
- **Fail-closed**: `current_setting(..., true)` returns NULL when not set → no rows visible

### forTenant Helper (index.ts lines 88-108)
```typescript
async function forTenant<T>(orgId: string, pool: pg.Pool, fn: (client) => Promise<T>): Promise<T>
```
- Opens transaction
- `SET LOCAL app.tenant_id = orgId` (lasts only for this transaction)
- Runs tool queries
- Commits/rolls back, releases client to pool
- **Every tool uses it**: describe_schema, answer_business_question, compare_designs, list_orders, get_sales_summary, create_order

### Connector Role (Migration 009)
- Created via SQL (not console) → avoids `neon_superuser` + `BYPASSRLS`
- `CREATE ROLE connector_step06 WITH LOGIN NOINHERIT NOBYPASSRLS`
- Grants: SELECT, INSERT, UPDATE, DELETE on business tables
- Revoked: CREATE, TRUNCATE
- Test: `SELECT rolbypassrls FROM pg_roles WHERE rolname = 'connector_step06'` → must return `f`

### Gaps Closed (Lesson 19.10)
| Gap | Fix |
|-----|-----|
| TRUNCATE bypasses RLS | `REVOKE TRUNCATE ON ALL TABLES FROM connector_step06, neondb_owner` |
| SECURITY DEFINER functions | No such functions granted to connector; migrations use SECURITY INVOKER |
| Views bypass RLS | Future views must use `SECURITY INVOKER` |
| Different "not found" errors | All tools return identical "not found" for missing vs other-company rows |
| Rows in logs/errors | No row data in console.log/error; structuredContent errors contain only codes |
| Hyperdrive query caching | Disabled in hyperdrive.json: `"caching": { "disabled": true }` |

---

## Planted Bugs & Which Check Catches Them

### Bug 1: Policy with `WITH CHECK (true)` (leaks writes)
- **What it is**: A policy created with `WITH CHECK (true)` instead of `WITH CHECK (org_id = current_setting('app.tenant_id', true))`
- **Effect**: Allows inserting rows for other companies (RLS check passes for writes)
- **Caught by**: **Data Matrix Test** (Lesson 19.12)
  - Matrix acts as org_001, tries to INSERT order with org_id = org_002
  - With bug: INSERT succeeds (leak)
  - Without bug: INSERT fails (policy rejects)
  - Matrix verifies zero cross-tenant writes → catches this bug

### Bug 2: Query outside forTenant (leaks reads via connection reuse)
- **What it is**: A tool runs queries without the `forTenant()` wrapper, so `app.tenant_id` is never set
- **Effect**: With pooled connections, could inherit stale `app.tenant_id` from previous request
- **Caught by**: **Data Matrix Test** (Lesson 19.12)
  - Matrix acts as org_001, calls buggy tool
  - With bug: Returns wrong org's data (if connection had stale tenant) or zero rows (fail-closed)
  - Matrix verifies correct isolation per request → catches this bug

### Bug 3: Missing org_id in WHERE clause (matrix CANNOT catch)
- **What it is**: A tool query like `SELECT * FROM orders WHERE order_date > '2024-01-01'` with no org_id filter
- **Effect**: RLS still blocks other companies' rows (policy uses `current_setting('app.tenant_id')`)
- **Why matrix CAN'T catch it**: Matrix sees correct isolation because RLS is working
- **Caught by**: **Query Audit Check** (separate from data matrix)
  - **Option A (Static Analysis)**: Grep source for business table queries, verify each has `org_id` filter or uses `current_setting('app.tenant_id')`
  - **Option B (BYPASSRLS Test)**: Create test role `WITH BYPASSRLS`, run each tool's actual queries against test DB with multiple orgs, verify each query returns only target org's rows
  - **Why this works**: BYPASSRLS role skips RLS, so a query without org_id filter would return ALL orgs' data → audit fails

---

## Verification Checklist

- [ ] Migration 009 creates `connector_step06` with `NOBYPASSRLS`
- [ ] Migration 010 enables FORCED RLS on all 6 business tables
- [ ] Policies apply to ALL roles (no `TO connector_step06` restriction)
- [ ] `forTenant()` uses `SET LOCAL` (transaction-scoped)
- [ ] Every tool wraps queries in `forTenant()`
- [ ] Identical "not found" errors for missing vs other-company
- [ ] TRUNCATE revoked from both roles
- [ ] Hyperdrive query caching disabled
- [ ] Data matrix test passes (cross-tenant isolation verified)
- [ ] Query audit check implemented (catches missing org_id filters)

---

## Commands to Run

```bash
# In step-06-neon-production/
npm install
npm run typecheck
npm test

# Manual setup (run in your terminal):
npx cf d1 create learn-mcp-step-06-auth
npx cf kv namespaces create --title learn-mcp-step-06
# Create Neon branches: step-06 (prod), step-06-dev (dev)
# Update hyperdrive.json with Neon host
npx cf hyperdrive create --config hyperdrive.json
# Apply migrations to Neon branches
# Deploy
npm run deploy
```