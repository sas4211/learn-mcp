# Step 03: Resources and Prompts - Notes

## Live /mcp URL
https://learn-mcp-step-03.sas4211.workers.dev/mcp

## Reflection
- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:

## Feature Categories

The table below maps every feature in this server to its MCP primitive and who controls it:

| Feature | Category | Controller | Why |
|---|---|---|---|
| `list_notes` | **Tool** | The model | Model chooses tools based on names/descriptions; returns paginated summaries; `readOnlyHint: true` means it never changes data |
| `get_note` | **Tool** | The model | Model chooses to fetch a specific note by ID; `readOnlyHint: true`; returns full note content with structuredContent |
| `create_note` | **Tool** | The model | Model calls this when user asks to save information; `destructiveHint: false` means it writes data but isn't "destructive" (no data loss risk); returns structuredContent + text summary |
| `delete_note` | **Tool** | The model | Model calls this when user asks to remove data; `destructiveHint: true` means hosts show confirmation prompts before calling; permanently removes note from KV |
| `note://{id}` resource | **Resource** | The app/user | URI pattern that the host/app decides to attach; read-only data; `resources/list` returns all such URIs; `resources/read` returns note content |
| `summarize_notes` prompt | **Prompt** | The user | User chooses from a menu/slash command; optional `tag` argument; returns messages for the client to put in chat; model generates the actual summary response |

## Why MCP Prompts Are Rarely Used Today

MCP prompts exist in the specification but have largely fallen out of practice among server builders. Here's why:

### 1. Model vs. User Control
- **Tools** are chosen by the model based on names, descriptions, and schemas
- **Resources** are chosen by the app or user, who decides what data to attach to the conversation
- **Prompts** were intended to be chosen by the user from a menu (often a slash command), but this UX pattern hasn't gained traction

The fundamental issue: prompts put the choice in the user's hands, but most users prefer the model to decide which tool is appropriate for the task. When users must manually pick a prompt, it disrupts the conversational flow.

### 2. Prompts Return Messages, Not Answers
As the step 03 practice questions confirm (question 13), a prompt handler sends messages back to the client for the chat, but the model does the actual work of generating the response. This means:
- The server just templates the initial message
- The model still needs to generate the full response in the chat
- There's no reuse of the procedure across different conversations

### 3. Skills Have Largely Replaced Prompts (Step 10)
Step 10 introduces **skills served over MCP**, which are the modern approach:

| Aspect | Prompts (step 3) | Skills (step 10) |
|---|---|---|
| **Who picks it** | The user, from a slash menu | The model, when it needs the procedure |
| **When it loads** | At signup/connection time, rarely after | On-demand, when the model calls `skills/get` |
| **What it contains** | Template messages for the chat | Reusable procedure with structured input/output |
| **Client support** | Varies; many clients don't surface prompts | Consistent: all MCP clients can load skills |
| **Why it works better** | Limited UX value | Model decides when procedure is needed; reusable across clients |

### 4. Why Step 10 Skills Are Better
- **Skills are loaded by the model on demand**: When the model decides a reusable procedure is needed, it invokes `skills/read` to get the skill file, then runs the procedure in its context
- **One skill per reusable procedure**: Instead of many prompt templates, each skill is a single, well-defined procedure
- **Skills persist across conversations**: Once loaded, a skill's instructions are available for the model to reference in any subsequent turn
- **Better across clients**: All MCP-compatible clients can load and use skills, whereas prompt UX varies wildly between Claude, ChatGPT, etc.

In step 10, skills are served as `skill://` resources and read with `resources/read`, making them discoverable and loadable by any MCP client. This is why the step 03 README notes: "step 10 shows the modern way to ship reusable know-how: skills served over MCP."

### 5. When Prompts Still Make Sense
Prompts are kept in step 03 (and the spec) because:
- They're part of the MCP 2026-07-28 specification and must be supported
- Some users do want to pick ready-made message templates
- They're simpler for one-off procedures that don't need reuse
- Backward compatibility with existing connectors

But for most server builds, especially in this bootcamp, skills over MCP (step 10) are the preferred approach for reusable procedures.

## Key Concepts

- **Resource**: Read-only data at a URI that the host app or user chooses to attach.
- **Resource template**: A URI pattern such as `note://{id}` that covers many resources.
- **Prompt**: A named message template, with arguments, that a person picks to start a task.
- **Who controls what**: The model picks tools, the app or user picks resources, and the user picks prompts.
- **Prompts today**: Still in the spec and not deprecated, but rarely used. Servers now ship reusable procedures as skills over MCP (step 10), which the model loads when the task needs it.

## Testing Targets

- claude.ai and Claude Desktop (primary)
- ChatGPT (custom MCP server)
- The MCP Inspector, for clients that don't show resources or prompts yet

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Fifteen scenario questions, written like the exam's: each has four options and one right answer. Answer them on your own, without AI and without your code open, in about two minutes each. Write your answers on one line in this step's `NOTES.md` (for example `Practice: 1 B, 2 D, 3 A, …`) before you open the answers, then mark them. They were written for this bootcamp, so they are not the exam's own questions, and they aren't graded: they add nothing to this step's submission checklist. If you miss one, read the book section its answer names. [Step 22](../step-22-know-the-exam/) brings your scores together by exam domain.

*(Practice questions continue as documented in the step 03 README)*

## Submission checklist

- [ ] Server deployed and /mcp URL works
- [ ] Works in claude.ai / Claude Desktop
- [ ] Works in ChatGPT (custom MCP server)
- [ ] Screenshots saved as claude.png and chatgpt.png showing model calling tools, attaching resources, and running the prompt in **Claude** and **ChatGPT**
- [ ] NOTES.md starts with live /mcp URL
- [ ] Reflection lines at end of NOTES.md
- [ ] Tagged `step-03-done` and pushed to fork
- [ ] Submitted through form https://forms.gle/u1m8F7UjDJxk3J9M6

## References

- [MCP: Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources)
- [MCP: Prompts](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts)
- [Built-in skill: `build-mcp-server` (see `.claude/skills/`)](../.claude/skills/build-mcp-server/SKILL.md)
- [Step 10: Skills over MCP](../step-10-skills-over-mcp/)

---

← [Step 02: Designing Good Tools](../step-02-tool-design/) · [Roadmap](../README.md#roadmap) · [Step 04: Adding Authorization with Better Auth and D1](../step-04-auth/)