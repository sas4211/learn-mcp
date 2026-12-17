import type { CloudflareConfig } from "cf/config";
import * as entrypoint from "./src/index" with { type: "cf-worker" };

export default {
  worker: {
    name: "learn-mcp-step-01",
    compatibilityDate: "2026-12-08",
    observability: {
      enabled: true
    },
    entrypoint,
  }
} satisfies CloudflareConfig;
