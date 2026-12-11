# Step 02: Tool Design - Notes

## Live MCP URL
The server is deployed at: https://learn-mcp-step-02.<account>.workers.dev/mcp

## How to run locally
```bash
cd step-02-tool-design
npm install
npm run dev
```

Then open the MCP Inspector at `http://127.0.0.1:8787/mcp` to test the tools.

### `list_notes`
- **Description**: List all notes, optionally filtered by cursor and limit. Returns a page of notes with pagination cursor for the next request.
- **Input**: `{ cursor?: string, limit?: number }` (optional cursor for pagination, limit 1-100, default 20)
- **Output**: `Found N notes.` (human-readable) + structured list of notes with IDs, titles, creation dates
- **Schema**: Zod `z.object({ cursor: z.string().optional().cursor(), limit: z.number().int().positive().optional().default(20).max(100) })`
- **Annotations**: `readOnlyHint: true` - read-only operation, safe for hosts to call without confirmation
  - **How Claude/ChatGPT use it**: Both hosts recognize `readOnlyHint: true` and will not show confirmation prompts before calling this tool. They know it doesn't change data, so the user risk is low.
- **When to use**: "Show me my notes" or "What notes do I have?"

### `get_note`
- **Description**: Get a single note by its UUID ID. Returns the full note title, body, and metadata.
- **Input**: `{ id: string }` (required, UUID format note ID)
- **Output**: `Note: {title}` (human-readable) + full note object in structuredContent
- **Schema**: Zod `z.object({ id: z.string().uuid().describe('The note ID (UUID format)') })`
- **Annotations**: `readOnlyHint: true` - read-only, safe for hosts
  - **How Claude/ChatGPT use it**: Both hosts recognize `readOnlyHint: true` and will not show confirmation prompts. They know the tool only reads data, so the user can safely call it without risk of accidental data modification.
- **When to use**: "Show me the note with ID abc-123" or "Get note details"

### `create_note`
- **Description**: Create a new note with a title and optional body. The model should use this when users ask to save something or record information.
- **Input**: `{ title: string, body?: string, user_id?: string }` (title required 1-200 chars, body optional, user_id optional)
- **Output**: `Note created: "{title}"` (human-readable) + full note object in structuredContent
- **Schema**: Zod `z.object({ title: z.string().min(1).max(200).describe('Note title (1-200 chars)'), body: z.string().optional().describe('Note body (optional, markdown supported)'), user_id: z.string().optional().describe('User ID who created the note') })`
- **Annotations**: 
  - `destructiveHint: false` - creates data but is not destructive in the sense of deleting user data or causing safety concerns; hosts may still show a confirmation prompt on first use, but many will allow it without prompt since it's not "destructive" (no data loss risk).
  - `readOnlyHint: false` - explicitly acknowledges this tool writes data.
  - **How Claude/ChatGPT use it**: Both hosts recognize `destructiveHint: false` and will not require a confirmation prompt before calling (they reserve confirmation prompts for tools with `destructiveHint: true`). The `readOnlyHint: false` annotation tells hosts this is not a read-only operation, but since it's not destructive, no confirmation is required. Hosts may still show a subtle "this tool creates data" hint, but it won't block the call.
- **When to use**: "Create a note about my meeting with Karachi Foods" or "Save this reminder"

### `delete_note`
- **Description**: Delete a note by its UUID ID. Hosts should use confirmation prompts when this tool is called due to `destructiveHint: true`.
- **Input**: `{ id: string }` (required, UUID format note ID to delete)
- **Output**: `Note {id} deleted successfully.` (human-readable) + structured success result
- **Schema**: Zod `z.object({ id: z.string().uuid().describe('The note ID to delete (UUID format)') })`
- **Annotations**: 
  - `destructiveHint: true` - tool modifies data (deletes notes). This is the key annotation hosts use to decide whether to show a confirmation prompt before calling the tool.
  - `readOnlyHint: false` - changes data, so hosts know this is not a read-only operation.
  - **How Claude/ChatGPT use it**: Both hosts recognize `destructiveHint: true` and will show a confirmation prompt (e.g., "This tool will delete a note. Are you sure?") before executing the tool call. The user must explicitly confirm, preventing accidental data loss. If the user declines, the host will not call the tool. This is the primary mechanism for user protection against unintended data deletion.
