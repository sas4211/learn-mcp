import type { CloudflareConfig } from "cf/config";
import * as entrypoint from "./src/index" with { type: "cf-worker" };

export default {
  worker: {
    name: "learn-mcp-step-02",
    compatibilityDate: "2026-12-12",
    observability: {
      enabled: true
    },
    entrypoint,
    env: {
      NOTES: { type: "kv", id: "11f6656d5de9422d946913beb70bf4d8" },
    },
  }
} satisfies CloudflareConfig;