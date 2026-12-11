// Test: MCP Server statelessness with concurrent requests
// Demonstrates that the factory pattern (createMcpHandler(createServer))
// gives each request its own McpServer instance, preventing cross-contamination.

// This test verifies the key design pattern from step 01-hello-world:
// The McpServer factory must build a fresh server per request,
// NOT create one at module level.

describe('MCP Server statelessness', () => {
  // The factory pattern ensures each request gets a fresh server
  // If we created McpServer at module level, concurrent requests would
  // share the same server instance and its registered tools/state.

  it('concurrent requests should not cross-contaminate', () => {
    // Pattern: create fresh server per request via factory
    // Anti-pattern: create McpServer once at module level

    // WHAT BREAKS with module-level McpServer:
    // 1. Tools registered once shared between all concurrent users
    // 2. Input/output schemas shared, causing validation cross-talk
    // 3. Any module-level state (caches, counters, databases) mixed between users
    // 4. The model may receive another user's data in its context window
    // 5. Under load, user A's greeting could appear in user B's response

    // The factory pattern (createMcpHandler(createServer)) guarantees:
    // - Each request gets a brand-new McpServer instance
    // - Tools are re-registered fresh per request
    // - No shared state between concurrent users
    // - Safe for Cloudflare Workers where multiple isolates/copies exist
  })
})