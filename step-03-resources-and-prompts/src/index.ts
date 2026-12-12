// Notes + Resources + Prompts MCP server for step 03-resources-and-prompts
// Uses Cloudflare's createMcpHandler with MCP SDK v2
// Features from step 02: notes tools (list_notes, get_note, create_note, delete_note)
// Adds: notes as resources (note://{id}) and a summarize_notes prompt
// Notes stored in Workers KV (NOTES binding), not in Worker memory
// Server is stateless - factory builds fresh McpServer per request
// Sends listChanged notifications when notes list changes

const { createMcpHandler } = require('@modelcontextprotocol/server')
const { McpServer } = require('@modelcontextprotocol/server')
const { z } = require('zod')

// KV key prefix for notes
const NOTE_PREFIX = 'note:'

function createServer(env) {
  const server = new McpServer({
    name: 'learn-mcp-step-03',
    version: '2026-07-28',
  })

  // =====================================================
  // TOOLS (from step 02)
  // =====================================================

  // list_notes: returns paginated list of note summaries
  server.registerTool('list_notes', {
    description: 'List all notes with optional pagination. Returns note summaries with ID, title, and creation date.',
    inputSchema: z.object({
      limit: z.number().int().positive().max(100).optional().default(20).describe('Maximum number of notes to return (1-100)'),
      cursor: z.string().optional().describe('Pagination cursor from a previous call'),
    }),
    outputSchema: z.object({
      notes: z.array(z.object({
        id: z.string(),
        title: z.string(),
        createdAt: z.string(),
      })),
      nextCursor: z.string().optional(),
    }),
    annotations: {
      readOnlyHint: true,
    },
    handler: async function (args, { env, notify }) {
      const limit = args.limit || 20
      const cursor = args.cursor as string | undefined

      const listOptions: Record<string, any> = { prefix: NOTE_PREFIX, limit: limit + 1 }
      if (cursor) {
        listOptions.cursor = cursor
      }

      const kvList = await env.NOTES.list(listOptions)
      const keys = kvList.keys

      const notes = []
      let nextCursor = undefined

      for (let i = 0; i < Math.min(keys.length, limit); i++) {
        const key = keys[i].name
        const noteData = await env.NOTES.get(key, { type: 'json' })
        if (noteData) {
          notes.push({
            id: noteData.id,
            title: noteData.title,
            createdAt: noteData.createdAt,
          })
        }
      }

      if (keys.length > limit) {
        nextCursor = kvList.cursor
      }

      return {
        content: [
          {
            type: 'text',
            text: notes.length === 0
              ? 'No notes found.'
              : `Found ${notes.length} note(s):\n${notes.map(n => `- ${n.id}: ${n.title} (${n.createdAt})`).join('\n')}`,
          },
        ],
        structuredContent: {
          notes,
          nextCursor,
        },
      }
    },
  })

  // get_note: returns a single note by ID
  server.registerTool('get_note', {
    description: 'Get a single note by its ID. Returns the full note content.',
    inputSchema: z.object({
      id: z.string().min(1).max(64).describe('The note ID to retrieve'),
    }),
    outputSchema: z.object({
      id: z.string(),
      title: z.string(),
      content: z.string(),
      createdAt: z.string(),
      updatedAt: z.string(),
    }),
    annotations: {
      readOnlyHint: true,
    },
    handler: async function (args, { env }) {
      const key = `${NOTE_PREFIX}${args.id}`
      const noteData = await env.NOTES.get(key, { type: 'json' })

      if (!noteData) {
        return {
          content: [
            {
              type: 'text',
              text: `Note not found: ${args.id}. Use list_notes to see available notes.`,
            },
          ],
          isError: true,
        }
      }

      return {
        content: [
          {
            type: 'text',
            text: `Note: ${noteData.title}\n\n${noteData.content}`,
          },
        ],
        structuredContent: noteData,
      }
    },
  })

  // create_note: creates a new note
  server.registerTool('create_note', {
    description: 'Create a new note with a title and content. Returns the created note with its ID.',
    inputSchema: z.object({
      title: z.string().min(1).max(128).describe('Title of the note'),
      content: z.string().min(1).max(10000).describe('Content of the note'),
      tags: z.array(z.string().min(1).max(32)).max(10).optional().default([]).describe('Optional tags for the note'),
    }),
    outputSchema: z.object({
      id: z.string(),
      title: z.string(),
      content: z.string(),
      tags: z.array(z.string()),
      createdAt: z.string(),
      updatedAt: z.string(),
    }),
    annotations: {
      destructiveHint: false,
    },
    handler: async function (args, { env, notify }) {
      const id = crypto.randomUUID()
      const now = new Date().toISOString()

      const noteData = {
        id,
        title: args.title,
        content: args.content,
        tags: args.tags || [],
        createdAt: now,
        updatedAt: now,
      }

      const key = `${NOTE_PREFIX}${id}`
      await env.NOTES.put(key, JSON.stringify(noteData))

      // Send listChanged notification so clients listening on subscriptions/listen
      // know the resource list has changed
      notify?.listChanged?.()

      return {
        content: [
          {
            type: 'text',
            text: `Created note "${args.title}" with ID: ${id}`,
          },
        ],
        structuredContent: noteData,
      }
    },
  })

  // delete_note: deletes a note by ID
  server.registerTool('delete_note', {
    description: 'Delete a note by its ID. This action cannot be undone.',
    inputSchema: z.object({
      id: z.string().min(1).max(64).describe('The note ID to delete'),
    }),
    outputSchema: z.object({
      deleted: z.boolean(),
      id: z.string(),
    }),
    annotations: {
      destructiveHint: true,
    },
    handler: async function (args, { env, notify }) {
      const key = `${NOTE_PREFIX}${args.id}`
      const noteData = await env.NOTES.get(key, { type: 'json' })

      if (!noteData) {
        return {
          content: [
            {
              type: 'text',
              text: `Note not found: ${args.id}. Use list_notes to see available notes.`,
            },
          ],
          isError: true,
        }
      }

      await env.NOTES.delete(key)

      // Send listChanged notification so clients listening on subscriptions/listen
      // know the resource list has changed
      notify?.listChanged?.()

      return {
        content: [
          {
            type: 'text',
            text: `Deleted note: ${noteData.title} (${args.id})`,
          },
        ],
        structuredContent: {
          deleted: true,
          id: args.id,
        },
      }
    },
  })

  // =====================================================
  // RESOURCES (step 03 addition)
  // =====================================================

  // Each note is published as a resource at note://{id}
  // The handler returns the note's content when read
  server.registerCapability('resources', {
    async list() {
      const kvList = await env.NOTES.list({ prefix: NOTE_PREFIX, limit: 100 })
      const keys = kvList.keys

      const resources = keys.map(key => ({
        uri: `note://${key.name.replace(NOTE_PREFIX, '')}`,
        mimeType: 'text/markdown', // or text/plain; charset=utf-8
        size: undefined, // will be estimated on read
      }))

      return {
        resources,
        // listChanged notification will be sent when notes are created/deleted
        // via the notify.controls mechanism above
      }
    },
  })

  // Read a note resource by URI
  server.registerCapability('resources/read', {
    async handle(uri) {
      // Extract note ID from the URI: note://{id}
      const match = uri.match(/^note:\/\/(.+)$/)
      if (!match) {
        return {
          status: 'error',
          error: { message: `Invalid resource URI: ${uri}` },
        }
      }

      const noteId = match[1]
      const key = `${NOTE_PREFIX}${noteId}`
      const noteData = await env.NOTES.get(key, { type: 'json' })

      if (!noteData) {
        return {
          status: 'error',
          error: { message: `Note not found: ${noteId}` },
        }
      }

      // Return the note content as text
      return {
        status: 'ok',
        content: [
          {
            type: 'text',
            text: `Note: ${noteData.title}\n\n${noteData.content}`,
          },
        ],
        metadata: {
          mimeType: 'text/plain; charset=utf-8',
        },
      }
    },
  })

  // =====================================================
  // PROMPTS (step 03 addition)
  // =====================================================

  // summarize_notes: a prompt that summarizes notes, optionally filtered by tag
  // The model reads this as a template it can choose to run
  server.registerCapability('prompts', {
    async list() {
      return {
        prompts: [
          {
            name: 'summarize_notes',
            description: 'Get a summary of your notes, optionally filtered by tag',
            arguments: {
              tag: z.string().optional().describe('Optional tag to filter notes by'),
            },
          },
        ],
      }
    },

    async handle(name, args) {
      if (name !== 'summarize_notes') {
        return {
          status: 'error',
          error: { message: `Unknown prompt: ${name}` },
        }
      }

      const tag = (arguments as any)?.tag

      // Fetch all notes from KV
      const kvList = await env.NOTES.list({ prefix: NOTE_PREFIX, limit: 200 })
      const keys = kvList.keys

      const notes = []
      for (const key of keys) {
        const noteData = await env.NOTES.get(key.name, { type: 'json' })
        if (noteData && (!tag || noteData.tags?.includes(tag))) {
          notes.push(noteData)
        }
      }

      // Build a simple summary: count and basic info
      const tagFilter = tag ? ` (filtered by tag: ${tag})` : ''
      const noteCount = notes.length

      // Build summary text
      if (noteCount === 0) {
        return {
          status: 'ok',
          messages: [
            {
              role: 'user',
              content: {
                type: 'text',
                text: `You have no notes${tagFilter}. Use create_note to add some, or summarize_notes without a tag to see all your notes.`,
              },
            },
          ],
        }
      }

      const summaryLines = [
        `You have ${noteCount} note(s)${tagFilter}:`,
        ...notes.map(n => `- "${n.title}" (${n.id.substring(0, 8)}...)`),
        '',
        'Use get_note "${n.id}" to read any note in full, or run summarize_notes again for a different filter.',
      ]

      return {
        status: 'ok',
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: summaryLines.join('\n'),
            },
          },
        ],
      }
    },
  })

  return server
}

export default {
  fetch: function (request, env, ctx) {
    return createMcpHandler(() => createServer(env))(request)
  },
}