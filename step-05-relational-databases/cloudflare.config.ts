import type { CloudflareConfig } from "cf/config";
import * as entrypoint from "./src/index" with { type: "cf-worker" };

export default {
  worker: {
    name: "learn-mcp-step-05",
    compatibilityDate: "2026-12-15",
    compatibilityFlags: ["global_fetch_strictly_public"],
    observability: {
      enabled: true
    },
    entrypoint,
    env: {
      // KV for notes (per-company, org-prefixed keys)
      NOTES: { type: "kv", id: "5efe4732e84145d28330406608c46664" },
      // D1 for auth data only (users, sessions, OAuth clients)
      AUTH_DB: { type: "d1", id: "a328acaa-279b-41f0-aeb6-8e5545aad8d5", name: "learn-mcp-step-05-auth" },
      // Neon connection string (set via cf workers secrets update)
      NEON_DB_URL: { type: "secret" },
    },
  }
} satisfies CloudflareConfig;