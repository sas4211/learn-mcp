# Step 04 Notes: Cloudflare workers-oauth-provider with Enterprise-Managed Authorization

## Migration from Better Auth to Cloudflare workers-oauth-provider

This step replaces Better Auth with Cloudflare's native `@cloudflare/workers-oauth-provider` library, which is designed for Cloudflare Workers runtime and supports the MCP 2026-07-28 specification (CIMD, DCR, proper OAuth endpoints).

### Key Changes

1. **Removed Better Auth dependencies**: `better-auth`, `@better-auth/mcp`, `@better-auth/cimd`, `@better-auth/sso`, `better-call`, `kysely`
2. **Added Cloudflare OAuth provider**: `@cloudflare/workers-oauth-provider` v1.x, `@cloudflare/agents`
3. **Upgraded to zod v4**: Required by MCP SDK v2
4. **D1-backed user/session storage**: Custom schema with `users`, `sessions`, `tenant_idp_configs` tables
5. **Multi-tenancy**: Every user belongs to an organization (tenant) with role-based access

## Enterprise-Managed Authorization (EMA/ID-JAG) vs SSO

### What is SSO (Single Sign-On)?
- **Traditional SSO**: User authenticates once at an Identity Provider (IdP) and gets access to multiple applications
- **Better Auth's SSO plugin**: Added OIDC/SAML providers so users could "Sign in with Google/Microsoft/Okta" via redirect flow
- **Flow**: User → Authorization Server → IdP (redirect) → Authorization Server → MCP Client → MCP Server

### What is EMA/ID-JAG (Enterprise-Managed Authorization)?
- **MCP-specific extension**: Allows enterprises to use their own IdP without redirect flows
- **ID-JAG (Identity JWT Assertion Grant)**: RFC 7523 JWT Bearer grant type with enterprise claims
- **Flow**: Enterprise IdP → Issues ID-JAG (short-lived JWT) → MCP Client presents ID-JAG to Token Endpoint → Authorization Server validates → Issues access token
- **No redirects**: The user authenticates at their IdP once; the MCP client gets an assertion and exchanges it directly

### Key Differences

| Aspect | SSO (Redirect Flow) | EMA/ID-JAG (Assertion Flow) |
|--------|---------------------|------------------------------|
| User interaction | Browser redirect to IdP | No browser interaction needed |
| Token exchange | Authorization code → Access token | ID-JAG assertion → Access token |
| Client type | Confidential clients (with secret) | Public clients OK (CIMD-registered) |
| Enterprise control | IdP config at AS level | Per-tenant IdP config via dynamic resolver |
| MCP integration | Generic OAuth | MCP-specific (resource-aware, scope-aware) |

## How Our Auth Server Accepts an ID-JAG

The `enterpriseManagedAuthorization` option in `auth.ts` configures two callbacks:

### 1. `trustedIssuers` Resolver
```typescript
trustedIssuers: async ({ iss, env }) => {
  // Look up tenant's configured IdP by issuer
  const config = await getTenantIdpConfig(iss, env);
  if (!config) return null;

  return {
    issuer: config.issuer,
    jwksUri: config.jwksUri,
    audience: "https://learn-mcp-step-04.sas4211.workers.dev",
    algorithms: ["RS256"],
  };
}
```

**Validation performed by the AS:**
- ✅ Signature verification against IdP's JWKS (fetched from `jwksUri`)
- ✅ Issuer (`iss`) matches configured tenant issuer
- ✅ Audience (`aud`) matches our resource or AS issuer
- ✅ Client ID (`client_id`) matches the presenting OAuth client
- ✅ Expiry (`exp`) and issued-at (`iat`) within clock skew tolerance
- ✅ Assertion lifetime ≤ `maxAssertionLifetimeSeconds` (default 300s)
- ✅ Unique JTI (replay protection)
- ✅ Required claims present (`sub`, `resource`, `scope`)

### 2. `mapClaims` Mapper
```typescript
mapClaims: async ({ claims, clientInfo, resource, requestedScope, env }) => {
  // 1. Look up tenant by issuer
  const tenantConfig = await getTenantIdpConfig(claims.iss, env);
  
  // 2. Find or create user from ID-JAG subject/email
  const user = await findOrCreateUserFromIdJag(claims, tenantConfig, env);
  
  // 3. Create session for subsequent authorization code flows
  const sessionId = await createSession(user.userId, env.AUTH_DB);
  
  // 4. Return token data
  return {
    userId: user.userId,
    scope: requestedScope,
    metadata: { enterprise: true, idpIssuer: claims.iss, ... },
    props: { userId, organizationId, role, email, enterprise: true, sessionId },
    accessTokenTTL: 3600,
  };
}
```

**Mapping logic:**
- `sub` → Local `userId` (encoded to avoid `:` conflicts)
- `email` claim → Match existing user or just-in-time provision
- `iss` → Tenant's `organizationId` (multi-tenancy boundary)
- `resource` claim → Validated against our MCP resource URL
- Requested scopes → Downscoped to assertion's `scope` claim if present

## Database Schema for EMA

```sql
-- Tenant IdP configurations (per organization)
CREATE TABLE tenant_idp_configs (
  issuer TEXT PRIMARY KEY,           -- IdP issuer URL (e.g., https://idp.company.com)
  jwks_uri TEXT NOT NULL,            -- IdP JWKS endpoint
  organization_id TEXT NOT NULL,     -- Our internal org ID
  algorithms TEXT DEFAULT '["RS256"]', -- Allowed signing algorithms
  created_at TEXT DEFAULT (datetime('now'))
);

-- Users (existing, with org_id for multi-tenancy)
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  role TEXT DEFAULT 'member',
  organization_id TEXT NOT NULL,
  password_hash TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Sessions (for cookie-based auth code flows)
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);
```

## SSO + OAuth Sign-In Integration

In this implementation, both flows coexist:

1. **Authorization Code Flow** (standard OAuth): User signs in via our login page → gets session cookie → subsequent `/authorize` requests auto-complete
2. **EMA/ID-JAG Flow** (enterprise): Client presents ID-JAG → gets access token directly, no redirect

Both flows produce access tokens with the same `props` structure (`userId`, `organizationId`, `role`, `email`), so MCP tools work identically regardless of how the user authenticated.

## Better Auth EMA Support?

As of this writing, **Better Auth does not yet support MCP Enterprise-Managed Authorization (ID-JAG)**. The `@better-auth/mcp` and `@better-auth/cimd` plugins implement the authorization code flow and CIMD, but not the JWT Bearer grant with ID-JAG validation.

Cloudflare's `workers-oauth-provider` v1.x is currently the only MCP-compatible library with native EMA/ID-JAG support designed for Workers runtime.

## Deployment Notes

- Requires `global_fetch_strictly_public` compatibility flag for CIMD
- Requires KV namespace binding (`OAUTH_KV`) for OAuth state
- Requires D1 database binding (`AUTH_DB`) for users/sessions/tenant configs
- Worker name: `learn-mcp-step-04`
- MCP endpoint: `https://learn-mcp-step-04.sas4211.workers.dev/mcp`
- OAuth endpoints: `/authorize`, `/oauth/token`, `/oauth/register`
- Discovery: `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`
