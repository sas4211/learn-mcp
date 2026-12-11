// Minimal MCP server for step 02-tool-design
// Uses Cloudflare's createMcpHandler with MCP SDK v2
// Four notes tools: list_notes, get_note, create_note, delete_note
// Server is stateless - factory builds fresh McpServer per request
// Notes stored in Workers KV namespace, never in Worker memory

const { createMcpHandler } = require('@modelcontextprotocol/server')
const { McpServer } = require('@modelcontextprotocol/server')
const { z } = require('zod')

function createServer() {
  const server = new McpServer({
    name: 'learn-mcp-step-02',
    version: '2026-07-28',
  })

  // list_notes: returns all notes for the authenticated company
  server.registerTool('list_notes', {
    description: 'List all notes, optionally filtered by cursor and limit',
    inputSchema: z.object({
      cursor: z.string().optional().cursor(), // opaque cursor for pagination
      limit: z.number().int().positive().optional().default(20).max(100),
    }),
    outputSchema: z.object({
      notes: z.array(z.object({
        id: z.string(),
        org_id: z.string(),
        user_id: z.string(),
        title: z.string(),
        body: z.string(),
        created_at: z.string(),
      })),
      next_cursor: z.string().optional(),
    }),
    readOnlyHint: true,
    handler: async function (args, env) {
      const notesNamespace = env.NOTES
      let query = ''
      if (args.cursor) {
        query = `cursor=${args.cursor}&`
      }
      query += `limit=${args.limit ?? 20}`
      const result = await notesNamespace.get(`${query}`, { type: 'json' })
      if (!result || !result.notes) {
        return {
          content: [
            {
              type: 'text',
              text: 'No notes found.',
            },
          ],
          // structuredContent for code/ UI readers
          structuredContent: {
            notes: [],
            next_cursor: null,
          },
        }
      }
      return {
        content: [
          {
            type: 'text',
            text: `Found ${result.notes.length} note${result.notes.length !== 1 ? 's' : ''}.`,
          },
        ],
        structuredContent: {
          notes: result.notes,
          next_cursor: result.next_cursor,
        },
      }
    },
  })

  // get_note: returns one note by ID
  server.registerTool('get_note', {
    description: 'Get a single note by its ID',
    inputSchema: z.object({
      id: z.string().uuid().describe('The note ID (UUID format)'),
    }),
    outputSchema: z.object({
      note: z.object({
        id: z.string(),
        org_id: z.string(),
        user_id: z.string(),
        title: z.string(),
        body: z.string(),
        created_at: z.string(),
      }),
    }),
    readOnlyHint: true,
    handler: async function (args, env) {
      const notesNamespace = env.NOTES
      const result = await notesNamespace.get(`note:${args.id}`, { type: 'json' })
      if (!result) {
        return {
          content: [
            {
              type: 'text',
              text: `Note with ID ${args.id} not found.`,
            },
          ],
          structuredContent: {
            note: null,
          },
        }
      }
      return {
        content: [
          {
            type: 'text',
            text: `Note: ${result.title || result.body?.substring(0, 50) || ''}`,
          },
        ],
        structuredContent: {
          note: result,
        },
      }
    },
  })

  // create_note: creates a new note with a title and body
  server.registerTool('create_note', {
    description: 'Create a new note with a title and body',
    inputSchema: z.object({
      title: z.string().min(1).max(200).describe('Note title (1-200 chars)'),
      body: z.string().optional().describe('Note body (optional, markdown supported)'),
      user_id: z.string().optional().describe('User ID who created the note'),
    }),
    outputSchema: z.object({
      note: z.object({
        id: z.string(),
        org_id: z.string(),
        user_id: z.string(),
        title: z.string(),
        body: z.string(),
        created_at: z.string(),
      }),
    }),
    destructiveHint: false,
    readOnlyHint: false,
    handler: async function (args, env) {
      const notesNamespace = env.NOTES
      const note = {
        id: crypto.randomUUID(),
        org_id: env.ORG_ID || 'default',
        user_id: args.user_id || 'anonymous',
        title: args.title,
        body: args.body || '',
        created_at: new Date().toISOString(),
      }
      // Store in KV with key based on note ID
      await notesNamespace.put(`note:${note.id}`, note, { type: 'json' })
      // Also store an index key for listing
      await notesNamespace.put(`note_index:${note.id}`, { title: note.title, created_at: note.created_at }, { type: 'json' })

      return {
        content: [
          {
            type: 'text',
            text: `Note created: "${note.title}"`,
          },
        ],
        structuredContent: {
          note,
        },
      }
    },
  })

  // delete_note: deletes a note by ID
  server.registerTool('delete_note', {
    description: 'Delete a note by its ID',
    inputSchema: z.object({
      id: z.string().uuid().describe('The note ID to delete (UUID format)'),
    }),
    outputSchema: z.object({
      success: z.boolean(),
      deletedNoteId: z.string(),
    }),
    destructiveHint: true,
    readOnlyHint: false,
    handler: async function (args, env) {
      const notesNamespace = env.NOTES
      // Delete the note
      await notesNamespace.delete(`note:${args.id}`)
      // Also delete the index entry
      await notesNamespace.delete(`note_index:${args.id}`)

      return {
        content: [
          {
            type: 'text',
            text: `Note ${args.id} deleted successfully.`,
          },
        ],
        structuredContent: {
          success: true,
          deletedNoteId: args.id,
        },
      }
    },
  })

  return server
}

// Helper: generate cursor for pagination
function generateCursor(items) {
  // Simple base64-encoded last timestamp for cursor-based pagination
  const last = items[items.length - 1]
  if (!last) return null
  return Buffer.from(last.created_at).toString('base64')
}

// Omit env from module scope - factory builds fresh per request
module.exports = {
  fetch: function (request, env, ctx) {
    return createMcpHandler(createServer)(request)
  },
}