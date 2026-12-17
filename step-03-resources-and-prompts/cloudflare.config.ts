import type { CloudflareConfig } from "cf/config";
import * as entrypoint from "./src/index" with { type: "cf-worker" };

export default {
  worker: {
    name: "learn-mcp-step-03",
    compatibilityDate: "2026-12-12",
    observability: {
      enabled: true
    },
    entrypoint,
    env: {
      NOTES: { type: "kv", id: "bad2ec3a268c411fb894de6b7de2a019" },
    },
  }
} satisfies CloudflareConfig;