import type { CloudflareConfig } from "cf/config";
import { bindings } from "cf/config";

export default {
  worker: {
    name: "learn-mcp-step-02",
    compatibilityDate: "2026-12-12",
    observability: {
      enabled: true
    },
    assets: {
      notFoundHandling: "single-page-application"
    },
    env: {
      NOTES: bindings.kv({ id: "11f6656d5de9422d946913beb70bf4d8" }),
    },
  }
} satisfies CloudflareConfig;