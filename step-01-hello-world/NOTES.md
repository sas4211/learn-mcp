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

## Submission checklist
- [ ] Server deployed and /mcp URL works
- [ ] Works in claude.ai / Claude Desktop
- [ ] Works in ChatGPT (custom MCP server)
- [ ] Screenshots saved as claude.png and chatgpt.png showing model calling tools
- [ ] NOTES.md starts with live /mcp URL
- [ ] Reflection lines at end of NOTES.md
- [ ] Tagged `step-01-done` and pushed to fork
- [ ] Submitted through form https://forms.gle/u1m8F7UjDJxk3J9M6