import type { CloudflareConfig } from "cf/config";
import { bindings } from "cf/config";

export default {
  worker: {
    name: "learn-mcp-step-03",
    compatibilityDate: "2026-12-12",
    observability: {
      enabled: true
    },
    assets: {
      notFoundHandling: "single-page-application"
    },
    env: {
      NOTES: bindings.kv({ id: "bad2ec3a268c411fb894de6b7de2a019" }),
    },
  }
} satisfies CloudflareConfig;