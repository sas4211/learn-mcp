# Step 04: Adding Authorization with Cloudflare Workers OAuth Provider and D1 - Notes

## Live Server URL
https://learn-mcp-step-04.sas4211.workers.dev

## Summary

This step implements OAuth 2.1 authorization for the MCP server using **Cloudflare's native `@cloudflare/workers-oauth-provider`** with Cloudflare D1 as the database. The server supports multi-tenancy (each user belongs to a company/organization with a role) and protects the `/mcp` endpoint with bearer token validation.

## Migration from Better Auth

**Original issue**: Better Auth's MCP/CIMD/SSO plugins have Node.js dependencies (`node:crypto`, `node:fs`, `samlify`, `xml-crypto`, etc.) that are incompatible with Cloudflare Workers runtime, causing `/register`, `/authorize`, `/token`, `/.well-known/oauth-authorization-server` endpoints to return 404.

**Solution**: Migrated to `@cloudflare/workers-oauth-provider` which is designed for Workers and supports:
- MCP 2026-07-28 spec (CIMD, DCR fallback)
- Works natively in Workers runtime

## What Works

### Core Authentication
- **OAuth 2.1 with Cloudflare workers-oauth-provider**: MCP server acts as an OAuth resource server
- **CIMD (Client ID Metadata Documents)**: Preferred method per MCP 2026-07-28 spec ✅
- **Dynamic Client Registration (DCR)**: `/oauth/register` endpoint ✅
- **Authorization Code Flow with PKCE**: `/authorize`, `/oauth/token` endpoints ✅
- **OAuth Discovery Endpoints**: `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource` ✅
- **JWT-based access tokens**: Stateless, 1-hour token expiration ✅
- **Bearer token validation**: On every `/mcp` request with audience checking ✅
- **Refresh tokens**: 30-day expiry with rotation ✅
- **Client ID Metadata Document support**: CIMD for Claude/ChatGPT auto-registration ✅

### Multi-Tenancy
- **Organization plugin**: Every user belongs to a company with a role (`member` or `admin`) ✅
- **Personal company created on first sign-in**: Each user gets their own org ✅
- **Org-scoped notes**: Keys prefixed as `org:<orgId>:user:<userId>:note:<noteId>` ✅
- **Per-request role check**: Role looked up from verified token on every call ✅

### Tools
| Tool | Description | Access |
|------|-------------|--------|
| `list_notes` | List notes for your company | All users |
| `get_note` | Get a single note | All users |
| `create_note` | Create a new note | All users |
| `delete_note` | Delete a note | All users |
| `list_company_members` | List company members | **Admin only** (403 for members) |

### Resources & Prompts
- Notes as resources at `note://{id}`
- `summarize_notes` prompt with optional tag filtering

### Infrastructure
- **KV namespace**: `learn-mcp-step-04` (ID: `29a7cb9afcb94aaab06572b91973417c`) - used for both notes and OAuth state
- **D1 database**: `learn-mcp-step-04-auth` (ID: `676c211f-e1b9-4b32-a520-c108dfa85e96`) - users, sessions, OAuth clients, tokens, tenant IdP configs
- **Worker**: `learn-mcp-step-04` deployed to `https://learn-mcp-step-04.sas4211.workers.dev`
- **Secret**: `OAUTH_SECRET` configured via `cf workers secrets update`

## OAuth 2.1 Endpoints Now Working

- ✅ `/.well-known/oauth-authorization-server` - Returns CIMD-enabled metadata
- ✅ `/.well-known/oauth-protected-resource` - Returns protected resource metadata  
- ✅ `/oauth/register` - Dynamic Client Registration
- ✅ `/oauth/token` - Token exchange endpoint
- ✅ `/authorize` - Authorization consent page
- ✅ `/mcp` - MCP endpoint (Bearer token protected)

## Connecting from Clients

### Claude / ChatGPT / Claude Desktop
1. Enter the base URL: `https://learn-mcp-step-04.sas4211.workers.dev`
2. Client uses CIMD (Client ID Metadata Document) to register automatically
3. User completes OAuth consent
4. Tools available: `list_notes`, `create_note`, `get_note`, `delete_note`, `list_company_members` (admin)

## Tests
- ✅ Typecheck passes
- ✅ All 37 tests pass