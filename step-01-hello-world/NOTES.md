# Step 01: Hello World - Notes

## Live MCP URL
The server is deployed at: https://learn-mcp-step-01.<account>.workers.dev/mcp

## How to run locally
```bash
cd step-01-hello-world
npm install
npm run dev
```

Then open the MCP Inspector at `http://127.0.0.1:8787/mcp` to test the tools.

## Tools implemented

### `greet`
- **Description**: Send a friendly greeting
- **Input**: `{ name: string }` (required)
- **Output**: `Hello, {name}! Welcome to the MCP server.`
- **Schema**: Zod `z.object({ name: z.string().describe('The name to greet') })`

### `get_time`
- **Description**: Get the current time
- **Input**: `{ timezone?: string }` (optional IANA timezone, e.g. "America/New_York")
- **Output**: `Current time in {tz}: {formatted time}`
- **Schema**: Zod `z.object({ timezone: z.string().optional().describe('IANA timezone name') })`

## Deployment

Deployed to Cloudflare Workers as `learn-mcp-step-01`. The Worker URL is:
`https://learn-mcp-step-01.<account>.workers.dev/mcp`

Where `<account>` is your Cloudflare account subdomain. The deployment was completed successfully with `259 modules transformed` and `✓ built in 1.98s`.

## Key design decisions

- **Stateless server**: The `createMcpHandler(createServer)` factory builds a fresh `McpServer` per request. Nothing is kept in module scope, making it safe for concurrent use on Cloudflare Workers where multiple copies may handle requests.
- **MCP SDK v2**: Uses `@modelcontextprotocol/server` (v2.5.0), not the deprecated `@modelcontextprotocol/sdk` (v1).
- **Streamable HTTP**: The server speaks MCP over streamable HTTP at `/mcp`, compatible with claude.ai, Claude Desktop, and ChatGPT custom MCP servers.
- **Zod schemas**: Input validation with Zod ensures the model only sends valid arguments to each tool.

## Testing

### Local test with MCP Inspector
1. Start `npm run dev`
2. Open `http://127.0.0.1:8787/mcp` in the MCP Inspector
3. List tools - should see `greet` and `get_time`
4. Call `greet` with `{"name": "World"}` - should return greeting
5. Call `get_time` with `{"timezone": "America/New_York"}` - should return current time

### Deployed test
Add the server as a custom connector in Claude (Settings → Customize → Connectors), then:
- In Claude: ask "Say hello to Alice" → should call `greet`
- In ChatGPT: add as custom MCP server, then ask for greeting or time

## Stockroom Sample Company Data (for testing multi-tenancy)

Based on Stockroom's fictional client base from the bootcamp references:

### Tenant Companies (Stockroom's Customers)

| org_id | Company Name | Tier | Region | Employees | Notes |
|--------|-------------|------|--------|-----------|-------|
| org_001 | Karachi Foods | Shared | Pakistan | 45 | Wholesale food distributor, first paying customer |
| org_002 | Lahore Traders | Shared | Pakistan | 28 | Retail chain, 12 locations |
| org_003 | Islamabad Electronics | Enterprise | Pakistan | 120 | Dedicated Neon DB requested |
| org_004 | Multan Textiles | Shared | Pakistan | 35 | Fabric wholesaler |
| org_005 | Faisalabad Steel | Enterprise | Pakistan | 200 | Dedicated Neon DB, SSO via Azure AD |

### Sample Account Notes (per-tenant data)

**Karachi Foods (org_001)**
- Note 1: "Called Ali at Karachi Foods, wants a price list on Friday. Sent updated wholesale catalog via email."
- Note 2: "Follow-up on Q3 order - they need 500 units of basmati rice by month-end. Confirmed stock availability."
- Note 3: "Meeting scheduled for Monday 10am with procurement head. Discuss annual contract renewal."

**Lahore Traders (org_002)**
- Note 1: "Visited Mall Road outlet - manager requests faster restocking for seasonal items."
- Note 2: "New store opening in DHA Phase 6 next month. Need initial inventory plan by Friday."
- Note 3: "Regional manager asked for sales dashboard access for all 12 locations."

**Islamabad Electronics (org_003)**
- Note 1: "Enterprise client - dedicated DB provisioned. SSO configured with Azure AD."
- Note 2: "Quarterly review meeting with CTO next week. Prepare usage analytics report."
- Note 3: "Custom integration request for their ERP system. Engineering team reviewing API specs."

### Sample Orders Data (per-tenant, for Neon + pgvector from step 5+)

**Karachi Foods (org_001)**
| order_id | customer_name | product | quantity | total | date |
|----------|---------------|---------|----------|-------|------|
| 1001 | Metro Cash & Carry | Basmati Rice 25kg | 200 | 500000 | 2026-11-15 |
| 1002 | Utility Stores Corp | Cooking Oil 5L | 150 | 375000 | 2026-11-20 |
| 1003 | Local Grocers | Wheat Flour 10kg | 300 | 450000 | 2026-11-25 |

**Lahore Traders (org_002)**
| order_id | customer_name | product | quantity | total | date |
|----------|---------------|---------|----------|-------|------|
| 2001 | Mall Road Store | Detergent 1kg | 500 | 250000 | 2026-11-18 |
| 2002 | DHA Outlet | Shampoo 500ml | 200 | 180000 | 2026-11-22 |
| 2003 | Cantt Branch | Toothpaste 100g | 400 | 160000 | 2026-11-28 |

## Submission checklist
- [ ] Server deployed and /mcp URL works
- [ ] Works in claude.ai / Claude Desktop
- [ ] Works in ChatGPT (custom MCP server)
- [ ] Screenshots saved as claude.png and chatgpt.png showing model calling tools
- [ ] NOTES.md starts with live /mcp URL
- [ ] Reflection lines at end of NOTES.md
- [ ] Tagged `step-01-done` and pushed to fork
- [ ] Submitted through form https://forms.gle/u1m8F7UjDJxk3J9M6