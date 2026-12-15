import type { CloudflareConfig } from "cf/config";
import { bindings } from "cf/config";

export default {
  worker: {
    name: "learn-mcp-step-04",
    compatibilityDate: "2026-12-15",
    compatibilityFlags: ["global_fetch_strictly_public"],
    observability: {
      enabled: true
    },
    assets: {
      notFoundHandling: "single-page-application"
    },
    env: {
      NOTES: bindings.kv({ id: "29a7cb9afcb94aaab06572b91973417c" }),
      AUTH_DB: bindings.d1({ id: "676c211f-e1b9-4b32-a520-c108dfa85e96", name: "learn-mcp-step-04-auth" }),
      OAUTH_KV: bindings.kv({ id: "29a7cb9afcb94aaab06572b91973417c" }), // Reusing NOTES KV for OAuth state (in production, use separate KV)
    },
  }
} satisfies CloudflareConfig;