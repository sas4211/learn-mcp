# Bad Design vs Good Design: Why Tool Design Matters

This comparison demonstrates why well-designed MCP tools get called correctly more often than badly designed ones. The key difference is in **names, descriptions, schemas, and annotations** — which together form the model's "interface" for choosing tools.

---

## 🎯 The Scenario

A user in a sales meeting asks Claude: *"Create a note about my meeting with Karachi Foods, wants a price list on Friday."*

The model must choose which tool to call from several available options.

---

## 🛠️ Bad Design: `manage_notes` tool

```typescript
server.registerTool('manage_notes', {
  description: 'Manage notes',     // Vague — says nothing
  inputSchema: z.object({         // Loose — accepts anything
    action: z.string(),            // Free text — model sends "create", "list", "delete"
    noteId: z.string().optional(),
    title: z.string().optional(),
    body: z.string().optional(),
  }),
  handler: async function (args) {
    const action = args.action
    if (action === 'create') return { result: '{note}', success: true }
    if (action === 'list')  return { result: '[]', success: true }
    if (action === 'delete')return { result: '{}', success: true }
    return { result: 'unknown action', success: false }
  },
})
```

### Why This Fails:

| Issue | Effect on Model |
|-------|----------------|
| **Vague name** `manage_notes` | Users say "create note", "save reminder", "add entry" — none match "manage". Model never picks it because the name isn't in its search index. |
| **No description** | Model can't know *when* to use it. It doesn't say "use me for saving meeting notes" or "use me for listing notes". |
| **Free-text `action` field** | Model can send any string: "create_note", "add", "save", "new". Each is a guess. The model might send `create` but the handler expects `create_note`. Mismatch = no call. |
| **No schema constraints** | Model might send `action: "new"` or `action: "save note"`. No validation means every call is a gamble. |
| **No annotations** | Host (Claude/ChatGPT) can't infer safety. May block the tool or show confusing prompts. |

### Result: Model picks a different tool, or asks the user, or calls the wrong tool and gets an error.

---

## ✅ Good Design: Four focused tools

### `create_note`

```typescript
server.registerTool('create_note', {
  description: 'Create a new note with a title and body',
  inputSchema: z.object({
    title: z.string().min(1).max(200).describe('Note title (1-200 chars)'),
    body: z.string().optional().describe('Note body (optional, markdown supported)'),
    user_id: z.string().optional().describe('User ID who created the note'),
  }),
  destructiveHint: false,
  readOnlyHint: false,
  handler: async function (args) {
    // Validated, typed — model sends: { title: "My meeting", body: "..." }
    const note = { id: crypto.randomUUID(), title: args.title, body: args.body }
    return { content: [{ type: 'text', text: `Note created: "${note.title}"` }] }
  },
})
```

### `list_notes`

```typescript
server.registerTool('list_notes', {
  description: 'List all notes, optionally filtered by cursor and limit',
  inputSchema: z.object({
    cursor: z.string().optional().cursor(),
    limit: z.number().int().positive().optional().default(20).max(100),
  }),
  readOnlyHint: true,
  handler: async function (args) {
    // Validated — model sends: { cursor: "...", limit: 20 }
    return { content: [{ type: 'text', text: `Found N notes.` }] }
  },
})
```

### `get_note`

```typescript
server.registerTool('get_note', {
  description: 'Get a single note by its ID',
  inputSchema: z.object({ id: z.string().uuid().describe('The note ID (UUID format)') }),
  readOnlyHint: true,
  handler: async function (args) {
    // Validated — model sends: { id: "abc-123-def" }
    return { content: [{ type: 'text', text: `Note: ${args.id}` }] }
  },
})
```

### Why This Works:

| Feature | Model Behavior |
|---------|---------------|
| **Name `create_note`** | When user says "Create a note about...", the model searches for tools with "create" and "note" in the name/description. `create_note` matches perfectly. |
| **Description says "Create a new note with a title and body"** | Model reads this and thinks *"Ah, this tool saves notes with a title and optional body. Use when user asks to create/store record."* |
| **`z.string().min(1).max(200)` on `title`** | Model sends a concrete title: `{ title: "My meeting with Karachi Foods" }`. No guessing, no errors. |
| **`destructiveHint: false`** | Host (Claude/ChatGPT) knows this isn't destructive → no confirmation prompt needed → call happens smoothly. |
| **`readOnlyHint: false`** | Host knows this writes data but isn't "dangerous" → allows the call without blocking. |
| **Separate tools for separate jobs** | Model can pick exactly `create_note` for saving, `list_notes` for viewing, `get_note` for reading. No combinator tool with free-text `action` field. |

### Result: Model calls `create_note` correctly on the first try. The user sees a note created successfully.

---

## 📊 Comparison Summary

| Aspect | Bad Design | Good Design | Impact |
|--------|-----------|-------------|--------|
| **Tool name** | `manage_notes` (vague) | `create_note` (specific) | Model searches by name words; vague names are never matched |
| **Description** | None / "Manage notes" | "Create a new note with a title and body" | Model uses descriptions to decide *when* to call |
| **Input schema** | Free-text `action` field | Zod schemas with constraints | Tight schemas prevent invalid calls; free text means every call is a gamble |
| **Annotations** | None | `readOnlyHint` / `destructiveHint` | Hosts use these for confirmation prompts; without them, unpredictable behavior |
| **Granularity** | One tool does everything | Four focused tools | Model picks the exact tool; combinator tools force it to guess |
| **Result** | Model picks wrong tool, or fails, or asks user | Model calls correct tool first try | Good design = fewer wasted tokens, less user frustration, higher success rate |

---

## 💡 Key Takeaway

**Tool design IS the interface.** The model never reads your code — it only sees:

1. Tool **names** (search keys)
2. Tool **descriptions** (prompts for when to call)
3. Tool **schemas** (guardrails for valid inputs)
4. Tool **annotations** (safety hints for hosts)

If any of these are vague, loose, or missing, the model must guess — and guesses are wrong more often than not. Well-designed tools make it easy for the model to do the right thing, and hard to do the wrong thing.

**Rule of thumb:** Design each tool so a competent model can figure out *when* to use it, *what* to send, and *what* it will do — without reading the source code or asking the user.

---

**This comparison was written for Step 02 of the CCDV-F Bootcamp. Practice question #10 asks you to consider how asking "make the notes tools better" could be more specific to produce checkable changes.**