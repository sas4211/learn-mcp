// Badly designed notes tool - DO NOT USE THIS PATTERN
// This demonstrates anti-patterns that make tools hard for models to use correctly

const { McpServer } = require('@modelcontextprotocol/server')
const { z } = require('zod')

function createServer() {
  const server = new McpServer({
    name: 'learn-mcp-step-02',
    version: '2026-07-28',
  })

  // ANTI-PATTERN: Vague name that doesn't match user language
  server.registerTool('manage_notes', {
    // ANTI-PATTERN: No description - model has no context what this does
    // ANTI-PATTERN: Loose schema - free text for action, no validation
    // ANTI-PATTERN: Single tool with action parameter combines read + write
    description: 'Manage notes', // Vague, unhelpful

    inputSchema: z.object({
      // ANTI-PATTERN: Free text action - model can send any value
      action: z.string(), // Any string is accepted, no constraints
      // ANTI-PATTERN: Optional free-text parameters with no limits
      noteId: z.string().optional(),
      title: z.string().optional(),
      body: z.string().optional(),
    }),
    outputSchema: z.object({
      result: z.string(),
      success: z.boolean(),
    }),
    handler: async function (args) {
      const action = args.action

      if (action === 'list') {
        // Would list notes - but no schema guarantees structure
        return { result: '[]', success: true }
      } else if (action === 'create') {
        // Would create a note - but no title/body validation
        return { result: '{note}', success: true }
      } else if (action === 'delete') {
        // Would delete a note - but no ID validation
        return { result: '{}', success: true }
      } else {
        // ANTI-PATTERN: No error for unknown action - silently fails
        return { result: 'unknown action', success: false }
      }
    },
  })

  return server
}

module.exports = {
  fetch: function (request, env, ctx) {
    return createMcpHandler(createServer)(request)
  },
}