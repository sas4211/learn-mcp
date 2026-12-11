// Minimal MCP server for step 01-hello-world
// Uses Cloudflare's createMcpHandler with MCP SDK v2
// Two tools: greet and get_time
// Server is stateless - factory builds fresh McpServer per request

const { createMcpHandler } = require('@modelcontextprotocol/server')
const { McpServer } = require('@modelcontextprotocol/server')
const { z } = require('zod')

function createServer() {
  const server = new McpServer({
    name: 'learn-mcp-step-01',
    version: '2026-07-28',
  })

  // greet: takes a required name string, returns a friendly greeting
  server.registerTool('greet', {
    description: 'Send a friendly greeting',
    inputSchema: z.object({ name: z.string().describe('The name to greet') }),
    outputSchema: z.object({ result: z.string() }),
    handler: async function (args) {
      const name = args.name
      return {
        content: [
          {
            type: 'text',
            text: `Hello, ${name}! Welcome to the MCP server.`,
          },
        ],
      }
    },
  })

  // get_time: takes an optional IANA timezone, returns the current time
  server.registerTool('get_time', {
    description: 'Get the current time',
    inputSchema: z.object({ timezone: z.string().optional().describe('IANA timezone name (e.g. "America/New_York")') }),
    outputSchema: z.object({ result: z.string() }),
    handler: async function (args) {
      const timezone = args.timezone
      const date = new Date()
      const tz = timezone || 'UTC'
      const formatted = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }).format(date)
      return {
        content: [
          {
            type: 'text',
            text: `Current time in ${tz}: ${formatted}`,
          },
        ],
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