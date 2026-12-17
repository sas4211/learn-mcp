import type { CloudflareConfig } from "cf/config";
import * as entrypoint from "./src/index" with { type: "cf-worker" };

export default {
  worker: {
    name: "learn-mcp-step-06",
    compatibilityDate: "2026-12-17",
    compatibilityFlags: ["global_fetch_strictly_public", "nodejs_compat"],
    observability: {
      enabled: true
    },
    entrypoint,
    env: {
      // KV for notes (per-company, org-prefixed keys)
      NOTES: { type: "kv", id: "ab3931f1c9d340e2b6f91d3b56fc6ff3" },
      // D1 for auth data only (users, sessions, OAuth clients)
      AUTH_DB: { type: "d1", id: "6eeaac88-4f5d-4a9c-ad2e-9953e0ffb9ed", name: "learn-mcp-step-06-auth" },
      // Hyperdrive for Neon production branch (cache-disabled for RLS safety)
      HYPERDRIVE: { type: "hyperdrive", id: "4e55bd6678c14a62ac9e06a1621c0109" },
      // Neon dev branch connection string (local only, set via .dev.vars or secret)
      NEON_DB_URL: { type: "secret" },
    },
  }
} satisfies CloudflareConfig;