- **When to use**: "Delete the note with ID abc-123" or "Remove that meeting note"

## Why Workers KV, not Worker memory?

- **Stateless Workers**: Cloudflare may run many copies of your Worker. A note kept in one copy's memory is missing in another copy. This is the #1 reason notes disappear after deploy (practice question #4 in step 02).
- **KV is shared every copy**: Workers KV is a key-value store readable from every copy of your Worker. A write in Karachi is visible in London (eventually, within ~60 seconds).
- **Memory loses on deploy**: Module scope is bundled once per deploy. After `cf deploy`, the Map/Object in memory is gone. KV persists across deploys.
- **KV eventually consistent**: A write can take up to a minute to reach all regions, but this suits notes perfectly. Business data needs strong consistency (Durable Objects, D1, Neon), but notes are read-mostly and tolerate slight staleness.

**KV namespace setup:**
- KV namespace `learn-mcp-step-02-notes` created with ID: `11f6656d5de9422d946913beb70bf4d8`
- The binding `NOTES` is bound to this namespace in `cloudflare.config.ts`
- Run `cf kv namespaces create learn-mcp-step-02-notes` in your Cloudflare account (already done)
- Note: KV is eventually consistent - a write can take up to a minute to propagate to all regions

## Key design decisions

- **Stateless server**: The `createMcpHandler(createServer)` factory builds a fresh `McpServer` per request. Nothing is kept in module scope, making it safe for concurrent use on Cloudflare Workers where multiple copies may handle requests.
- **MCP SDK v2**: Uses `@modelcontextprotocol/server` (v2.5.0), not the deprecated `@modelcontextprotocol/sdk` (v1).
- **Streamable HTTP**: The server speaks MCP over streamable HTTP at `/mcp`, compatible with claude.ai, Claude Desktop, and ChatGPT custom MCP servers.
- **Zod schemas**: Input validation with Zod ensures the model only sends valid arguments to each tool.
- **One Zod schema = type + runtime + JSON Schema**: Single source of truth gives TypeScript type, runtime check, and listed JSON Schema from that schema - they can't drift apart.
- **Structured content + text summary**: Machine-readable JSON for code/ UI readers, plus short human-readable text for the model and user.
- **Tool annotations**: `readOnlyHint` and `destructiveHint` tell hosts about side effects for safe confirmation prompts.
- **Cursor-based pagination**: `list_notes` uses opaque cursors for pagination instead of free-text `skip`/`page` params, so the model can't send invalid values.

## Testing

### Local test with MCP Inspector
1. Start `npm run dev`
2. Open `http://127.0.0.1:8787/mcp` in the MCP Inspector
3. List tools - should see `list_notes`, `get_note`, `create_note` and `delete_note`
4. Call `list_notes` - should return empty list initially (no notes yet)
5. Call `create_note` with `{"title": "My first note"}` - should create a note and return success
6. Call `list_notes` again - should show the new note at the top
7. Call `get_note` with the note ID from step 5 - should return the full note details
8. Call `delete_note` with the note ID from step 5 - should remove it
9. Call `list_notes` again - should show one fewer note

### Deployed test
Add the server as a custom connector in Claude (Settings → Customize → Connectors), then:
- In Claude: ask "Create a note about meeting with Karachi Foods" → should call `create_note`
- In Claude: ask "Show my notes" → should call `list_notes`
- In Claude: ask "Get note details for ID abc-123" → should call `get_note`
- In Claude: ask "Delete note abc-123" → host should show confirmation prompt (destructiveHint)
- In ChatGPT: add as custom MCP server, then try creating, listing, getting, and deleting notes

## Submission checklist
- [ ] Server deployed and /mcp URL works
- [ ] Works in claude.ai / Claude Desktop
- [ ] Works in ChatGPT (custom MCP server)
- [ ] Screenshots saved as claude.png and chatgpt.png showing model calling tools
- [ ] NOTES.md starts with live /mcp URL
- [ ] Reflection lines at end of NOTES.md
- [ ] Tagged `step-02-done` and pushed to fork
- [ ] Submitted through form https://forms.gle/u1m8F7UjDJxk3J9M6