import type { CloudflareConfig } from "cf/config";

// Steps 3 and 4: add KV namespace binding for notes
// To create: run `cf kv namespaces create learn-mcp-step-02-notes` in your Cloudflare account
// Then add the binding below and redeploy

export const NOTES_KV_NAMESPACE = "learn-mcp-step-02-notes";

export default {
  worker: {
    "name": "learn-mcp-step-02",
    "compatibilityDate": "2026-12-12",
    "observability": {
      "enabled": true
    },
    "assets": {
      "notFoundHandling": "single-page-application"
    }
  },
  kv: {
    bindings: {
      NOTES: NOTES_KV_NAMESPACE
    }
  }
} satisfies CloudflareConfig;
